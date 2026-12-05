// The browser's side of the Transport: bytes to and from the amp through Web MIDI.

import { type AmpInfo, probe, type Transport } from "cata-core";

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

const NAME_HINT = "catalyst";

/** An amp the browser can see: its output port's id, and the name to show. */
export interface FoundAmp {
	id: string;
	name: string;
}

/** The amp's model from its port's name, without what the system adds ("Catalyst 60-112 MIDI" -> "Catalyst 60"). */
function shortName(port: string | null): string {
	return port?.match(/catalyst\s*\d*/i)?.[0].trim() ?? "Catalyst";
}

/** Each amp as a pair of ports: its output, and the input with the same name (or in the same place). */
function amps(access: MIDIAccess): { output: MIDIOutput; input: MIDIInput; name: string }[] {
	const wanted = (port: MIDIPort) => port.name?.toLowerCase().includes(NAME_HINT) ?? false;
	const outputs = [...access.outputs.values()].filter((p) => wanted(p) && p.state === "connected");
	const inputs = [...access.inputs.values()].filter((p) => wanted(p) && p.state === "connected");
	return outputs.flatMap((output, i) => {
		const input =
			inputs.find((p) => p.name === output.name && p.manufacturer === output.manufacturer) ?? inputs[i];
		return input ? [{ output, input, name: shortName(output.name) }] : [];
	});
}

/**
 * Report the amps the browser can see, now and whenever one is plugged in or out. Only once MIDI is
 * allowed for this page: asking would show the browser's prompt, which waits for a click on Connect.
 * Calls back with null while that is not known.
 */
export async function watchAmps(report: (found: FoundAmp[] | null) => void): Promise<void> {
	if (import.meta.env.DEV) {
		const { simOn, SIM_AMP } = await import("./dev/simAmp.ts");
		if (simOn) return report([SIM_AMP]);
	}
	if (!("requestMIDIAccess" in navigator)) return report(null);
	try {
		const permission = await navigator.permissions.query({
			name: "midi",
			sysex: true,
		} as unknown as PermissionDescriptor);
		if (permission.state !== "granted") {
			report(null);
			permission.addEventListener("change", () => void watchAmps(report), { once: true });
			return;
		}
		const access = await navigator.requestMIDIAccess({ sysex: true });
		const tell = () => report(amps(access).map(({ output, name }) => ({ id: output.id, name })));
		access.addEventListener("statechange", tell);
		tell();
	} catch {
		report(null);
	}
}

/**
 * Ask the browser for MIDI access and open the amp: the one with this output id, or the only one there
 * is. The browser shows a permission prompt the first time, because the editor protocol uses SysEx.
 */
export async function openAmp(id?: string): Promise<AmpPorts> {
	if (import.meta.env.DEV) {
		const { simOn, simAmp, SIM_ID } = await import("./dev/simAmp.ts");
		if (simOn && (!id || id === SIM_ID)) return simAmp.ports();
	}
	if (!("requestMIDIAccess" in navigator)) {
		throw new MidiUnavailable("This browser has no Web MIDI. Use Chrome or Edge.");
	}
	let access: MIDIAccess;
	try {
		access = await navigator.requestMIDIAccess({ sysex: true });
	} catch {
		throw new MidiUnavailable("MIDI access is blocked. Allow MIDI devices for this site, then try again.");
	}
	const found = amps(access);
	const chosen = id
		? found.find(({ output }) => output.id === id)
		: found.length === 1
			? found[0]
			: undefined;
	if (!chosen) {
		throw new MidiUnavailable(
			found.length > 1
				? "More than one amp is connected. Select one."
				: "No amp found. Is it on and connected with USB?",
		);
	}
	const { input, output } = chosen;
	try {
		await Promise.all([input.open(), output.open()]);
	} catch {
		throw new MidiUnavailable(
			"Cannot open the amp's MIDI port. Close other programs that use the amp, then try again.",
		);
	}

	const listeners = new Set<(message: Uint8Array) => void>();
	let gone: ((event: Event) => void) | null = null;
	input.onmidimessage = (event) => {
		if (!event.data) return;
		for (const listener of listeners) listener(event.data);
	};

	return {
		name: shortName(output.name),
		transport: {
			send: (message) => output.send(message),
			onMessage: (listener) => {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
		},
		onDisconnect: (handler) => {
			gone = (event) => {
				const port = (event as MIDIConnectionEvent).port;
				if (port && (port.id === input.id || port.id === output.id) && port.state === "disconnected") {
					handler();
				}
			};
			access.addEventListener("statechange", gone);
		},
		close: async () => {
			input.onmidimessage = null;
			if (gone) access.removeEventListener("statechange", gone);
			await Promise.all([input.close(), output.close()]);
		},
	};
}

/**
 * Ask an amp what it is (model and firmware) without connecting to it: open its ports, ask, close
 * them. Null if it could not be asked, for example while another program has the amp.
 */
export async function probeAmp(id: string): Promise<AmpInfo | null> {
	try {
		const ports = await openAmp(id);
		try {
			return await probe(ports.transport, { timeoutMs: 600 });
		} finally {
			await ports.close();
		}
	} catch {
		return null;
	}
}
