// The browser's side of the Transport: bytes to and from the amp through Web MIDI.

import type { Transport } from "cata-core";

export class MidiUnavailable extends Error {
	override name = "MidiUnavailable";
}

export interface AmpPorts {
	transport: Transport;
	name: string;
	/** Called when the amp is unplugged or switched off. */
	onDisconnect(handler: () => void): void;
	close(): Promise<void>;
}

/**
 * Ask the browser for MIDI access and find the amp. The browser shows a permission prompt the first
 * time, because the editor protocol uses SysEx messages.
 */
export async function openAmp(nameHint = "catalyst"): Promise<AmpPorts> {
	if (!("requestMIDIAccess" in navigator)) {
		throw new MidiUnavailable("This browser has no Web MIDI. Use Chrome, Edge or Firefox on a computer.");
	}
	let access: MIDIAccess;
	try {
		access = await navigator.requestMIDIAccess({ sysex: true });
	} catch {
		throw new MidiUnavailable("MIDI access was refused. Allow MIDI devices for this page and try again.");
	}
	const wanted = (port: MIDIPort) => port.name?.toLowerCase().includes(nameHint) ?? false;
	const input = [...access.inputs.values()].find(wanted);
	const output = [...access.outputs.values()].find(wanted);
	if (!input || !output) {
		throw new MidiUnavailable("The amp was not found. Is it on and connected by USB?");
	}
	try {
		await Promise.all([input.open(), output.open()]);
	} catch {
		throw new MidiUnavailable(
			"The amp's MIDI port could not be opened. Close other programs that use the amp and try again.",
		);
	}

	const listeners = new Set<(message: Uint8Array) => void>();
	input.onmidimessage = (event) => {
		if (!event.data) return;
		for (const listener of listeners) listener(event.data);
	};

	return {
		name: output.name ?? "Catalyst",
		transport: {
			send: (message) => output.send(message),
			onMessage: (listener) => {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
		},
		onDisconnect: (handler) => {
			access.onstatechange = (event) => {
				const port = event.port;
				if (port && (port.id === input.id || port.id === output.id) && port.state === "disconnected") {
					handler();
				}
			};
		},
		close: async () => {
			input.onmidimessage = null;
			access.onstatechange = null;
			await Promise.all([input.close(), output.close()]);
		},
	};
}
