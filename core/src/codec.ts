// The editor protocol's wire format: SysEx frames whose data is packed into 7-bit bytes.

/** Start of every editor-protocol message: SysEx start, the Line 6 maker id, then the product bytes. */
export const HEADER = Uint8Array.of(0xf0, 0x00, 0x01, 0x0c, 0x25, 0x01, 0x4d);

/** The standard MIDI identity request. The amp ignores editor commands until it has seen one. */
export const IDENTITY_REQUEST = Uint8Array.of(0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7);

const DATA_START = 12;

/**
 * 7-bit packing. A MIDI data byte may not use its top bit, so the data goes out in groups of
 * seven bytes, each group preceded by one byte that holds the seven top bits.
 */
export function pack(data: Uint8Array): Uint8Array {
	const groups = Math.ceil(data.length / 7);
	const out = new Uint8Array(groups * 8);
	for (let g = 0; g < groups; g++) {
		let top = 0;
		for (let k = 0; k < 7; k++) {
			const byte = data[g * 7 + k] ?? 0;
			if (byte & 0x80) top |= 0x40 >> k;
			out[g * 8 + 1 + k] = byte & 0x7f;
		}
		out[g * 8] = top;
	}
	return out;
}

/** The data inside one complete frame (from 0xF0 to 0xF7). */
export function unpack(message: Uint8Array): Uint8Array {
	const body = message.subarray(DATA_START, message.length - 1);
	const length = (((message[10] ?? 0) << 4) | (message[11] ?? 0)) + 1;
	const out = new Uint8Array(body.length);
	let n = 0;
	for (let s = 0; s < body.length; s += 8) {
		const top = body[s] ?? 0;
		for (let k = 0; k < 7 && s + 1 + k < body.length; k++) {
			const byte = body[s + 1 + k] ?? 0;
			out[n++] = top & (0x40 >> k) ? byte | 0x80 : byte;
		}
	}
	return out.slice(0, Math.min(length, n));
}

/** One frame: header, channel, counter, index, length (two nibbles), packed data, SysEx end. */
export function frame(channel: number, counter: number, data: Uint8Array): Uint8Array {
	const last = data.length - 1;
	const packed = pack(data);
	const out = new Uint8Array(DATA_START + packed.length + 1);
	out.set(HEADER);
	out.set([channel, counter & 0x7f, 0, last >> 4, last & 15], HEADER.length);
	out.set(packed, DATA_START);
	out[out.length - 1] = 0xf7;
	return out;
}

/** True if the bytes are an editor-protocol frame (and not, say, an identity reply). */
export function isFrame(message: Uint8Array): boolean {
	return message.length > DATA_START && HEADER.every((byte, i) => message[i] === byte);
}
