// The advanced settings of each effect model: what they are called and how their stored values read.

import { catalyst60 } from "./data/catalyst60.js";
import { roundHalfEven } from "./util.js";

interface Base {
	name: string;
	/** The editor protocol's parameter id. */
	id: number;
}

export type Setting =
	/** Stored 0-255, shown 0-100. */
	| (Base & { kind: "percent" })
	| (Base & { kind: "switch" })
	/** Stored as the position in `options`. */
	| (Base & { kind: "choice"; options: readonly string[] })
	/** Moves in fixed steps: see `catalyst60.scales`. Shown in that scale's unit, e.g. 2.5 Hz or -7 semitones. */
	| (Base & { kind: "scale"; scale: ScaleName })
	/**
	 * Shown on a straight line from `min` (stored 0) to `max` (stored `storedMax`, 255 unless given), with
	 * `digits` decimals. With `floor` the shown value is cut off, not rounded.
	 */
	| (Base & {
			kind: "linear";
			min: number;
			max: number;
			unit: string;
			digits: number;
			floor?: boolean;
			storedMax?: number;
	  })
	/** Stored as shown, e.g. hertz or milliseconds. */
	| (Base & { kind: "number"; min: number; max: number; unit: string });

export type SettingValue = number | boolean;

export type ScaleName = keyof typeof catalyst60.scales;

/** A setting that moves in fixed steps: what the amp stores for each step, and what the step means. */
export interface Scale {
	stored: readonly number[];
	shown: readonly number[];
	unit: string;
	/** The shown value that switches the setting off (a filter at the end of its range). */
	off?: number;
}

export const scaleNamed = (name: ScaleName): Scale => catalyst60.scales[name];

/** Position of the entry closest to `value`. */
export function nearest(values: readonly number[], value: number): number {
	let best = 0;
	for (let i = 1; i < values.length; i++) {
		if (Math.abs((values[i] ?? 0) - value) < Math.abs((values[best] ?? 0) - value)) best = i;
	}
	return best;
}

const STORED_MAX = 255;
const key = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES: Record<string, string> = { sync: "temposync" };
const TIME_WORDS = new Set(["time", "rate", "speed"]);

/**
 * What the slot's amount knob does on this model. For most models it is the wet/dry mix; on Opto Trem,
 * Bass Octaver and Tycoctavia Fuzz it is that model's Intensity, Octave or Fuzz, and has no id of its own.
 */
export function amountNameOf(model: string): string {
	const effect = catalyst60.effects.find((e) => e.name === model);
	return effect && "amountName" in effect ? effect.amountName : "Mix";
}

/** The scale of the slot's amount knob, on the models where it moves in fixed steps (a pitch interval). */
export function amountScaleOf(model: string): ScaleName | null {
	const effect = catalyst60.effects.find((e) => e.name === model);
	return effect && "amountScale" in effect ? effect.amountScale : null;
}

/** Every value a setting can show, lowest first: what the amp's stored steps come to on screen. */
export function shownValues(setting: Setting): readonly number[] {
	if (setting.kind === "scale") return scaleNamed(setting.scale).shown;
	if (setting.kind !== "linear") return [];
	const top = setting.storedMax ?? STORED_MAX;
	const values = new Set<number>();
	for (let stored = 0; stored <= top; stored++) values.add(Number(decodeSetting(setting, stored)));
	return [...values].sort((a, b) => a - b);
}

/** True if `name` means the slot's amount knob on this model ("amount", "mix", or the model's own name for it). */
export function isAmountName(model: string, name: string): boolean {
	const wanted = key(name);
	if (settingsOf(model).some((s) => key(s.name) === wanted)) return false;
	return wanted === "amount" || wanted === "mix" || wanted === key(amountNameOf(model));
}

/** The advanced settings of an effect model, in the amp's order. Empty for an unknown model. */
export function settingsOf(model: string): readonly Setting[] {
	return catalyst60.effects.find((effect) => effect.name === model)?.settings ?? [];
}

/**
 * Find a setting by name. Case, spaces and punctuation do not matter; "time", "rate" and "speed" all
 * mean the model's time or rate control when it has no setting with exactly that name.
 */
export function findSetting(model: string, name: string): Setting {
	const settings = settingsOf(model);
	const wanted = ALIASES[key(name)] ?? key(name);
	const found =
		settings.find((s) => key(s.name) === wanted) ??
		(TIME_WORDS.has(wanted) ? settings.find((s) => s.name === "Time" || s.name === "Rate") : undefined);
	if (!found) {
		throw new RangeError(
			`${model} has no setting "${name}". It has: ${settings.map((s) => s.name).join(", ") || "none"}`,
		);
	}
	return found;
}

/** A stored value -> the value a person sees. */
export function decodeSetting(setting: Setting, stored: number): SettingValue {
	if (setting.kind === "switch") return stored !== 0;
	if (setting.kind === "percent") return roundHalfEven((stored * 100) / STORED_MAX);
	if (setting.kind === "scale") {
		const scale = scaleNamed(setting.scale);
		return scale.shown[nearest(scale.stored, stored)] ?? stored;
	}
	if (setting.kind === "linear") {
		const exact = setting.min + ((setting.max - setting.min) * stored) / (setting.storedMax ?? STORED_MAX);
		const factor = 10 ** setting.digits;
		// the tiny nudge keeps 2.675 from landing on 2.67 through binary fractions
		return (setting.floor ? Math.floor(exact * factor + 1e-9) : Math.round(exact * factor + 1e-9)) / factor;
	}
	return stored;
}

/** The value a person gives -> the stored value. A choice takes its option name or its position. */
export function encodeSetting(setting: Setting, value: SettingValue | string): number {
	if (setting.kind === "switch") return value ? 1 : 0;
	if (setting.kind === "choice") {
		const index =
			typeof value === "string"
				? setting.options.findIndex((option) => key(option) === key(value))
				: Number(value);
		if (!Number.isInteger(index) || index < 0 || index >= setting.options.length) {
			throw new RangeError(`${setting.name}: must be one of ${setting.options.join(", ")}`);
		}
		return index;
	}
	const number = Number(value);
	if (typeof value === "boolean" || Number.isNaN(number)) {
		throw new TypeError(`${setting.name}: expected a number, got ${String(value)}`);
	}
	if (setting.kind === "scale") {
		const scale = scaleNamed(setting.scale);
		const [min, max] = [scale.shown[0] ?? 0, scale.shown[scale.shown.length - 1] ?? 0];
		if (number < min || number > max) {
			throw new RangeError(
				`${setting.name}: must be ${min} to ${max}${scale.unit && ` ${scale.unit}`}, got ${number}`,
			);
		}
		return scale.stored[nearest(scale.shown, number)] ?? 0;
	}
	if (setting.kind === "linear") {
		if (number < setting.min || number > setting.max) {
			throw new RangeError(
				`${setting.name}: must be ${setting.min} to ${setting.max} ${setting.unit}, got ${number}`,
			);
		}
		const top = setting.storedMax ?? STORED_MAX;
		const exact = ((number - setting.min) * top) / (setting.max - setting.min);
		// where the display cuts off, the first stored value that shows this number is the one above
		const stored = setting.floor ? Math.ceil(exact - 1e-9) : Math.round(exact);
		return Math.max(0, Math.min(top, stored));
	}
	if (setting.kind === "percent") {
		if (number < 0 || number > 100)
			throw new RangeError(`${setting.name}: percent must be 0-100, got ${number}`);
		return roundHalfEven((number * STORED_MAX) / 100);
	}
	if (number < setting.min || number > setting.max) {
		throw new RangeError(`${setting.name}: must be ${setting.min}-${setting.max}, got ${number}`);
	}
	return roundHalfEven(number);
}
