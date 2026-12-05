// The documented MIDI interface: a tone as control change messages, in the order the amp needs.

import { catalyst60 } from "./data/catalyst60.js";
import { roundHalfEven } from "./util.js";

type Params = typeof catalyst60.params;
export type ParamName = keyof Params;

interface KindValue {
	knob: number;
	switch: boolean;
	choice: string;
}

/**
 * Settings to send. Leave a field out to leave that control untouched.
 * Knobs are 0-100, switches are booleans, choices are model names ("Clean", "Hall", "57 Dynamic").
 */
export type Tone = { -readonly [K in ParamName]?: KindValue[Params[K]["kind"]] };

export interface ControlChange {
	controller: number;
	value: number;
	/** How long to wait after sending. The amp needs a moment after it loads a model. */
	pauseMs: number;
}

const SLOW_MS = 60;
const FAST_MS = 8;
const MODELS_PER_CATEGORY = 6;

const effectNames = catalyst60.effects.map((effect) => effect.name);
const CHOICES: Partial<Record<ParamName, readonly string[]>> = {
	amp: catalyst60.amps.map((amp) => amp.name),
	fx1Model: effectNames,
	fx2Model: effectNames,
	cabinet: catalyst60.cabinets,
	mic: catalyst60.mics,
};
const CATEGORIES = [...new Set(catalyst60.effects.map((effect) => effect.category))];
const PARAM_NAMES = Object.keys(catalyst60.params) as ParamName[]; // declared in send order

/** Position of a model name in its list. Case and surrounding spaces do not matter. */
export function choiceIndex(name: ParamName, value: string): number {
	const choices = CHOICES[name];
	if (!choices) throw new TypeError(`${name} is not a choice`);
	const wanted = value.trim().toLowerCase();
	const index = choices.findIndex((choice) => choice.toLowerCase() === wanted);
	if (index < 0) throw new RangeError(`Unknown ${name} "${value}". One of: ${choices.join(", ")}`);
	return index;
}

export function categoryOf(effect: string): string {
	const found = catalyst60.effects[choiceIndex("fx1Model", effect)];
	if (!found) throw new RangeError(`Unknown effect "${effect}"`);
	return found.category;
}

/** The 0-127 value for one setting. */
export function ccValue(name: ParamName, value: number | boolean | string): number {
	const kind = catalyst60.params[name].kind;
	if (kind === "knob") return Math.max(0, Math.min(127, roundHalfEven((Number(value) * 127) / 100)));
	if (kind === "switch") return value ? 127 : 0;
	return choiceIndex(name, String(value));
}

/** The control changes for a tone, in send order. */
export function toneToControlChanges(tone: Tone): ControlChange[] {
	const messages: ControlChange[] = [];
	let order = PARAM_NAMES;
	if (tone.fx1Model !== undefined && tone.fx2Model !== undefined) {
		// The amp refuses a model from the category the other slot holds. Move Effect 1 out of the way
		// first (two candidates, since one may clash with what Effect 2 holds now), then load Effect 2,
		// then Effect 1.
		const taken = new Set([categoryOf(tone.fx1Model), categoryOf(tone.fx2Model)]);
		for (const category of CATEGORIES.filter((c) => !taken.has(c)).slice(0, 2)) {
			messages.push({
				controller: catalyst60.params.fx1Model.cc,
				value: CATEGORIES.indexOf(category) * MODELS_PER_CATEGORY,
				pauseMs: SLOW_MS,
			});
		}
		order = order.filter((name) => name !== "fx2Model");
		order.splice(order.indexOf("fx1Model"), 0, "fx2Model");
	}
	for (const name of order) {
		const value = tone[name];
		if (value === undefined) continue;
		const param = catalyst60.params[name];
		messages.push({
			controller: param.cc,
			value: ccValue(name, value),
			pauseMs: "slow" in param ? SLOW_MS : FAST_MS,
		});
	}
	return messages;
}

/** The three bytes of one control change on a MIDI channel (1-16; the amp's default is 1). */
export function controlChangeBytes(message: ControlChange, midiChannel = 1): Uint8Array {
	return Uint8Array.of(0xb0 | ((midiChannel - 1) & 0x0f), message.controller & 0x7f, message.value & 0x7f);
}

/** The two bytes of a program change: 0 = Manual, 1-12 = presets 1A ... 6B. */
export function programChangeBytes(program: number, midiChannel = 1): Uint8Array {
	return Uint8Array.of(0xc0 | ((midiChannel - 1) & 0x0f), program & 0x7f);
}

/** A tone with every value in its standard form: model names as the amp spells them, knobs as whole numbers. */
export function canonicalTone(tone: Tone): Tone {
	const out: Record<string, number | boolean | string> = {};
	for (const name of PARAM_NAMES) {
		const value = tone[name];
		if (value === undefined) continue;
		const kind = catalyst60.params[name].kind;
		if (kind === "choice") out[name] = CHOICES[name]?.[choiceIndex(name, String(value))] ?? String(value);
		else if (kind === "switch") out[name] = Boolean(value);
		else out[name] = roundHalfEven(Number(value));
	}
	return out as Tone;
}
