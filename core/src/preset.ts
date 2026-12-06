// Catalyst Edit preset files (.catl6p): a sound as a JSON document, with every value as the amp stores it.
// The field names in this file are the ones Catalyst Edit reads and writes; they are used here only so
// that the two programs can exchange files.

import { catalyst60 } from "./data/catalyst60.js";

/** One "set parameter" for the editor protocol: id, value type, stored value. */
export type Item = [id: number, type: number, value: number];

export interface PresetItems {
	name: string;
	/** In the order to send them. */
	items: Item[];
	/** How many of the leading items load models. The amp needs a moment after those. */
	modelsDone: number;
}

export class PresetError extends Error {
	override name = "PresetError";
}

const APPLICATION = "Cata (unofficial)";
const AUTHOR = "cata";
const NAME_MAX = 32;
const INT = 2;
const BOOL = 3;
const MODELS_PER_CATEGORY = 6;

const ON = "graphSlot_EnabledState";
const POST = "graphSlot_PostState";
const MIX = "graphSlot_WetDryState";
const GROUP = {
	amp: "CatalystGroupAmp",
	out: "CatalystGroupDirectOut",
	fx1: "CatalystGroupEffect",
	gate: "CatalystGroupGate",
	fx2: "CatalystGroupReverb",
	global: "global",
} as const;

const P = catalyst60.params;
// file field -> main control, in the order they are sent
const AMP_FIELDS = [
	["Gain", P.gain],
	["Bass", P.bass],
	["Mid", P.mid],
	["Treble", P.treble],
	["Presence", P.presence],
	["ChannelVolume", P.channelVolume],
	["BoostEnable", P.boostOn],
	["Boost", P.boostLevel],
] as const;
const EXPRESSION = { first: 33, count: 8, fields: ["Enable", "Min", "Max", "AssignmentIndex"] } as const;
const CATEGORIES = [...new Set(catalyst60.effects.map((effect) => effect.category))];

export type Json = string | number | boolean | Json[] | { [key: string]: Json };
/** The sound part of a preset: the same structure in a preset file and in a set of presets. */
export type ToneGroups = Record<string, Group | undefined>;
type Group = Record<string, Json>;
type Effect = (typeof catalyst60.effects)[number];

/** The ids of the eight expression-pedal assignments. They are part of a preset but not of the panel's state. */
export function expressionIds(): number[] {
	return Array.from({ length: EXPRESSION.count * EXPRESSION.fields.length }, (_, i) => EXPRESSION.first + i);
}

const amountField = (effect: Effect) => ("amountName" in effect ? effect.amountName : MIX);
const fileName = (setting: Effect["settings"][number]) => ("file" in setting ? setting.file : setting.name);

/** The same layout Catalyst Edit writes: one-space indent, " : " separators, sorted keys, ASCII only. */
export function dumps(value: Json, depth = 0): string {
	if (typeof value === "string") {
		return JSON.stringify(value).replace(
			/[\u007f-￿]/g,
			(ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`,
		);
	}
	if (typeof value !== "object") return String(value);
	const pad = " ".repeat(depth + 1);
	if (Array.isArray(value)) {
		if (!value.length) return "[]";
		return `[\n${value.map((item) => pad + dumps(item, depth + 1)).join(",\n")}\n${" ".repeat(depth)}]`;
	}
	const keys = Object.keys(value).sort();
	if (!keys.length) return "{}";
	const lines = keys.map((key) => `${pad}${dumps(key)} : ${dumps(value[key] as Json, depth + 1)}`);
	return `{\n${lines.join(",\n")}\n${" ".repeat(depth)}}`;
}

/**
 * Write a preset file from the amp's stored values (by parameter id). `values` must hold every setting
 * of the sound, as a full read of the amp gives. `modified` is the file's date, in seconds. `device` is
 * the model the file is for (0x250001 = Catalyst 60, the default).
 */
export function presetFromValues(
	values: ReadonlyMap<number, number>,
	name: string,
	modified = Math.floor(Date.now() / 1000),
	device: number = catalyst60.file.device,
): string {
	return `${dumps({
		data: {
			device,
			device_version: catalyst60.file.deviceVersion,
			meta: {
				application: APPLICATION,
				appversion: 2,
				author: AUTHOR,
				modifieddate: modified,
				name: name.slice(0, NAME_MAX),
				tnid: 0,
			},
			tone: toneFromValues(values) as { [key: string]: Json },
		},
		meta: { original: 0, pbn: 0, premium: 0 },
		schema: "L6Preset",
		version: 5,
	})}\n`;
}

/** The sound part of a preset, from the amp's stored values (by parameter id). */
export function toneFromValues(values: ReadonlyMap<number, number>): Record<string, Group> {
	const need = (id: number, what: string): number => {
		const value = values.get(id);
		if (value === undefined)
			throw new PresetError(`Cannot write the preset: ${what} was not read from the amp.`);
		return value;
	};
	const flag = (id: number, what: string) => need(id, what) !== 0;

	const amp = catalyst60.amps[need(P.amp.editor.id, "the amp model")];
	if (!amp) throw new PresetError("Cannot write the preset: the amp model is not one this version knows.");
	const ampGroup: Group = { "@asset": amp.name, [ON]: true };
	for (const [field, param] of AMP_FIELDS) {
		ampGroup[field] = param.kind === "switch" ? flag(param.editor.id, field) : need(param.editor.id, field);
	}
	for (const [field, meta] of Object.entries(catalyst60.ampDeep)) {
		ampGroup[field] = field === "HumEnable" ? flag(meta.id, field) : need(meta.id, field);
	}

	const effectGroup = (slot: "fx1" | "fx2"): Group => {
		const [model, on, post, amount] =
			slot === "fx1"
				? [P.fx1Model, P.fx1On, P.fx1Post, P.fx1Amount]
				: [P.fx2Model, P.fx2On, P.fx2Post, P.fx2Amount];
		const effect = catalyst60.effects[need(model.editor.id, `the ${slot} model`)];
		if (!effect)
			throw new PresetError(`Cannot write the preset: the ${slot} model is not one this version knows.`);
		const group: Group = {
			"@asset": effect.asset,
			[ON]: flag(on.editor.id, `${slot} on`),
			[POST]: flag(post.editor.id, `${slot} position`),
			[amountField(effect)]: need(amount.editor.id, `${slot} amount`),
		};
		for (const setting of effect.settings) {
			const what = `${effect.name} ${setting.name}`;
			group[fileName(setting)] = setting.kind === "switch" ? flag(setting.id, what) : need(setting.id, what);
		}
		return group;
	};

	const global: Group = {
		Tempo: need(catalyst60.global.TempoMs.id, "the tempo"),
		cabMicEnable: flag(catalyst60.global.CabMicEnable.id, "cab and mic"),
		volumePedalPost: flag(catalyst60.global.VolumePedalPost.id, "volume pedal position"),
	};
	expressionIds().forEach((id, i) => {
		const field = EXPRESSION.fields[i % EXPRESSION.fields.length] ?? "Enable";
		const key = `expressionPedalAssignment${Math.floor(i / EXPRESSION.fields.length) + 1}_${field}`;
		global[key] = field === "Enable" ? flag(id, key) : need(id, key);
	});

	return {
		[GROUP.amp]: ampGroup,
		[GROUP.out]: {
			"@asset": "DirectOut",
			CabinetIndex: need(P.cabinet.editor.id, "the cabinet"),
			MicIndex: need(P.mic.editor.id, "the mic"),
		},
		[GROUP.fx1]: effectGroup("fx1"),
		[GROUP.gate]: {
			"@asset": "NoiseGate",
			Decay: need(P.gateDecay.editor.id, "gate decay"),
			Threshold: need(P.gateThreshold.editor.id, "gate threshold"),
			[ON]: flag(P.gateOn.editor.id, "gate on"),
		},
		[GROUP.fx2]: effectGroup("fx2"),
		[GROUP.global]: global,
	};
}

/** Read a preset file into the editor-protocol sets that put its sound on the amp, models first. */
export function presetToItems(text: string): PresetItems {
	let doc: { data?: { meta?: { name?: unknown }; tone?: ToneGroups } };
	try {
		doc = JSON.parse(text);
	} catch {
		throw new PresetError("This file is not a Catalyst preset: it is not valid JSON.");
	}
	const name = doc?.data?.meta?.name;
	return { name: typeof name === "string" ? name.slice(0, NAME_MAX) : "", ...toneToItems(doc?.data?.tone) };
}

/** The editor-protocol sets that put a sound on the amp, models first. */
export function toneToItems(tone: ToneGroups | undefined): Omit<PresetItems, "name"> {
	const [amp, fx1, fx2] = [tone?.[GROUP.amp], tone?.[GROUP.fx1], tone?.[GROUP.fx2]];
	if (!tone || !amp || !fx1 || !fx2) throw new PresetError("This file is not a Catalyst preset.");
	const [gate, out, global] = [tone[GROUP.gate] ?? {}, tone[GROUP.out] ?? {}, tone[GROUP.global] ?? {}];

	const ampIndex = catalyst60.amps.findIndex((a) => a.name === amp["@asset"]);
	const effectOf = (group: Group) => catalyst60.effects.find((e) => e.asset === group["@asset"]);
	const [one, two] = [effectOf(fx1), effectOf(fx2)];
	if (ampIndex < 0 || !one || !two)
		throw new PresetError("The preset uses a model this version does not know.");
	if (one.category === two.category) {
		throw new PresetError(
			`The preset has both effects in the ${one.category} category; the amp cannot hold that.`,
		);
	}

	// Models first. Effect 1 is moved out of the way so that neither load is refused.
	const items: Item[] = [[P.amp.editor.id, INT, ampIndex]];
	for (const category of CATEGORIES.filter((c) => c !== one.category && c !== two.category).slice(0, 2)) {
		items.push([P.fx1Model.editor.id, INT, CATEGORIES.indexOf(category) * MODELS_PER_CATEGORY]);
	}
	items.push([P.fx2Model.editor.id, INT, two.index], [P.fx1Model.editor.id, INT, one.index]);
	const modelsDone = items.length;

	const put = (meta: { id: number; type: number }, value: Json | undefined) => {
		if (typeof value === "number" || typeof value === "boolean")
			items.push([meta.id, meta.type, Number(value)]);
	};
	for (const [field, param] of AMP_FIELDS) put(param.editor, amp[field]);
	for (const [field, meta] of Object.entries(catalyst60.ampDeep)) put(meta, amp[field]);
	put(P.gateOn.editor, gate[ON]);
	put(P.gateThreshold.editor, gate.Threshold);
	put(P.gateDecay.editor, gate.Decay);
	for (const [group, effect, on, post, amount] of [
		[fx1, one, P.fx1On, P.fx1Post, P.fx1Amount],
		[fx2, two, P.fx2On, P.fx2Post, P.fx2Amount],
	] as const) {
		put(on.editor, group[ON]);
		put(post.editor, group[POST]);
		put(amount.editor, group[amountField(effect)]);
		for (const setting of effect.settings) put({ id: setting.id, type: INT }, group[fileName(setting)]);
	}
	put(P.cabinet.editor, out.CabinetIndex);
	put(P.mic.editor, out.MicIndex);
	put(catalyst60.global.TempoMs, global.Tempo);
	put(catalyst60.global.CabMicEnable, global.cabMicEnable);
	put(catalyst60.global.VolumePedalPost, global.volumePedalPost);
	expressionIds().forEach((id, i) => {
		const field = EXPRESSION.fields[i % EXPRESSION.fields.length] ?? "Enable";
		const key = `expressionPedalAssignment${Math.floor(i / EXPRESSION.fields.length) + 1}_${field}`;
		put({ id, type: field === "Enable" ? BOOL : INT }, global[key]);
	});

	return { items, modelsDone };
}
