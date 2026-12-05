// A small QR code maker for the pairing link: byte mode, error correction level M, versions 1 to 10
// (up to 213 bytes). It follows the QR standard (ISO/IEC 18004) step by step; no package needed.
//
// Adapted from the QR Code generator library by Project Nayuki, which has this license:
//
//   Copyright (c) Project Nayuki. (MIT License)
//   https://www.nayuki.io/page/qr-code-generator-library
//
//   Permission is hereby granted, free of charge, to any person obtaining a copy of
//   this software and associated documentation files (the "Software"), to deal in
//   the Software without restriction, including without limitation the rights to
//   use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
//   the Software, and to permit persons to whom the Software is furnished to do so,
//   subject to the following conditions:
//   - The above copyright notice and this permission notice shall be included in
//     all copies or substantial portions of the Software.
//   - The Software is provided "as is", without warranty of any kind, express or
//     implied, including but not limited to the warranties of merchantability,
//     fitness for a particular purpose and noninfringement. In no event shall the
//     authors or copyright holders be liable for any claim, damages or other
//     liability, whether in an action of contract, tort or otherwise, arising from,
//     out of or in connection with the Software or the use or other dealings in the
//     Software.
//
// The built page carries this notice in third-party-notices.txt (web/public/).

/** Error correction codewords per block, and number of blocks, for level M, versions 1-10 (index 0 unused). */
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const FORMAT_M = 0; // the two bits that stand for level M in the format information

function rawModules(version: number): number {
	let result = (16 * version + 128) * version + 64;
	if (version >= 2) {
		const align = Math.floor(version / 7) + 2;
		result -= (25 * align - 10) * align - 55;
		if (version >= 7) result -= 36;
	}
	return result;
}

const dataCodewords = (version: number) =>
	Math.floor(rawModules(version) / 8) - (ECC_PER_BLOCK[version] ?? 0) * (BLOCKS[version] ?? 0);

// ---- Reed-Solomon over GF(256), polynomial 0x11D ----

function multiply(x: number, y: number): number {
	let z = 0;
	for (let i = 7; i >= 0; i--) {
		z = (z << 1) ^ ((z >>> 7) * 0x11d);
		z ^= ((y >>> i) & 1) * x;
	}
	return z;
}

function divisor(degree: number): number[] {
	const result = new Array<number>(degree).fill(0);
	result[degree - 1] = 1;
	let root = 1;
	for (let i = 0; i < degree; i++) {
		for (let j = 0; j < result.length; j++) {
			result[j] = multiply(result[j] ?? 0, root);
			if (j + 1 < result.length) result[j] = (result[j] ?? 0) ^ (result[j + 1] ?? 0);
		}
		root = multiply(root, 0x02);
	}
	return result;
}

function remainder(data: readonly number[], by: readonly number[]): number[] {
	const result = by.map(() => 0);
	for (const byte of data) {
		const factor = byte ^ (result.shift() ?? 0);
		result.push(0);
		by.forEach((coefficient, i) => {
			result[i] = (result[i] ?? 0) ^ multiply(coefficient, factor);
		});
	}
	return result;
}

// ---- the matrix ----

class Matrix {
	readonly version: number;
	readonly size: number;
	readonly dark: boolean[][];
	readonly fixed: boolean[][];

	constructor(version: number) {
		this.version = version;
		this.size = version * 4 + 17;
		this.dark = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
		this.fixed = Array.from({ length: this.size }, () => new Array<boolean>(this.size).fill(false));
	}

	set(x: number, y: number, dark: boolean): void {
		const row = this.dark[y];
		const fixedRow = this.fixed[y];
		if (!row || !fixedRow) return;
		row[x] = dark;
		fixedRow[x] = true;
	}

	drawFunctionPatterns(): void {
		const { size } = this;
		for (let i = 0; i < size; i++) {
			this.set(6, i, i % 2 === 0);
			this.set(i, 6, i % 2 === 0);
		}
		this.finder(3, 3);
		this.finder(size - 4, 3);
		this.finder(3, size - 4);
		const positions = this.alignmentPositions();
		const n = positions.length;
		for (let i = 0; i < n; i++) {
			for (let j = 0; j < n; j++) {
				const corner = (i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0);
				if (!corner) this.alignment(positions[i] ?? 0, positions[j] ?? 0);
			}
		}
		this.formatBits(0);
		this.versionBits();
	}

	finder(x: number, y: number): void {
		for (let dy = -4; dy <= 4; dy++) {
			for (let dx = -4; dx <= 4; dx++) {
				const distance = Math.max(Math.abs(dx), Math.abs(dy));
				const xx = x + dx;
				const yy = y + dy;
				if (xx >= 0 && xx < this.size && yy >= 0 && yy < this.size) {
					this.set(xx, yy, distance !== 2 && distance !== 4);
				}
			}
		}
	}

	alignment(x: number, y: number): void {
		for (let dy = -2; dy <= 2; dy++) {
			for (let dx = -2; dx <= 2; dx++) this.set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
		}
	}

	alignmentPositions(): number[] {
		if (this.version === 1) return [];
		const count = Math.floor(this.version / 7) + 2;
		const step = Math.ceil((this.version * 4 + 4) / (count * 2 - 2)) * 2;
		const result = [6];
		for (let position = this.size - 7; result.length < count; position -= step) result.splice(1, 0, position);
		return result;
	}

	formatBits(mask: number): void {
		const data = (FORMAT_M << 3) | mask;
		let rem = data;
		for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
		const bits = ((data << 10) | rem) ^ 0x5412;
		const bit = (i: number) => ((bits >>> i) & 1) !== 0;
		const { size } = this;
		for (let i = 0; i <= 5; i++) this.set(8, i, bit(i));
		this.set(8, 7, bit(6));
		this.set(8, 8, bit(7));
		this.set(7, 8, bit(8));
		for (let i = 9; i < 15; i++) this.set(14 - i, 8, bit(i));
		for (let i = 0; i < 8; i++) this.set(size - 1 - i, 8, bit(i));
		for (let i = 8; i < 15; i++) this.set(8, size - 15 + i, bit(i));
		this.set(8, size - 8, true);
	}

	versionBits(): void {
		if (this.version < 7) return;
		let rem = this.version;
		for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
		const bits = (this.version << 12) | rem;
		for (let i = 0; i < 18; i++) {
			const dark = ((bits >>> i) & 1) !== 0;
			const a = this.size - 11 + (i % 3);
			const b = Math.floor(i / 3);
			this.set(a, b, dark);
			this.set(b, a, dark);
		}
	}

	drawCodewords(data: readonly number[]): void {
		let i = 0;
		for (let right = this.size - 1; right >= 1; right -= 2) {
			if (right === 6) right = 5;
			for (let vertical = 0; vertical < this.size; vertical++) {
				for (let j = 0; j < 2; j++) {
					const x = right - j;
					const upward = ((right + 1) & 2) === 0;
					const y = upward ? this.size - 1 - vertical : vertical;
					const row = this.dark[y];
					if (row && !this.fixed[y]?.[x] && i < data.length * 8) {
						row[x] = (((data[i >>> 3] ?? 0) >>> (7 - (i & 7))) & 1) !== 0;
						i++;
					}
				}
			}
		}
	}

	applyMask(mask: number): void {
		for (let y = 0; y < this.size; y++) {
			const row = this.dark[y];
			if (!row) continue;
			for (let x = 0; x < this.size; x++) {
				if (this.fixed[y]?.[x]) continue;
				let invert: boolean;
				switch (mask) {
					case 0:
						invert = (x + y) % 2 === 0;
						break;
					case 1:
						invert = y % 2 === 0;
						break;
					case 2:
						invert = x % 3 === 0;
						break;
					case 3:
						invert = (x + y) % 3 === 0;
						break;
					case 4:
						invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
						break;
					case 5:
						invert = ((x * y) % 2) + ((x * y) % 3) === 0;
						break;
					case 6:
						invert = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
						break;
					default:
						invert = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
				}
				if (invert) row[x] = !row[x];
			}
		}
	}

	/** A rough score of how hard the code is to read: long runs, 2x2 blocks, and unbalanced dark and light. */
	penalty(): number {
		const { size, dark } = this;
		let score = 0;
		const runs = (get: (a: number, b: number) => boolean) => {
			for (let a = 0; a < size; a++) {
				let run = 1;
				for (let b = 1; b <= size; b++) {
					if (b < size && get(a, b) === get(a, b - 1)) run++;
					else {
						if (run >= 5) score += run - 2;
						run = 1;
					}
				}
			}
		};
		runs((y, x) => dark[y]?.[x] ?? false);
		runs((x, y) => dark[y]?.[x] ?? false);
		let count = 0;
		for (let y = 0; y < size; y++) {
			for (let x = 0; x < size; x++) {
				const here = dark[y]?.[x] ?? false;
				if (here) count++;
				if (
					x < size - 1 &&
					y < size - 1 &&
					here === dark[y]?.[x + 1] &&
					here === dark[y + 1]?.[x] &&
					here === dark[y + 1]?.[x + 1]
				) {
					score += 3;
				}
			}
		}
		const total = size * size;
		score += Math.floor(Math.abs(count * 20 - total * 10) / total) * 10;
		return score;
	}
}

/** The QR code for a text: true for each dark module, row by row, without the quiet zone around it. */
export function qrModules(text: string): boolean[][] {
	const bytes = [...new TextEncoder().encode(text)];
	let version = 1;
	while (version <= 10 && 4 + 8 + bytes.length * 8 > dataCodewords(version) * 8) version++;
	if (version > 10) throw new Error("Too long for a QR code here.");
	const capacity = dataCodewords(version) * 8;

	// mode (byte), length, the bytes, then the terminator and padding
	const bits: number[] = [];
	const put = (value: number, length: number) => {
		for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
	};
	put(0b0100, 4);
	put(bytes.length, 8);
	for (const byte of bytes) put(byte, 8);
	put(0, Math.min(4, capacity - bits.length));
	put(0, (8 - (bits.length % 8)) % 8);
	for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) put(pad, 8);
	const data: number[] = [];
	for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

	// split into blocks, add error correction to each, then interleave
	const blocks = BLOCKS[version] ?? 1;
	const eccLength = ECC_PER_BLOCK[version] ?? 0;
	const raw = Math.floor(rawModules(version) / 8);
	const shortBlocks = blocks - (raw % blocks);
	const shortLength = Math.floor(raw / blocks);
	const by = divisor(eccLength);
	const all: number[][] = [];
	for (let i = 0, k = 0; i < blocks; i++) {
		const length = shortLength - eccLength + (i < shortBlocks ? 0 : 1);
		const part = data.slice(k, k + length);
		k += length;
		const ecc = remainder(part, by);
		if (i < shortBlocks) part.push(0);
		all.push([...part, ...ecc]);
	}
	const codewords: number[] = [];
	for (let i = 0; i < (all[0]?.length ?? 0); i++) {
		all.forEach((block, j) => {
			if (i !== shortLength - eccLength || j >= shortBlocks) codewords.push(block[i] ?? 0);
		});
	}

	let best: Matrix | null = null;
	let bestScore = Number.POSITIVE_INFINITY;
	for (let mask = 0; mask < 8; mask++) {
		const matrix = new Matrix(version);
		matrix.drawFunctionPatterns();
		matrix.drawCodewords(codewords);
		matrix.applyMask(mask);
		matrix.formatBits(mask);
		const score = matrix.penalty();
		if (score < bestScore) {
			best = matrix;
			bestScore = score;
		}
	}
	return best?.dark ?? [];
}

/** The QR code as one SVG path, with a quiet zone of four modules. */
export function qrPath(text: string): { size: number; d: string } {
	const modules = qrModules(text);
	const quiet = 4;
	let d = "";
	modules.forEach((row, y) => {
		row.forEach((dark, x) => {
			if (dark) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
		});
	});
	return { size: modules.length + quiet * 2, d };
}
