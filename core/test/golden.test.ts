// Expected bytes and values (test/golden.json): frames, control changes, state, settings, and preset and
// set files, checked byte for byte.

import { describe, expect, it } from "vitest";
import {
	absorb,
	amountNameOf,
	amountScaleOf,
	catalyst60,
	decodeSetting,
	emptyState,
	encodeSetting,
	findSetting,
	frame,
	nearest,
	pack,
	parseIncoming,
	presetFromValues,
	presetToItems,
	readSet,
	Session,
	scaleNamed,
	settingsOf,
	shownValues,
	type Tone,
	type Transport,
	toneToControlChanges,
	unpack,
	ValueType,
	writeSet,
} from "../src/index.js";
import golden from "./golden.json" with { type: "json" };

const bytes = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
const hex = (data: Uint8Array) => Array.from(data, (byte) => byte.toString(16).padStart(2, "0")).join("");
const camel = (name: string) => name.replace(/_(\w)/g, (_, ch: string) => ch.toUpperCase());

describe("codec", () => {
	it.each(golden.pack)("packs $data", ({ data, packed }) => {
		expect(hex(pack(bytes(data)))).toBe(packed);
	});

	it.each(golden.frame)("frames $data", (c) => {
		expect(hex(frame(c.channel, c.counter, bytes(c.data)))).toBe(c.frame);
	});

	it.each(golden.frame)("unpacks the frame of $data", (c) => {
		expect(hex(unpack(bytes(c.frame)))).toBe(c.data);
	});
});

/** A transport that records what is sent and never answers. */
function silent(): Transport & { sent: string[] } {
	const sent: string[] = [];
	return { sent, send: (message) => void sent.push(hex(message)), onMessage: () => () => {} };
}

const CALLS: Record<string, (s: Session) => Promise<unknown>> = {
	version: (s) => s.version(),
	get: (s) => s.get(5),
	"set int": (s) => s.set(5, ValueType.Int, 180),
	"set bool": (s) => s.set(11, ValueType.Bool, true),
	"system get": (s) => s.systemGet(1),
	"system set": (s) => s.systemSet(12, 3),
	"set name": (s) => s.setName("6B Night Drive"),
	recall: (s) => s.recall(0),
	"current preset name": (s) => s.presetName(),
	"preset name": (s) => s.presetName(4),
	"two calls share counters": (s) => Promise.all([s.get(5), s.get(6)]),
};

describe("session", () => {
	it.each(golden.calls)("sends the expected frames for: $name", async ({ name, frames }) => {
		const transport = silent();
		const call = CALLS[name];
		if (!call) throw new Error(`no test call for "${name}"`);
		await call(new Session(transport, { timeoutMs: 1 }));
		expect(transport.sent).toEqual(frames);
	});

	it("covers every call in the expected set", () => {
		expect(Object.keys(CALLS).sort()).toEqual(golden.calls.map((c) => c.name).sort());
	});

	it("returns the value from the amp's reply, and passes reports on", async () => {
		const [replyCase, reportCase] = golden.incoming;
		if (!replyCase || !reportCase) throw new Error("golden.incoming is incomplete");
		let listener: (message: Uint8Array) => void = () => {};
		let sends = 0;
		const transport: Transport = {
			send: () => {
				// A get is two frames; the amp answers after the second, here with a report first.
				if (++sends === 2) {
					listener(bytes(reportCase.raw));
					listener(bytes(replyCase.raw));
				}
			},
			onMessage: (l) => {
				listener = l;
				return () => {};
			},
		};
		const reports: unknown[] = [];
		const session = new Session(transport, { onReport: (r) => reports.push(r) });
		expect(await session.get(5)).toBe(180);
		expect(reports).toEqual([{ id: 5, type: 2, value: 180 }]);
	});

	it("gives null when the amp does not answer", async () => {
		expect(await new Session(silent(), { timeoutMs: 1 }).get(5)).toBeNull();
	});

	it("refuses to store outside presets 1-12", async () => {
		await expect(new Session(silent(), { timeoutMs: 1 }).store(13)).rejects.toThrow(RangeError);
	});
});

describe("incoming messages", () => {
	it.each(golden.incoming)("reads: $name", (c) => {
		const parsed = parseIncoming(bytes(c.raw));
		if (c.kind === "none") {
			expect(parsed).toBeNull();
		} else if (c.kind === "reply") {
			expect(parsed).toEqual({ kind: "reply", channel: c.channel, payload: bytes(c.payload ?? "") });
		} else {
			expect(parsed).toEqual({ kind: "report", id: c.id, type: c.type, value: c.value });
		}
	});
});

describe("control changes", () => {
	it.each(golden.cc)("orders and scales $tone", ({ tone, messages }) => {
		const camelTone = Object.fromEntries(Object.entries(tone).map(([k, v]) => [camel(k), v])) as Tone;
		const got = toneToControlChanges(camelTone).map((m) => [m.controller, m.value, m.pauseMs]);
		expect(got).toEqual(messages);
	});

	it("rejects a model name the amp does not have", () => {
		expect(() => toneToControlChanges({ amp: "Kazoo 9000" })).toThrow(RangeError);
	});
});

describe("state", () => {
	it.each(golden.absorb.map((c, i) => ({ ...c, i })))("folds raw values into state, case $i", (c) => {
		const state = absorb(emptyState(), new Map(c.raw as [number, number][]));
		const camelTone = Object.fromEntries(Object.entries(c.tone).map(([k, v]) => [camel(k), v]));
		expect(state.tone).toEqual(camelTone);
		expect(state.amp).toEqual(c.amp);
		expect(state.global).toEqual(c.global);
	});
});

describe("advanced settings", () => {
	it.each(golden.settings)("$model $name: stored $raw reads as $shown and writes back as $back", (c) => {
		const setting = findSetting(c.model, c.name);
		expect(decodeSetting(setting, Number(c.raw))).toBe(c.shown);
		expect(encodeSetting(setting, c.shown)).toBe(c.back);
	});
});

describe("Catalyst Edit preset files", () => {
	it.each(golden.presets)("reads $name into the expected editor sets", (c) => {
		const read = presetToItems(c.text);
		expect(read.name).toBe(c.name);
		expect(read.items).toEqual(c.items);
		expect(read.modelsDone).toBe(c.modelsDone);
	});

	it.each(golden.presets)("writes $name byte for byte", (c) => {
		// the values a full read of the amp would give after this preset was loaded
		const values = new Map(c.items.map(([id, , value]) => [id as number, value as number]));
		expect(presetFromValues(values, c.name, c.modified)).toBe(c.text);
	});

	it("refuses to write a preset from an incomplete read", () => {
		expect(() => presetFromValues(new Map([[4, 0]]), "x")).toThrow(/was not read from the amp/);
	});

	it("refuses files that are not presets, and presets it cannot load", () => {
		expect(() => presetToItems("not json")).toThrow(/not valid JSON/);
		expect(() => presetToItems("{}")).toThrow(/not a Catalyst preset/);
		const first = golden.presets[0];
		if (!first) throw new Error("no golden presets");
		expect(() => presetToItems(first.text.replace('"PlastiChorus"', '"Kazoo"'))).toThrow(/does not know/);
		expect(() => presetToItems(first.text.replace('"HXSpring"', '"Rotary"'))).toThrow(/Modulation category/);
	});
});

describe("Catalyst Edit preset sets", () => {
	const outer = (text: string) => JSON.parse(text) as { encoded_data: string; [key: string]: unknown };

	it("reads the expected set file", async () => {
		const set = await readSet(golden.set.text);
		expect(set.name).toBe(golden.set.name);
		expect(set.presets.map((p) => p.name)).toEqual(golden.set.names);
		expect(set.presets.map((p) => p.tone)).toEqual(
			[...golden.presets, ...golden.presets].map((c) => JSON.parse(c.text).data.tone),
		);
	});

	it("writes a set file: same wrapper, same contents", async () => {
		const written = await writeSet(await readSet(golden.set.text), golden.set.modified);
		// The compressed bytes depend on the compressor; everything around them must match exactly.
		const [ours, theirs] = [outer(written), outer(golden.set.text)];
		expect({ ...ours, encoded_data: "" }).toEqual({ ...theirs, encoded_data: "" });
		expect(written.replace(ours.encoded_data, "")).toBe(golden.set.text.replace(theirs.encoded_data, ""));
		expect(await readSet(written)).toEqual(await readSet(golden.set.text));
	});

	it("refuses files that are not sets, damaged sets, and sets of the wrong size", async () => {
		await expect(readSet("not json")).rejects.toThrow(/not valid JSON/);
		await expect(readSet(golden.presets[0]?.text ?? "")).rejects.toThrow(/wrong kind of file/);
		const doc = outer(golden.set.text);
		const cut = { ...doc, encoded_data: `${doc.encoded_data.slice(0, 40)}AAAA${doc.encoded_data.slice(44)}` };
		await expect(readSet(JSON.stringify(cut))).rejects.toThrow(/damaged/);
		const set = await readSet(golden.set.text);
		await expect(writeSet({ ...set, presets: set.presets.slice(1) })).rejects.toThrow(/12 presets/);
	});

	it("refuses a set file that is too large, or that unpacks to too much", async () => {
		const doc = outer(golden.set.text);
		const FILE_MAX = 1_000_000;
		await expect(readSet(JSON.stringify({ ...doc, padding: "x".repeat(FILE_MAX) }))).rejects.toThrow(
			/too large/,
		);
		// a set that packs to about 70 kB and unpacks to 50 MB
		const set = await readSet(golden.set.text);
		const big = {
			...set,
			presets: set.presets.map((p, i) => (i ? p : { ...p, tone: { pad: "0".repeat(50_000_000) } as never })),
		};
		const bomb = await writeSet(big);
		expect(bomb.length).toBeLessThan(FILE_MAX);
		await expect(readSet(bomb)).rejects.toThrow(/contents are too large/);
	});
});

describe("settings that move in fixed steps", () => {
	const scaled = catalyst60.effects.flatMap((effect) =>
		effect.settings.flatMap((setting) => (setting.kind === "scale" ? [{ model: effect.name, setting }] : [])),
	);

	it("covers the settings that move in steps", () => {
		expect(scaled.map((s) => `${s.model} ${s.setting.name}: ${s.setting.scale}`).sort()).toMatchSnapshot();
	});

	it.each(scaled)("$model $setting.name keeps every step: stored, shown, stored again", ({ setting }) => {
		const scale = scaleNamed(setting.scale);
		expect(scale.shown).toHaveLength(scale.stored.length);
		for (const [i, stored] of scale.stored.entries()) {
			const shown = decodeSetting(setting, stored);
			expect(shown).toBe(scale.shown[i]);
			expect(encodeSetting(setting, shown)).toBe(stored);
		}
	});

	it("reads the steps in a person's units", () => {
		const rate = findSetting("Vintage Digital", "Rate");
		expect(decodeSetting(rate, 0)).toBe(0.1);
		expect(decodeSetting(rate, 255)).toBe(8);
		expect(encodeSetting(rate, 2)).toBe(scaleNamed("rate8").stored[19]);
		const interval = scaleNamed("interval"); // the big knob of the pitch effects
		expect(interval.shown[interval.stored.indexOf(128)]).toBe(0);
		expect(interval.stored[0]).toBe(0);
		expect(interval.shown[interval.stored.indexOf(202)]).toBe(7);
		expect(decodeSetting(findSetting("Rotary", "Blend"), 0)).toBe(-100);
		expect(decodeSetting(findSetting("Plateaux", "Pitch1"), 24)).toBe(0);
	});

	it("takes the closest step, and refuses values outside the range", () => {
		const hiCut = findSetting("Hall", "HiCut");
		expect(encodeSetting(hiCut, 502)).toBe(500);
		expect(encodeSetting(hiCut, 20100)).toBe(20100); // off
		expect(decodeSetting(hiCut, 507)).toBe(505); // a stored value between two steps reads as the closer one
		expect(() => encodeSetting(hiCut, 499)).toThrow(/500 to 20100 Hz/);
		expect(() => encodeSetting(findSetting("Plateaux", "Pitch1"), 25)).toThrow(/-24 to 24 st/);
		expect(nearest([10, 20, 30], 24)).toBe(1);
		expect(settingsOf("Hall").find((s) => s.name === "LowCut")?.kind).toBe("scale");
	});
});

describe("settings in the units a player reads", () => {
	// [model, setting, stored value, the value a player reads]
	const seen: [string, string, number, number][] = [
		["Simple Delay", "Level", 0, -60],
		["Dual Delay", "Level", 44, -49],
		["Bass Octaver", "Level", 133, -26],
		["Adriatic Delay", "Level", 233, 0],
		["Synth String", "Level", 255, 6],
		["Vintage Digital", "Headroom", 78, -5],
		["Transistor Tape", "Headroom", 155, 3],
		["Adriatic Delay", "Headroom", 233, 10],
		["Chamber", "Predelay", 33, 25],
		["Ganymede", "Predelay", 67, 52],
		["Hall", "Predelay", 144, 112],
		["Plate", "Predelay", 222, 174],
		["Pitch Harmony", "Cents1", 9, -41],
		["Pitch Shift", "Cents1", 69, 19],
		["Pitch Shift", "Time1Delay", 78, 30],
		["Pitch Harmony", "Time1Delay", 233, 91],
		["Pitch Harmony", "Time1Delay", 1, 0],
		["Ducking Delay", "DynamicAttack", 0, 0.01],
		["Ducking Delay", "DynamicAttack", 1, 0.02],
		["Ducking Delay", "DynamicAttack", 122, 0.96],
		["Ducking Delay", "DynamicAttack", 133, 1.05],
		["Ducking Delay", "DynamicAttack", 255, 2],
		["Ducking Delay", "DynamicRelease", 1, 0.03],
		["Ducking Delay", "DynamicRelease", 64, 1.26],
		["Ducking Delay", "DynamicRelease", 122, 2.4],
		["Ducking Delay", "DynamicRelease", 133, 2.61],
		["Ducking Delay", "DynamicRelease", 254, 4.98],
		["Rotary", "Rate", 55, 2.16],
		["Rotary", "Rate", 128, 5.02],
		["Rotary", "Rate", 200, 7.84],
		["Synth String", "Rate", 100, 5.88],
		["Synth String", "Rate", 255, 15],
		["Rotary", "Blend", 55, -57],
		["Rotary", "Blend", 128, 0],
		["Rotary", "Blend", 203, 57],
		["Growler", "Rate", 211, 12.4],
		["Vintage Digital", "Rate", 77, 2.5],
		["Adriatic Delay", "Rate", 232, 7.3],
		["Plateaux", "Pitch1", 21, -3],
		["Tycoctavia Fuzz", "Level", 100, 39], // this one model shows its level in percent
	];
	it.each(seen)("%s %s: stored %i reads as %d", (model, name, stored, shown) => {
		expect(decodeSetting(findSetting(model, name), stored)).toBe(shown);
	});

	it("writes a shown value back as a stored value that shows the same", () => {
		for (const effect of catalyst60.effects) {
			for (const setting of effect.settings) {
				if (setting.kind !== "linear") continue;
				for (const shown of shownValues(setting)) {
					expect(decodeSetting(setting, encodeSetting(setting, shown))).toBe(shown);
				}
			}
		}
	});

	it("knows the models whose big knob is not a mix", () => {
		// On these the slot's amount knob is the interval or the attack; the mix is a setting of its own.
		expect(amountNameOf("Pitch Shift")).toBe("Interval1");
		expect(amountScaleOf("Pitch Shift")).toBe("interval");
		expect(amountNameOf("Synth String")).toBe("Attack");
		expect(amountScaleOf("Synth String")).toBeNull();
		expect(findSetting("Pitch Harmony", "Mix")).toMatchObject({ id: 132, file: "graphSlot_WetDryState" });
		expect(findSetting("Synth String", "Mix")).toMatchObject({ id: 183, kind: "percent" });
		expect(settingsOf("Pitch Shift").some((s) => s.name === "Interval1")).toBe(false);
	});
});
