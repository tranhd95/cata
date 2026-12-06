// A simulated Catalyst 60: the page runs fully connected without the amp. It is the demo (?demo, in every
// build) and the amp of the page tests (?sim, dev server only); see demo.ts. It is a separate chunk of
// the build, loaded only in those two modes.
//
// It answers the same editor protocol as the amp: identity, version, get, set, the loaded preset,
// recall, store, and preset names. Like the amp, it keeps its twelve presets and its current sound when
// the page reloads (in this browser's storage); `simAmp.reset()` and a reload bring back the factory set.
// In the console, `simAmp.turn("gain", 80)` turns a knob as if on the amp's own panel, and
// `simAmp.unplug()` pulls the cable.

import {
	catalyst60,
	encodeSetting,
	frame,
	isFrame,
	type ParamName,
	PRESET_SLOTS,
	type Setting,
	shownValues,
	type Transport,
	unpack,
} from "cata-core";
import { simulated } from "./demo.ts";
import type { AmpPorts, FoundAmp } from "./webmidi.ts";

export const SIM_ID = "sim-catalyst-60";
export const SIM_AMP: FoundAmp = { id: SIM_ID, name: "Catalyst 60 (simulated)" };

const FIRMWARE = 0x02020000; // 2.02, the tested version
const REPLY_MS = 4;
const MODEL_MS = 60; // the amp takes a moment to load a model
/** MIDI identity reply: maker 00 01 0C, family 0x25, member (1 = Catalyst 60), version 2.02. */
const identityReply = (member: number) =>
	Uint8Array.of(0xf0, 0x7e, 0, 6, 2, 0, 1, 0x0c, 0x25, 0, member, 0, 0, 0, 2, 2, 0xf7);

type Values = Map<number, number>;

const u32 = (...values: number[]) => {
	const out = new Uint8Array(values.length * 4);
	const view = new DataView(out.buffer);
	values.forEach((v, i) => {
		view.setUint32(i * 4, v >>> 0, true);
	});
	return out;
};
const read = (data: Uint8Array, at: number) =>
	new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(at, true);
const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((p) => [...p]));
const ascii = (s: string) => Uint8Array.from(s, (ch) => ch.charCodeAt(0) & 0x7f);

const P = catalyst60.params;
const SETTINGS = new Map<number, Setting>(
	catalyst60.effects.flatMap((effect) => effect.settings.map((s) => [s.id, s as Setting] as const)),
);
const MODEL_IDS = new Set<number>([P.amp.editor.id, P.fx1Model.editor.id, P.fx2Model.editor.id]);

/** A plausible stored value for an id the preset does not set: the middle of its range. */
function fallback(id: number): number {
	const setting = SETTINGS.get(id);
	if (!setting) return 0;
	if (setting.kind === "percent") return 128;
	if (setting.kind === "switch" || setting.kind === "choice") return 0;
	if (setting.kind === "linear") return Math.round((setting.storedMax ?? 255) * 0.75);
	try {
		const shown = shownValues(setting);
		return encodeSetting(setting, shown[Math.floor(shown.length / 2)] ?? 0) as number;
	} catch {
		return 0;
	}
}

const fx = (name: string) => catalyst60.effects.findIndex((e) => e.name === name);
const amp = (name: string) => catalyst60.amps.findIndex((a) => a.name === name);
const pct = (v: number) => Math.round((v * 255) / 100);

/** Twelve presets with different amps and effects, so lists and cards have something to show. */
const PRESETS: {
	name: string;
	amp: string;
	fx1: string;
	fx2: string;
	gain: number;
	on: [boolean, boolean];
}[] = [
	{ name: "Clean Sparkle", amp: "Clean", fx1: "Plasti Chorus", fx2: "Hall", gain: 25, on: [true, true] },
	{
		name: "Edge of Breakup",
		amp: "Chime",
		fx1: "Simple Delay",
		fx2: "Hot Spring",
		gain: 45,
		on: [false, true],
	},
	{ name: "Blues Lead", amp: "Crunch", fx1: "Transistor Tape", fx2: "Plate", gain: 60, on: [true, true] },
	{ name: "Rhythm Crunch", amp: "Dynamic", fx1: "Opto Trem", fx2: "Chamber", gain: 55, on: [false, false] },
	{
		name: "Hi Gain Chug",
		amp: "Hi Gain",
		fx1: "Pitch Shift",
		fx2: "Ducking Delay",
		gain: 80,
		on: [false, true],
	},
	{ name: "Solo Boost", amp: "Hi Gain", fx1: "Adriatic Delay", fx2: "Hall", gain: 75, on: [true, true] },
	{ name: "Ambient Swell", amp: "Clean", fx1: "Dual Delay", fx2: "Ganymede", gain: 20, on: [true, true] },
	{
		name: "Shoegaze Wall",
		amp: "Boutique",
		fx1: "Tycoctavia Fuzz",
		fx2: "Plateaux",
		gain: 70,
		on: [true, true],
	},
	{ name: "Funk Wah", amp: "Clean", fx1: "Growler", fx2: "Plate", gain: 30, on: [true, false] },
	{ name: "Surf", amp: "Chime", fx1: "Opto Trem", fx2: "Hot Spring", gain: 35, on: [true, true] },
	{ name: "Doom", amp: "Hi Gain", fx1: "Bass Octaver", fx2: "Chamber", gain: 90, on: [true, true] },
	{ name: "Leslie Organ", amp: "Boutique", fx1: "Rotary", fx2: "Hall", gain: 40, on: [true, false] },
];

function presetValues(p: (typeof PRESETS)[number], index: number): Values {
	const v: Values = new Map();
	v.set(P.amp.editor.id, Math.max(0, amp(p.amp)));
	v.set(P.fx1Model.editor.id, Math.max(0, fx(p.fx1)));
	v.set(P.fx2Model.editor.id, Math.max(0, fx(p.fx2)));
	v.set(P.gain.editor.id, pct(p.gain));
	v.set(P.bass.editor.id, pct(50 + ((index * 7) % 20) - 10));
	v.set(P.mid.editor.id, pct(55));
	v.set(P.treble.editor.id, pct(60 - ((index * 3) % 15)));
	v.set(P.presence.editor.id, pct(45));
	v.set(P.channelVolume.editor.id, pct(65));
	v.set(P.boostOn.editor.id, index % 3 === 2 ? 1 : 0);
	v.set(P.boostLevel.editor.id, pct(40));
	v.set(P.gateOn.editor.id, p.gain > 70 ? 1 : 0);
	v.set(P.gateThreshold.editor.id, pct(30));
	v.set(P.gateDecay.editor.id, pct(40));
	v.set(P.fx1On.editor.id, p.on[0] ? 1 : 0);
	v.set(P.fx2On.editor.id, p.on[1] ? 1 : 0);
	v.set(P.fx1Amount.editor.id, pct(45));
	v.set(P.fx2Amount.editor.id, pct(35));
	v.set(P.fx1Post.editor.id, 0);
	v.set(P.fx2Post.editor.id, 1);
	v.set(P.cabinet.editor.id, index % Math.max(1, catalyst60.cabinets.length));
	v.set(P.mic.editor.id, index % Math.max(1, catalyst60.mics.length));
	v.set(catalyst60.ampDeep.Sag.id, 128);
	v.set(catalyst60.ampDeep.HumEnable.id, 1);
	v.set(catalyst60.ampDeep.Bias.id, 128);
	v.set(catalyst60.ampDeep.BiasX.id, 128);
	return v;
}

const MEMORY_KEY = "cata.sim.presets";
const KEEP_MS = 300;
interface Memory {
	slots: [number, number][][];
	names: string[];
	/** The current sound, as the amp keeps it while it is on: preset, name and values. */
	current?: number;
	name?: string | null;
	values?: [number, number][];
}

/** The presets saved in an earlier visit, if any. */
function stored(): Memory | null {
	try {
		const memory = JSON.parse(localStorage.getItem(MEMORY_KEY) ?? "null") as Memory | null;
		return memory?.slots.length === 12 && memory.names.length === 12 ? memory : null;
	} catch {
		return null;
	}
}

const memory = stored();

class SimulatedAmp {
	readonly slots: Values[] = memory?.slots.map((pairs) => new Map(pairs)) ?? PRESETS.map(presetValues);
	readonly names: string[] = memory?.names ?? PRESETS.map((p, i) => `${PRESET_SLOTS[i]} ${p.name}`);
	/** What the amp is set to now. Starts on preset 1A. */
	values: Values = new Map(memory?.values ?? this.slots[0]);
	/** Global settings live outside presets. */
	readonly global: Values = new Map([
		[catalyst60.global.TempoMs.id, 500],
		[catalyst60.global.VolumePedalPost.id, 0],
		[catalyst60.global.CabMicEnable.id, 1],
	]);
	/**
	 * Where the knobs on the panel point, set by `turn`. Manual plays them; a change sent by the page
	 * then replaces the setting until that knob is turned again, as on the real amp.
	 */
	readonly panel: Values = new Map();
	current = memory?.current ?? 1;
	currentName: string | null = memory?.name ?? null;
	plugged = true;
	/**
	 * The model it answers as: 1 = Catalyst 60, 2 = 100, 3 = 200 (cata-core MODELS). Like the real amp, it
	 * ignores editor messages for another model. Tests set it to try the other models.
	 */
	member = 1;
	#keeping: ReturnType<typeof setTimeout> | null = null;
	#listeners = new Set<(message: Uint8Array) => void>();
	#unplugged = new Set<() => void>();
	#pending: { channel: number; command: number } | null = null;

	get(id: number): number {
		const store = this.global.has(id) ? this.global : this.values;
		if (!store.has(id)) store.set(id, fallback(id));
		return store.get(id) ?? 0;
	}

	#emit(message: Uint8Array, delay = REPLY_MS): true {
		setTimeout(() => {
			if (!this.plugged) return;
			for (const listener of this.#listeners) listener(message);
		}, delay);
		return true;
	}

	#answer(channel: number, payload: Uint8Array, delay?: number): true {
		return this.#emit(frame(channel, 0, join(u32(1, payload.length), payload), this.member), delay);
	}

	#run(channel: number, command: number, data: Uint8Array): true {
		if (channel === 0 && command === 1)
			return this.#emit(frame(0, 0, join(u32(1, 4), u32(FIRMWARE)), this.member));
		if (channel === 0 && command === 11) return this.#answer(0, u32(0, 2, this.get(read(data, 0))));
		if (channel === 0 && command === 12) {
			const id = read(data, 0);
			const value = read(data, 8);
			(this.global.has(id) ? this.global : this.values).set(id, value);
			this.#changed();
			return this.#answer(0, u32(0), MODEL_IDS.has(id) ? MODEL_MS : REPLY_MS);
		}
		if (channel === 0 && command === 13) return this.#answer(0, u32(0, 2, this.current));
		if (channel === 0 && command === 14) {
			const [id, value] = [read(data, 0), read(data, 8)];
			if (id === 12 && value >= 1 && value <= 12) {
				// store the current sound into preset `value`
				this.slots[value - 1] = new Map(this.values);
				const name = this.currentName ?? this.names[this.current - 1]?.slice(3) ?? "";
				this.names[value - 1] = `${PRESET_SLOTS[value - 1]} ${name.replace(/^\d[AB] /, "")}`;
				this.#keep();
				this.current = value;
			} else if (id === 1) {
				this.current = value;
				this.#changed();
			}
			return this.#answer(0, u32(0));
		}
		if (channel === 1 && command === 22) {
			this.currentName = String.fromCharCode(...data.subarray(4, data.indexOf(0, 4)));
			this.#changed();
			return this.#answer(1, u32(0));
		}
		if (channel === 1 && command === 6) {
			const index = read(data, 0);
			const name =
				index === 0xffffffff ? (this.currentName ?? this.names[this.current - 1]) : this.names[index - 1];
			return this.#answer(1, join(u32(0, 0), ascii(name ?? "")));
		}
		if (channel === 1 && command === 14) {
			this.#recall(read(data, 0));
			return this.#answer(1, u32(0), MODEL_MS);
		}
		// anything else: say no, as the amp does for a request it does not know
		return this.#answer(channel, u32(1));
	}

	/** Load a preset: 0 = Manual (the sound with the panel knobs where they point), 1-12 = 1A ... 6B. */
	#recall(index: number): void {
		this.current = index;
		this.currentName = index === 0 ? "Manual" : null;
		const saved = this.slots[index - 1];
		if (saved) this.values = new Map(saved);
		if (index === 0) for (const [id, value] of this.panel) this.values.set(id, value);
		this.#changed();
	}

	/** A main control sent as MIDI CC: store it, then announce it as the amp does. */
	#controlChange(controller: number, value: number): void {
		const entry = Object.values(P).find((p) => p.cc === controller) as
			| { kind: string; editor?: { id: number } }
			| undefined;
		if (!entry?.editor) return;
		const stored =
			entry.kind === "knob"
				? Math.round((value * 255) / 127)
				: entry.kind === "switch"
					? value >= 64
						? 1
						: 0
					: value;
		this.values.set(entry.editor.id, stored);
		this.#changed();
		this.#emit(
			frame(0, 0, join(u32(5, 12), u32(entry.editor.id, 2, stored)), this.member),
			MODEL_IDS.has(entry.editor.id) ? MODEL_MS : REPLY_MS,
		);
		this.#loadedModel(entry.editor.id, stored);
	}

	/**
	 * An effect model loaded by CC starts from its factory settings, and the amp announces each of them.
	 * The panel waits for those before it counts the preset as changed.
	 */
	#loadedModel(id: number, index: number): void {
		if (id !== P.fx1Model.editor.id && id !== P.fx2Model.editor.id) return;
		for (const setting of catalyst60.effects[index]?.settings ?? []) {
			const value = fallback(setting.id);
			this.values.set(setting.id, value);
			this.#emit(frame(0, 0, join(u32(5, 12), u32(setting.id, 2, value)), this.member), MODEL_MS + 5);
		}
	}

	readonly transport: Transport = {
		send: (message) => {
			if (!this.plugged) return;
			const status = (message[0] ?? 0) & 0xf0;
			if (status === 0xb0) {
				this.#controlChange(message[1] ?? 0, message[2] ?? 0);
				return;
			}
			if (status === 0xc0) {
				this.#recall(message[1] ?? 0);
				return;
			}
			if (!isFrame(message)) {
				if (message[1] === 0x7e) this.#emit(identityReply(this.member));
				return;
			}
			if (message[5] !== this.member) return; // an editor message for another model
			const channel = message[7] ?? 0;
			const data = unpack(message);
			if (this.#pending) {
				const { command } = this.#pending;
				this.#pending = null;
				this.#run(channel, command, data);
				return;
			}
			const [command, length] = [read(data, 0), read(data, 4)];
			if (length) this.#pending = { channel, command };
			else this.#run(channel, command, data);
		},
		onMessage: (listener) => {
			this.#listeners.add(listener);
			return () => this.#listeners.delete(listener);
		},
	};

	/** Turn a main control as if on the amp's panel: knobs 0-100, switches 0 or 1, models by index. */
	turn(name: ParamName, value: number): void {
		const param = P[name] as { kind: string; editor?: { id: number } };
		if (!param.editor) throw new Error(`${name} cannot be reported by the amp.`);
		const stored = param.kind === "knob" ? pct(value) : value;
		this.panel.set(param.editor.id, stored);
		this.values.set(param.editor.id, stored);
		this.#changed();
		this.#emit(frame(0, 0, join(u32(5, 12), u32(param.editor.id, 2, stored)), this.member));
	}

	/** Keep the current sound soon: a knob that turns sends many changes, and one write is enough. */
	#changed(): void {
		this.#keeping ??= setTimeout(() => {
			this.#keeping = null;
			this.#keep();
		}, KEEP_MS);
	}

	/** Like the amp, keep the presets and the current sound when the page reloads. */
	#keep(): void {
		try {
			const memory: Memory = {
				slots: this.slots.map((slot) => [...slot]),
				names: this.names,
				current: this.current,
				name: this.currentName,
				values: [...this.values],
			};
			localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
		} catch {
			// storage blocked: the presets last until the page reloads
		}
	}

	/** Back to the twelve factory presets of the simulation. Reload the page afterwards. */
	reset(): void {
		if (this.#keeping) clearTimeout(this.#keeping);
		this.#keeping = null;
		localStorage.removeItem(MEMORY_KEY);
	}

	/** Pull the USB cable: the amp stops answering and its port goes away. */
	unplug(): void {
		this.plugged = false;
		for (const handler of this.#unplugged) handler();
	}

	/** Plug it back in. Connect again from the page. */
	plug(): void {
		this.plugged = true;
	}

	ports(): AmpPorts {
		this.plugged = true;
		let gone: (() => void) | null = null;
		return {
			name: SIM_AMP.name,
			transport: this.transport,
			onDisconnect: (handler) => {
				gone = handler;
				this.#unplugged.add(handler);
			},
			close: async () => {
				if (gone) this.#unplugged.delete(gone);
			},
		};
	}
}

export const simAmp = new SimulatedAmp();

if (simulated) (window as unknown as { simAmp: SimulatedAmp }).simAmp = simAmp;
