// Catalyst Edit preset sets (.catl6a): all twelve presets of the amp in one file.
// Outside: a small JSON document. Inside, Base64 of zlib-compressed JSON: the twelve presets in the
// order 1A, 1B, 2A ... 6B, each with the same sound structure as a single preset file.

import { catalyst60 } from "./data/catalyst60.js";
import { dumps, type Json, PresetError, type ToneGroups } from "./preset.js";

export const SET_SIZE = 12;
const NAME_MAX = 32;
// A set from Catalyst Edit is about 4 kB, and 40 kB unpacked. The limits are far above that, but they stop a
// small file that unpacks to gigabytes from using all the memory of the browser.
const FILE_MAX = 1_000_000;
const UNPACKED_MAX = 4_000_000;

/** One preset of a set: its name and its sound. */
export interface SetEntry {
	name: string;
	tone: ToneGroups;
}

export interface PresetSet {
	name: string;
	/** Twelve presets, 1A first. */
	presets: SetEntry[];
}

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function toBase64(bytes: Uint8Array): string {
	let out = "";
	for (let i = 0; i < bytes.length; i += 3) {
		const [a, b, c] = [bytes[i] ?? 0, bytes[i + 1], bytes[i + 2]];
		const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
		out += BASE64[n >> 18] ?? "";
		out += BASE64[(n >> 12) & 63] ?? "";
		out += b === undefined ? "=" : (BASE64[(n >> 6) & 63] ?? "");
		out += c === undefined ? "=" : (BASE64[n & 63] ?? "");
	}
	return out;
}

function fromBase64(text: string): Uint8Array {
	const clean = text.replace(/[^A-Za-z0-9+/]/g, "");
	const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
	let [bits, count, at] = [0, 0, 0];
	for (const ch of clean) {
		bits = ((bits << 6) | BASE64.indexOf(ch)) & 0xffffff;
		count += 6;
		if (count >= 8) {
			count -= 8;
			out[at++] = (bits >> count) & 0xff;
		}
	}
	return out.subarray(0, at);
}

/** Run bytes through the platform's zlib compressor or decompressor ("deflate" is the zlib format). */
class TooLarge extends Error {}

/** Pass bytes through a stream. With `max`, stops and throws TooLarge when the output gets larger. */
async function through(
	stream: ByteStream,
	bytes: Uint8Array,
	max = Number.POSITIVE_INFINITY,
): Promise<Uint8Array> {
	const writer = stream.writable.getWriter();
	// A failure shows up on the reading side too; it is reported from there.
	writer.write(bytes).catch(() => {});
	writer.close().catch(() => {});
	const reader = stream.readable.getReader();
	const parts: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		if (!value) continue;
		size += value.length;
		if (size > max) {
			reader.cancel().catch(() => {});
			throw new TooLarge();
		}
		parts.push(value);
	}
	const out = new Uint8Array(size);
	let at = 0;
	for (const part of parts) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}

/** CRC-32 as zlib computes it. */
export function crc32(bytes: Uint8Array): number {
	let crc = 0xffffffff;
	for (const byte of bytes) {
		crc ^= byte;
		for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Write a set file from twelve presets. `modified` is the file's date, in seconds. `device` is the model
 * the file is for (0x250001 = Catalyst 60, the default).
 */
export async function writeSet(
	set: PresetSet,
	modified = Math.floor(Date.now() / 1000),
	device: number = catalyst60.file.device,
): Promise<string> {
	if (set.presets.length !== SET_SIZE) {
		throw new PresetError(`A set holds ${SET_SIZE} presets; ${set.presets.length} were given.`);
	}
	const { deviceVersion } = catalyst60.file;
	const inner = new TextEncoder().encode(
		`${dumps({
			meta: { name: set.name },
			presets: set.presets.map((preset) => ({
				device,
				device_version: deviceVersion,
				meta: { name: preset.name.slice(0, NAME_MAX) },
				tone: preset.tone as { [key: string]: Json },
			})),
		})}
`,
	);
	return `${dumps({
		compression: { crc32: crc32(inner), decompressed_size: inner.length, type: "zlib" },
		encoded_data: toBase64(await through(new CompressionStream("deflate"), inner)),
		encoding: "Base64",
		meta: {
			application: "",
			appversion: 0,
			device,
			device_version: deviceVersion,
			modifieddate: modified,
			name: set.name,
		},
		schema: "L6Setlist",
		version: 2,
	})}\n`;
}

/** Read a set file. Throws a PresetError if it is not one, or is damaged. */
export async function readSet(text: string): Promise<PresetSet> {
	const bad = (why: string) => new PresetError(`This file is not a set of Catalyst presets: ${why}.`);
	let outer: {
		schema?: unknown;
		encoded_data?: unknown;
		compression?: { crc32?: unknown };
		meta?: { name?: unknown };
	};
	if (text.length > FILE_MAX) throw bad("it is too large");
	try {
		outer = JSON.parse(text);
	} catch {
		throw bad("it is not valid JSON");
	}
	if (outer?.schema !== "L6Setlist" || typeof outer.encoded_data !== "string")
		throw bad("wrong kind of file");
	let inner: { meta?: { name?: unknown }; presets?: unknown };
	try {
		const raw = await through(
			new DecompressionStream("deflate"),
			fromBase64(outer.encoded_data),
			UNPACKED_MAX,
		);
		const expected = outer.compression?.crc32;
		if (typeof expected === "number" && expected !== crc32(raw)) throw new Error("checksum");
		inner = JSON.parse(new TextDecoder().decode(raw));
	} catch (error) {
		throw bad(error instanceof TooLarge ? "its contents are too large" : "its contents are damaged");
	}
	const presets = inner?.presets;
	if (!Array.isArray(presets) || presets.length !== SET_SIZE)
		throw bad(`it does not hold ${SET_SIZE} presets`);
	const name = inner.meta?.name ?? outer.meta?.name;
	return {
		name: typeof name === "string" ? name : "",
		presets: presets.map((preset: { meta?: { name?: unknown }; tone?: ToneGroups }) => ({
			name: typeof preset?.meta?.name === "string" ? preset.meta.name.slice(0, NAME_MAX) : "",
			tone: preset?.tone ?? {},
		})),
	};
}
