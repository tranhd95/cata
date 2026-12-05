// What the amp is set to, built from the raw values it reports. Pure functions, no MIDI.

import type { ParamName, Tone } from "./cc.js";
import { catalyst60 } from "./data/catalyst60.js";
import { decodeSetting, type Setting, type SettingValue, settingsOf } from "./settings.js";
import { roundHalfEven } from "./util.js";

export type Slot = "fx1" | "fx2";

export interface AmpState {
	/** The main controls in the units a person uses: knobs 0-100, switches, model names. */
	tone: Tone;
	/** Amp-level advanced settings: Sag, Bias and BiasX in percent, HumEnable as a switch. */
	amp: Record<string, number | boolean>;
	/** Tempo in beats per minute, and the global switches. */
	global: Record<string, number | boolean>;
	/** Advanced settings of the model in Effect 1, by name, as a person sees them. */
	fx1: Record<string, SettingValue>;
	/** Advanced settings of the model in Effect 2, by name, as a person sees them. */
	fx2: Record<string, SettingValue>;
}

type Value = number | boolean;
type IdMeta = { id: number; type: number };

const KNOB_SCALE = 255;
const SLOTS: readonly Slot[] = ["fx1", "fx2"];
const MODEL_PARAM: Record<Slot, "fx1Model" | "fx2Model"> = { fx1: "fx1Model", fx2: "fx2Model" };

const CHOICES: Partial<Record<ParamName, readonly string[]>> = {
	amp: catalyst60.amps.map((amp) => amp.name),
	fx1Model: catalyst60.effects.map((effect) => effect.name),
	fx2Model: catalyst60.effects.map((effect) => effect.name),
	cabinet: catalyst60.cabinets,
	mic: catalyst60.mics,
};

const params = Object.entries(catalyst60.params) as [ParamName, { kind: string; editor?: IdMeta }][];
const TONE_BY_ID = new Map<number, ParamName>(
	params.flatMap(([name, p]) => (p.editor ? [[p.editor.id, name] as const] : [])),
);
const AMP_BY_ID = new Map<number, string>(
	Object.entries(catalyst60.ampDeep).map(([name, p]) => [p.id, name] as const),
);
const GLOBAL_BY_ID = new Map<number, string>(
	Object.entries(catalyst60.global).map(([name, p]) => [p.id, name] as const),
);
const TEMPO_ID = catalyst60.global.TempoMs.id;

export function emptyState(): AmpState {
	return { tone: {}, amp: {}, global: {}, fx1: {}, fx2: {} };
}

/** The ids that exist whatever is loaded: main controls, amp advanced settings, global settings. */
export function baseIds(): number[] {
	return [...TONE_BY_ID.keys(), ...AMP_BY_ID.keys(), ...GLOBAL_BY_ID.keys()];
}

/** The ids of the advanced settings of the effect models named by these raw values. */
export function modelIds(raw: ReadonlyMap<number, Value | null>): number[] {
	return SLOTS.flatMap((slot) => {
		const index = raw.get(catalyst60.params[MODEL_PARAM[slot]].editor.id);
		const effect = typeof index === "number" ? catalyst60.effects[index] : undefined;
		return effect ? effect.settings.map((setting) => setting.id) : [];
	});
}

/** A main control as the amp stores it -> the units a person uses. Undefined if it cannot be shown. */
function shown(name: ParamName, kind: string, value: number): number | boolean | string | undefined {
	if (kind === "choice") return CHOICES[name]?.[value];
	if (kind === "switch") return value !== 0;
	if (name === "gateThreshold") {
		// Stored as -96..0 dB over 0..255; the MIDI control spends its first quarter at -96 dB.
		return value ? roundHalfEven(((32 + (value * 95) / KNOB_SCALE) * 100) / 127) : 0;
	}
	return roundHalfEven((value * 100) / KNOB_SCALE); // gate decay is approximate: its stored scale is not linear
}

/**
 * Fold raw values (by parameter id) into a state and return the new state. The input state is not
 * changed. Use it for a full read and for each report the amp sends.
 */
export function absorb(state: AmpState, raw: ReadonlyMap<number, Value | null>): AmpState {
	const next: AmpState = {
		tone: { ...state.tone },
		amp: { ...state.amp },
		global: { ...state.global },
		fx1: { ...state.fx1 },
		fx2: { ...state.fx2 },
	};
	const tone = next.tone as Record<string, number | boolean | string>;

	// Model changes first: they decide what the other ids mean.
	for (const slot of SLOTS) {
		const index = raw.get(catalyst60.params[MODEL_PARAM[slot]].editor.id);
		const model = typeof index === "number" ? catalyst60.effects[index]?.name : undefined;
		if (model && model !== tone[MODEL_PARAM[slot]]) {
			tone[MODEL_PARAM[slot]] = model;
			next[slot] = {};
		}
	}
	const owners = new Map<number, [Slot, Setting]>();
	for (const slot of SLOTS) {
		const model = tone[MODEL_PARAM[slot]];
		if (typeof model !== "string") continue;
		for (const setting of settingsOf(model)) owners.set(setting.id, [slot, setting]);
	}

	for (const [id, given] of raw) {
		if (given === null) continue;
		const value = Number(given);
		const toneName = TONE_BY_ID.get(id);
		const ampName = AMP_BY_ID.get(id);
		const globalName = GLOBAL_BY_ID.get(id);
		const owner = owners.get(id);
		if (id === TEMPO_ID) {
			if (value) next.global.Tempo = Math.round(600000 / value) / 10;
		} else if (toneName) {
			if (toneName === "fx1Model" || toneName === "fx2Model") continue;
			const display = shown(toneName, catalyst60.params[toneName].kind, value);
			if (display !== undefined) tone[toneName] = display;
		} else if (ampName) {
			next.amp[ampName] = ampName === "HumEnable" ? value !== 0 : roundHalfEven((value * 100) / KNOB_SCALE);
		} else if (globalName) {
			next.global[globalName] = value !== 0;
		} else if (owner) {
			next[owner[0]][owner[1].name] = decodeSetting(owner[1], value);
		}
	}
	return next;
}
