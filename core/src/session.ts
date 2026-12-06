// One open conversation with the amp over the editor protocol.

import { frame, IDENTITY_REQUEST, memberOf } from "./codec.js";
import {
	type Channel,
	chunks,
	parseIncoming,
	type Request,
	reply,
	request,
	SystemSetting,
	type ValueType,
} from "./commands.js";

/**
 * How bytes reach the amp. Each shell supplies its own: Web MIDI in a browser, a MIDI library in
 * Node. A message is one complete MIDI message, so a SysEx runs from 0xF0 to 0xF7.
 */
export interface Transport {
	send(message: Uint8Array): void | Promise<void>;
	/** Call the listener for every incoming message. Returns a function that stops listening. */
	onMessage(listener: (message: Uint8Array) => void): () => void;
}

export interface Report {
	id: number;
	type: number;
	value: number;
}

export interface SessionOptions {
	/** How long to wait for the amp's answer to one command. Default 1000 ms. */
	timeoutMs?: number;
	/** Called when the amp announces a change, e.g. a knob turned on its panel. */
	onReport?: (report: Report) => void;
}

export class SessionError extends Error {
	override name = "SessionError";
}

const HELLO_ATTEMPTS = 3;

export class Session {
	readonly #transport: Transport;
	readonly #timeoutMs: number;
	readonly #onReport: ((report: Report) => void) | undefined;
	readonly #stop: () => void;
	readonly #counters: [number, number] = [0, 0];
	#waiting: { channel: number; resolve: (payload: Uint8Array) => void } | null = null;
	#onSysex: ((message: Uint8Array) => void) | null = null;
	/** The amp's answer to the identity request, as received. Null until `hello` has succeeded. */
	identity: Uint8Array | null = null;
	/**
	 * The model of the amp, from its answer to the identity request (codec.ts, MODELS): editor messages
	 * carry it. 1 (Catalyst 60) until the amp has said otherwise.
	 */
	member = 1;
	// Commands go out one at a time: a second set sent before the first is answered can stall the amp.
	#queue: Promise<unknown> = Promise.resolve();

	constructor(transport: Transport, options: SessionOptions = {}) {
		this.#transport = transport;
		this.#timeoutMs = options.timeoutMs ?? 1000;
		this.#onReport = options.onReport;
		this.#stop = transport.onMessage((message) => this.#receive(message));
	}

	/** Stop listening. The transport itself stays open; closing it is the shell's job. */
	close(): void {
		this.#stop();
	}

	/** Introduce ourselves. The amp ignores editor commands until it has seen an identity request. */
	async hello(): Promise<void> {
		// An amp that has not been spoken to for a few minutes ignores the first request and answers the
		// next one at once, so the request is repeated before giving up.
		let answered = false;
		for (let attempt = 0; attempt < HELLO_ATTEMPTS && !answered; attempt++) {
			const seen = new Promise<boolean>((resolve) => {
				const timer = setTimeout(() => resolve(false), this.#timeoutMs);
				this.#onSysex = () => {
					clearTimeout(timer);
					resolve(true);
				};
			});
			await this.#transport.send(IDENTITY_REQUEST);
			answered = await seen;
			this.#onSysex = null;
		}
		if (!answered) throw new SessionError("The amp did not answer the identity request.");
		if ((await this.call(request.version())) === null) {
			throw new SessionError("The amp did not answer the editor protocol's version request.");
		}
	}

	/**
	 * Wait for the standard identity reply, which says which device this is; ask again if it does not
	 * come. The amp's own reply often comes first, and the standard one can be late. Null if it never came.
	 */
	async identify(ms = 1000): Promise<Uint8Array | null> {
		const until = (deadline: number) =>
			new Promise<void>((resolve) => {
				const check = () => (this.identity || Date.now() >= deadline ? resolve() : setTimeout(check, 25));
				check();
			});
		await until(Date.now() + ms);
		if (!this.identity) {
			await this.#transport.send(IDENTITY_REQUEST);
			await until(Date.now() + ms);
		}
		return this.identity;
	}

	/** Send one command and wait for its reply. Null if the amp did not answer in time. */
	call(req: Request): Promise<Uint8Array | null> {
		const result = this.#queue.then(() => this.#exchange(req));
		this.#queue = result.catch(() => undefined);
		return result;
	}

	/** The firmware version as one number, e.g. 0x02020000 for 2.02. Null if the amp did not say. */
	async firmware(): Promise<number | null> {
		const payload = await this.call(request.version());
		if (payload === null || payload.length !== 4) return null;
		return new DataView(payload.buffer, payload.byteOffset).getUint32(0, true);
	}

	/** Also serves as the keep-alive: the amp only announces changes for about 5 s after a command. */
	async version(): Promise<boolean> {
		return (await this.call(request.version())) !== null;
	}

	async get(id: number): Promise<number | boolean | null> {
		return reply.value(await this.call(request.get(id)));
	}

	/** True if the amp acknowledged. */
	async set(id: number, type: ValueType, value: number | boolean): Promise<boolean> {
		return reply.ok(await this.call(request.set(id, type, Number(value))));
	}

	async systemGet(id: number): Promise<number | null> {
		return reply.systemValue(await this.call(request.systemGet(id)));
	}

	async systemSet(id: number, value: number): Promise<boolean> {
		return reply.ok(await this.call(request.systemSet(id, value)));
	}

	/** Name the current (unsaved) sound; it is stored with the next save. */
	async setName(name: string): Promise<boolean> {
		return reply.ok(await this.call(request.setName(name)));
	}

	/** Save the current sound into preset 1-12 (1A ... 6B). Overwrites what is there. */
	async store(index: number): Promise<boolean> {
		if (!Number.isInteger(index) || index < 1 || index > 12) {
			throw new RangeError("preset index must be 1-12");
		}
		return this.systemSet(SystemSetting.storeTo, index);
	}

	/** Load a preset: 0 = Manual, 1-12 = 1A ... 6B. */
	async recall(index: number): Promise<boolean> {
		return reply.ok(await this.call(request.recall(index)));
	}

	/** Index of the loaded preset: 0 = Manual, 1-12 = 1A ... 6B. */
	currentPreset(): Promise<number | null> {
		return this.systemGet(SystemSetting.currentPreset);
	}

	/** Name of preset 1-12, or of the current sound when no index is given. */
	async presetName(index?: number): Promise<string | null> {
		return reply.name(await this.call(request.presetName(index)));
	}

	async #exchange(req: Request): Promise<Uint8Array | null> {
		const answer = new Promise<Uint8Array | null>((resolve) => {
			const timer = setTimeout(() => {
				this.#waiting = null;
				resolve(null);
			}, this.#timeoutMs);
			this.#waiting = {
				channel: req.channel,
				resolve: (payload) => {
					clearTimeout(timer);
					this.#waiting = null;
					resolve(payload);
				},
			};
		});
		for (const data of chunks(req)) await this.#send(req.channel, data);
		return answer;
	}

	async #send(channel: Channel, data: Uint8Array): Promise<void> {
		await this.#transport.send(frame(channel, this.#counters[channel], data, this.member));
		this.#counters[channel] = (this.#counters[channel] + 1) & 0x7f;
	}

	#receive(message: Uint8Array): void {
		if (message[0] === 0xf0) {
			// The amp answers the identity request twice: a standard MIDI identity reply, and one of its
			// own. They can come in either order; the standard one says which device this is.
			if (message[1] === 0x7e && message[3] === 0x06 && message[4] === 0x02) this.identity = message;
			// Both answers say the model; the first one is enough to address the editor messages.
			this.member = memberOf(message) ?? this.member;
			this.#onSysex?.(message);
		}
		const incoming = parseIncoming(message);
		if (incoming === null) return;
		if (incoming.kind === "report") {
			this.#onReport?.({ id: incoming.id, type: incoming.type, value: incoming.value });
		} else if (this.#waiting?.channel === incoming.channel) {
			this.#waiting.resolve(incoming.payload);
		}
	}
}
