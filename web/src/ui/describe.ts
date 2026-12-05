// How each control reads: its label, range and unit, how a value is written, and the explanation shown
// on hover. All of it comes from cata-core's table of facts and from tips.ts.

import {
	amountNameOf,
	amountScaleOf,
	catalyst60,
	nearest,
	type ScaleName,
	type Setting,
	type Slot,
	type Sound,
	scaleNamed,
	settingsOf,
	shownValues,
} from "cata-core";
import type { Section, Snapshot } from "../device.ts";
import { type Change, isDeep, type Key, split, stateOf, type Value, valueAt } from "./store.ts";
import { TIPS } from "./tips.ts";

export interface Spec {
	name: string;
	label: string;
	kind: "number" | "bool" | "choice";
	min: number;
	max: number;
	unit: string;
	options?: readonly string[];
	/**
	 * For a control that moves in fixed steps: what each step shows, in `unit`. The knob then moves from
	 * step to step, and `min` and `max` are the first and last of these.
	 */
	steps?: {
		shown: readonly number[];
		/** The step a value of this control is on, and the value for a step. */
		at: (value: number) => number;
		value: (step: number) => number;
		/** How a shown number is written, where the unit alone does not say it. */
		text?: (shown: number) => string;
	};
}

const signed = (unit: string) => (shown: number) => `${shown > 0 ? "+" : ""}${shown} ${unit}`;
const STEP_TEXT: Partial<Record<ScaleName, (shown: number) => string>> = {
	blend: (shown) => (shown === 0 ? "Equal" : `${shown < 0 ? "Woofer" : "Horn"} ${Math.abs(shown)}`),
	interval: signed("st"),
	pitch: signed("st"),
	hiCut: (shown) => (shown === scaleNamed("hiCut").off ? "Off" : `${shown} Hz`),
	lowCut: (shown) => (shown === scaleNamed("lowCut").off ? "Off" : `${shown} Hz`),
};

/** A setting on a scale: its value is the shown number itself. */
function scaled(name: string, scaleName: ScaleName): Spec {
	const scale = scaleNamed(scaleName);
	const text = STEP_TEXT[scaleName];
	return {
		...percent(name),
		min: scale.shown[0] ?? 0,
		max: scale.shown[scale.shown.length - 1] ?? 0,
		unit: scale.unit,
		steps: {
			shown: scale.shown,
			at: (value) => nearest(scale.shown, value),
			value: (step) => scale.shown[step] ?? 0,
			...(text ? { text } : {}),
		},
	};
}

/** A setting shown on a straight line between two values (decibels, milliseconds, hertz). */
function linear(setting: Extract<Setting, { kind: "linear" }>): Spec {
	const shown = shownValues(setting);
	const { digits, unit } = setting;
	return {
		...percent(setting.name),
		min: shown[0] ?? setting.min,
		max: shown[shown.length - 1] ?? setting.max,
		unit,
		steps: {
			shown,
			at: (value) => nearest(shown, value),
			value: (step) => shown[step] ?? 0,
			...(digits ? { text: (value: number) => `${value.toFixed(digits)} ${unit}` } : {}),
		},
	};
}

/**
 * The big knob of a pitch effect: the interval in semitones. To the amp it is the slot's amount, a
 * percent sent as a MIDI control change, so each step aims a little inside its band of stored values.
 */
function intervalAmount(name: string, label: string, scaleName: ScaleName): Spec {
	const { stored, shown } = scaleNamed(scaleName);
	const aim = stored.map((low, i) => {
		const next = stored[i + 1];
		return next === undefined ? 100 : Math.round(((low + (next - low) / 4) * 100) / 255);
	});
	return {
		...percent(name),
		label,
		min: shown[0] ?? 0,
		max: shown[shown.length - 1] ?? 0,
		unit: "st",
		steps: {
			shown,
			// the step whose band holds this percent
			at: (percentValue) => {
				const value = (percentValue * 255) / 100 + 0.5;
				let step = 0;
				for (const [i, low] of stored.entries()) if (low <= value) step = i;
				return step;
			},
			value: (step) => aim[step] ?? 0,
			text: signed("st"),
		},
	};
}

/** The noise gate's threshold is a percent to the amp; a person reads it in decibels, -96 to 0. */
function gateThreshold(label: string): Spec {
	const shown = Array.from({ length: 101 }, (_, percentValue) => Math.round(-96 + 0.96 * percentValue));
	return {
		...percent("gateThreshold"),
		label,
		min: -96,
		max: 0,
		unit: "dB",
		steps: { shown, at: (percentValue) => Math.round(percentValue), value: (step) => step },
	};
}

/**
 * The noise gate's decay is a percent to the amp (it goes out as a MIDI control change); a person reads
 * it in milliseconds. One step is one percent, about 10 ms.
 */
function gateDecay(label: string): Spec {
	const scale = scaleNamed("gateDecay");
	const shown = Array.from(
		{ length: 101 },
		(_, percentValue) => scale.shown[nearest(scale.stored, (percentValue * 255) / 100)] ?? 0,
	);
	return {
		...percent("gateDecay"),
		label,
		min: shown[0] ?? 0,
		max: shown[100] ?? 0,
		unit: scale.unit,
		steps: { shown, at: (percentValue) => Math.round(percentValue), value: (step) => step },
	};
}

export const SECTION: Record<Section, string> = {
	amp: "Amp",
	fx1: "Effect 1",
	fx2: "Effect 2",
	global: "Global",
};

const NICE: Record<string, string> = {
	HumEnable: "Hum",
	CabMicEnable: "Cab + mic",
	VolumePedalPost: "Volume pedal after amp",
	TempoSync: "Tempo sync",
	LowCut: "Low cut",
	HiCut: "High cut",
	BiasX: "Bias X",
	// the names Catalyst Edit uses
	Cents1: "Cents",
	LevelVoice1: "Shift level",
	Time1Delay: "Delay",
	DynamicAttack: "Dyn attack",
	DynamicRelease: "Dyn release",
	WowFlutter: "Wow/flutter",
	Interval1: "Interval",
};

/** On these models Catalyst Edit calls the rate "Speed". */
const SPEED_MODELS = new Set(["Opto Trem", "Growler", "Synth String"]);

const MAIN_LABEL: Record<string, string> = {
	gain: "Gain",
	bass: "Bass",
	mid: "Mid",
	treble: "Treble",
	presence: "Presence",
	channelVolume: "Ch Vol",
	boostLevel: "Level",
	boostOn: "Boost",
	gateOn: "Gate",
	gateThreshold: "Threshold",
	gateDecay: "Decay",
	fx1On: "On",
	fx2On: "On",
	fxLoop: "FX loop",
	cabinet: "Cabinet",
	mic: "Mic",
};

const percent = (name: string): Spec => ({ name, label: "", kind: "number", min: 0, max: 100, unit: "%" });
const flag = (name: string): Spec => ({ name, label: "", kind: "bool", min: 0, max: 1, unit: "" });
const pretty = (name: string) => NICE[name] ?? name.replace(/([a-z])([A-Z0-9])/g, "$1 $2");
const labelled = (spec: Spec): Spec => ({ ...spec, label: pretty(spec.name) });

const AMP_SETTINGS = [percent("Sag"), percent("Bias"), percent("BiasX"), flag("HumEnable")].map(labelled);
const GLOBAL_SETTINGS = [
	{ ...percent("Tempo"), min: 20, max: 240, unit: "BPM" },
	flag("CabMicEnable"),
	flag("VolumePedalPost"),
].map(labelled);

export const slotOf = (key: string): Slot | null =>
	key.startsWith("fx1") ? "fx1" : key.startsWith("fx2") ? "fx2" : null;
export const modelKey = (slot: Slot) => (slot === "fx1" ? "fx1Model" : "fx2Model");
export const effectNamed = (name: Value | undefined) => catalyst60.effects.find((e) => e.name === name);

/** The advanced settings of a section, in the amp's order. For an effect slot they depend on the loaded model. */
export function settingList(snap: Snapshot, section: Section): readonly Spec[] {
	if (section === "amp") return AMP_SETTINGS;
	if (section === "global") return GLOBAL_SETTINGS;
	const model = String(snap.state.tone[modelKey(section)] ?? "");
	return settingsOf(model).map((setting): Spec => {
		if (setting.name === "Rate" && SPEED_MODELS.has(model)) {
			const spec =
				setting.kind === "scale"
					? scaled("Rate", setting.scale)
					: setting.kind === "linear"
						? linear(setting)
						: percent("Rate");
			return { ...spec, label: "Speed" };
		}
		if (setting.kind === "switch") return labelled(flag(setting.name));
		if (setting.kind === "percent") return labelled(percent(setting.name));
		if (setting.kind === "choice") {
			return labelled({ ...flag(setting.name), kind: "choice", options: setting.options });
		}
		if (setting.kind === "scale") return labelled(scaled(setting.name, setting.scale));
		if (setting.kind === "linear") return labelled(linear(setting));
		return labelled({ ...percent(setting.name), min: setting.min, max: setting.max, unit: setting.unit });
	});
}

export function spec(snap: Snapshot, key: Key): Spec {
	if (isDeep(key)) {
		const [section, name] = split(key);
		return settingList(snap, section).find((s) => s.name === name) ?? labelled(percent(name));
	}
	const slot = slotOf(key);
	// The amount knob is the mix on most models; on a few it is that model's Intensity, Octave or Fuzz.
	const model = slot ? String(snap.state.tone[modelKey(slot)] ?? "") : "";
	const isAmount = slot !== null && key.endsWith("Amount");
	const label = isAmount ? pretty(amountNameOf(model)) : (MAIN_LABEL[key] ?? key);
	const stepped = isAmount ? amountScaleOf(model) : null;
	if (stepped) return intervalAmount(key, label, stepped);
	if (key === "gateThreshold") return gateThreshold(label);
	const kind = catalyst60.params[key].kind;
	if (key === "gateDecay") return gateDecay(label);
	if (kind === "knob") return { ...percent(key), label };
	return { ...flag(key), label, kind: kind === "switch" ? "bool" : "choice" };
}

export function fmt(snap: Snapshot, key: Key, value: Value | undefined = valueAt(snap, key)): string {
	if (value === undefined) return "?";
	const s = spec(snap, key);
	if (s.kind === "bool") {
		if (key.endsWith("Post") && !isDeep(key)) return value ? "After amp" : "Before amp";
		return value ? "On" : "Off";
	}
	if (s.kind === "choice" && s.options) return s.options[Number(value)] ?? String(value);
	if (s.steps) {
		const shown = s.steps.shown[s.steps.at(Number(value))] ?? 0;
		return s.steps.text?.(shown) ?? `${shown} ${s.unit}`;
	}
	return s.unit ? `${value} ${s.unit}` : String(value);
}

/** The label with its section, for screen readers: "Effect 2 · Decay". */
export function fullLabel(snap: Snapshot, key: Key): string {
	const s = spec(snap, key);
	if (isDeep(key)) return `${SECTION[split(key)[0]]} · ${s.label}`;
	if (key === "amp") return "Amp voicing";
	const slot = slotOf(key);
	if (slot && key.endsWith("Model")) return `${SECTION[slot]} · Model`;
	if (slot && key.endsWith("Post")) return `${SECTION[slot]} · Position`;
	const where = slot
		? SECTION[slot]
		: key.startsWith("gate")
			? "Gate"
			: key.startsWith("boost")
				? "Boost"
				: key === "cabinet" || key === "mic" || key === "fxLoop"
					? "Output"
					: "Amp";
	return where === s.label ? where : `${where} · ${s.label}`;
}

/** The explanation of a control, if there is one. */
export function tip(snap: Snapshot, key: Key): string | undefined {
	if (!isDeep(key)) return TIPS.keys[key];
	const [section, name] = split(key);
	const model = section === "fx1" || section === "fx2" ? snap.state.tone[modelKey(section)] : undefined;
	return TIPS.by[`${model}/${name}`] ?? TIPS.deep[name];
}

/**
 * What a draft changes against its saved version, for any preset, not only the loaded one. The settings
 * of an effect whose model changed are left out: the new model is the change.
 */
export function soundChanges(snap: Snapshot, saved: Sound, draft: Sound): Change[] {
	const before = stateOf(saved);
	const after = stateOf(draft);
	if (!before || !after) return [];
	const was: Snapshot = { ...snap, state: before };
	const now: Snapshot = { ...snap, state: after };
	const changes: Change[] = [];
	if (saved.name !== draft.name) changes.push({ label: "Name", was: saved.name, now: draft.name });
	const keys = new Set<Key>([...(Object.keys(before.tone) as Key[]), ...(Object.keys(after.tone) as Key[])]);
	for (const section of ["amp", "fx1", "fx2", "global"] as const) {
		if (section !== "amp" && section !== "global") {
			const model = section === "fx1" ? "fx1Model" : "fx2Model";
			if (before.tone[model] !== after.tone[model]) continue;
		}
		for (const name of Object.keys(after[section])) keys.add(`${section}/${name}`);
	}
	for (const key of keys) {
		const a = valueAt(was, key);
		const b = valueAt(now, key);
		if (a === undefined || b === undefined || a === b) continue;
		changes.push({ label: fullLabel(now, key), was: fmt(was, key, a), now: fmt(now, key, b) });
	}
	return changes;
}
