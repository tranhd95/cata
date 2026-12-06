// The direct connection between the main device and a remote: WebRTC, with no relay and no STUN
// server, so that it only ever connects across the local network. The server passes one offer and one
// answer (server/signal.ts); from then on everything goes over a data channel between the two browsers.

import type { Entry } from "cata-core";

/** A message over the link. Large ones are cut into pieces and put together again on the other side. */
export type Message = { t: string } & Record<string, unknown>;

/**
 * The twelve presets as the main device keeps them, sent to the remote after each change. The main
 * device owns the drafts and the saved copies of the slots, so that both devices show the same ones.
 * `current` is the preset that the amp plays. A library preset of the remote has its id; a library
 * preset of the main device is only "main", because the remote does not have it.
 */
export interface SharedPresets {
	bank: Entry[];
	current:
		| { kind: "slot"; index: number }
		| { kind: "library"; owner: "main" }
		| { kind: "library"; owner: "remote"; id: string }
		| null;
	/** What the main device is doing with the amp, in words; null when it is idle. */
	working: string | null;
}

const PIECE = 16_000;
const MORE = "\u0001";
const LAST = "\u0002";

/** A data channel that carries whole messages, however long. */
export class Wire {
	readonly #channel: RTCDataChannel;
	#parts: string[] = [];
	onMessage: (message: Message) => void = () => undefined;

	constructor(channel: RTCDataChannel) {
		this.#channel = channel;
		channel.onmessage = (event) => {
			const data = String(event.data);
			if (data.startsWith(MORE)) {
				this.#parts.push(data.slice(1));
				return;
			}
			const text = data.startsWith(LAST) ? this.#parts.join("") + data.slice(1) : data;
			this.#parts = [];
			try {
				const message = JSON.parse(text) as Message;
				if (message && typeof message.t === "string") this.onMessage(message);
			} catch {
				// not one of ours
			}
		};
	}

	get open(): boolean {
		return this.#channel.readyState === "open";
	}

	send(message: Message): void {
		if (!this.open) return;
		const text = JSON.stringify(message);
		if (text.length <= PIECE) {
			this.#channel.send(text);
			return;
		}
		for (let i = 0; i < text.length; i += PIECE) {
			const last = i + PIECE >= text.length;
			this.#channel.send((last ? LAST : MORE) + text.slice(i, i + PIECE));
		}
	}
}

/** A new connection that may only use addresses on this network. */
export const newConnection = () => new RTCPeerConnection({ iceServers: [] });

/** Wait until the browser has found its local addresses, so that one message carries them all. */
export function gathered(pc: RTCPeerConnection, ms = 4000): Promise<void> {
	if (pc.iceGatheringState === "complete") return Promise.resolve();
	return new Promise((resolve) => {
		const done = () => {
			clearTimeout(timer);
			pc.removeEventListener("icegatheringstatechange", check);
			resolve();
		};
		const check = () => {
			if (pc.iceGatheringState === "complete") done();
		};
		const timer = setTimeout(done, ms);
		pc.addEventListener("icegatheringstatechange", check);
	});
}

/** Resolve when the channel opens; reject after `ms` or if the connection fails first. */
export function opened(
	pc: RTCPeerConnection,
	channel: () => RTCDataChannel | null,
	ms = 20_000,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const fail = () => {
			cleanup();
			reject(
				new Error(
					"Cannot reach the other device. Both must be on the same Wi-Fi. Turn off any VPN, or exclude the browser from it (split tunnelling).",
				),
			);
		};
		const check = () => {
			if (channel()?.readyState === "open") {
				cleanup();
				resolve();
			} else if (pc.connectionState === "failed" || pc.connectionState === "closed") fail();
		};
		const timer = setTimeout(fail, ms);
		const poll = setInterval(check, 100);
		const cleanup = () => {
			clearTimeout(timer);
			clearInterval(poll);
			pc.removeEventListener("connectionstatechange", check);
		};
		pc.addEventListener("connectionstatechange", check);
		check();
	});
}

/** A short name for this device, shown on the computer once it is paired. */
export function deviceName(): string {
	const ua = navigator.userAgent;
	if (/iPhone/.test(ua)) return "iPhone";
	if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
	if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
	return "Another browser";
}

/** Ask the pairing server; long waits come back empty (204) and are asked again until `until()` is false. */
export async function signal(
	path: string,
	init?: RequestInit & { wait?: () => boolean },
): Promise<{ status: number; body: Record<string, unknown> | null }> {
	for (;;) {
		const res = await fetch(path, { cache: "no-store", ...init });
		if (res.status === 204 && init?.method !== "POST" && init?.method !== "DELETE" && init?.wait?.())
			continue;
		const body = res.status === 200 ? ((await res.json()) as Record<string, unknown>) : null;
		return { status: res.status, body };
	}
}

export const post = (path: string, body: unknown) =>
	signal(path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});

/** The address the phone opens: this page, with the code after #pair=. */
export function pairUrl(code: string): string {
	const lan = typeof __PAIR_HOST__ === "string" ? __PAIR_HOST__ : "";
	const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
	const origin = lan && local ? `http://${lan}:${location.port}` : location.origin;
	return `${origin}${location.pathname}#pair=${code}`;
}
