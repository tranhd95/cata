// Editor-protocol commands as plain data: what to send, and how to read what comes back.
// Nothing here touches a MIDI port; see session.ts for that.

import { isFrame, unpack } from "./codec.js";

export const ValueType = { Int: 2, Bool: 3 } as const;
export type ValueType = (typeof ValueType)[keyof typeof ValueType];

/** Channel 0 carries parameters and system settings, channel 1 carries presets. */
export type Channel = 0 | 1;

const Command = {
	version: 1,
	get: 11,
	set: 12,
	systemGet: 13,
	systemSet: 14,
	presetName: 6,
	recall: 14,
	setName: 22,
} as const;

/** System setting ids: which preset is loaded (0 = Manual), and "store the current sound in preset N". */
export const SystemSetting = { currentPreset: 1, storeTo: 12 } as const;

/** Longest preset name the amp keeps. */
export const NAME_MAX = 32;

const REPLY = 1;
const REPORT = 5;

export interface Request {
	channel: Channel;
	command: number;
	payload: Uint8Array;
}

function u32(...values: number[]): Uint8Array {
	const out = new Uint8Array(values.length * 4);
	const view = new DataView(out.buffer);
	values.forEach((value, i) => {
		view.setUint32(i * 4, value >>> 0, true);
	});
	return out;
}

function readU32(bytes: Uint8Array, offset: number): number {
	return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, true);
}

function ascii(text: string): number[] {
	return Array.from(text, (ch) => {
		const code = ch.charCodeAt(0);
		return code < 0x80 ? code : 0x3f; // "?"
	});
}

export const request = {
	/** Also the keep-alive: the amp only announces changes for about 5 s after a command. */
	version: (): Request => ({ channel: 0, command: Command.version, payload: new Uint8Array() }),
	get: (id: number): Request => ({ channel: 0, command: Command.get, payload: u32(id) }),
	set: (id: number, type: ValueType, value: number): Request => ({
		channel: 0,
		command: Command.set,
		payload: u32(id, type, value),
	}),
	systemGet: (id: number): Request => ({ channel: 0, command: Command.systemGet, payload: u32(id) }),
	systemSet: (id: number, value: number): Request => ({
		channel: 0,
		command: Command.systemSet,
		payload: u32(id, ValueType.Int, value),
	}),
	/** Name the current (unsaved) sound; it is stored with the next save. */
	setName: (name: string): Request => ({
		channel: 1,
		command: Command.setName,
		payload: Uint8Array.of(...u32(4), ...ascii(name).slice(0, NAME_MAX), 0),
	}),
	/** Load a preset: 0 = Manual, 1-12 = 1A ... 6B. */
	recall: (index: number): Request => ({ channel: 1, command: Command.recall, payload: u32(index) }),
	/** Name of preset 1-12, or of the current sound when no index is given. */
	presetName: (index?: number): Request => ({
		channel: 1,
		command: Command.presetName,
		payload: u32(index ?? 0xffffffff),
	}),
} as const;

/** The data of the frames one request needs: the command with its payload length, then the payload. */
export function chunks(req: Request): Uint8Array[] {
	const head = u32(req.command, req.payload.length);
	return req.payload.length ? [head, req.payload] : [head];
}

export type Incoming =
	| { kind: "reply"; channel: number; payload: Uint8Array }
	/** The amp announces a change made on its own panel (or by another host). */
	| { kind: "report"; id: number; type: number; value: number };

/** Read one incoming MIDI message. Null for anything that is not a reply or a report. */
export function parseIncoming(message: Uint8Array): Incoming | null {
	if (!isFrame(message)) return null;
	const data = unpack(message);
	if (data.length < 8) return null;
	const command = readU32(data, 0);
	const length = readU32(data, 4);
	if (command === REPLY) {
		return { kind: "reply", channel: message[7] ?? 0, payload: data.slice(8, 8 + length) };
	}
	if (command === REPORT && length === 12 && data.length >= 20) {
		return { kind: "report", id: readU32(data, 8), type: readU32(data, 12), value: readU32(data, 16) };
	}
	return null;
}

/** Readers for the payload of a reply. Each takes null (no answer in time) and passes it on. */
export const reply = {
	/** True if the amp acknowledged a set, a store, a recall or a name. */
	ok: (payload: Uint8Array | null): boolean =>
		payload !== null && payload.length >= 4 && readU32(payload, 0) === 0,
	value: (payload: Uint8Array | null): number | boolean | null => {
		if (payload === null || payload.length !== 12 || readU32(payload, 0) !== 0) return null;
		const value = readU32(payload, 8);
		return readU32(payload, 4) === ValueType.Bool ? value !== 0 : value;
	},
	systemValue: (payload: Uint8Array | null): number | null =>
		payload === null || payload.length !== 12 || readU32(payload, 0) !== 0 ? null : readU32(payload, 8),
	name: (payload: Uint8Array | null): string | null => {
		if (payload === null || payload.length < 9) return null;
		const text = payload.subarray(8);
		const end = text.indexOf(0);
		return String.fromCharCode(...text.subarray(0, end < 0 ? text.length : end));
	},
} as const;
