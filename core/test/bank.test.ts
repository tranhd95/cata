// The preset model: what is saved, what is a draft, and how moving things around makes drafts.

import { describe, expect, it } from "vitest";
import {
	afterDiscard,
	afterSave,
	type Entry,
	isEdited,
	moved,
	placed,
	renamed,
	type Sound,
	shownSound,
	slotsBetween,
	swapped,
	withContents,
} from "../src/index.js";

const sound = (name: string, gain = 1): Sound => ({ name, tone: { CatalystGroupAmp: { Gain: gain } } });
const savedAs = (name: string): Entry => ({ saved: sound(name), draft: null });
const names = (slots: readonly Entry[]) => slots.map((entry) => shownSound(entry)?.name ?? "?");
const edited = (slots: readonly Entry[]) => slots.map(isEdited);
const bank = () => ["A", "B", "C", "D"].map(savedAs);

describe("a preset and its draft", () => {
	it("gets a draft when its contents change, and loses it when they change back", () => {
		const changed = withContents(savedAs("A"), sound("A", 2));
		expect(isEdited(changed)).toBe(true);
		expect(shownSound(changed)?.tone).toEqual({ CatalystGroupAmp: { Gain: 2 } });
		expect(isEdited(withContents(changed, sound("A", 1)))).toBe(false);
	});

	it("does not mind the order of the settings when it compares", () => {
		const one: Sound = { name: "A", tone: { G: { x: 1, y: 2 } } };
		const two: Sound = { name: "A", tone: { G: { y: 2, x: 1 } } };
		expect(isEdited(withContents({ saved: one, draft: null }, two))).toBe(false);
	});

	it("saves and discards", () => {
		const changed = renamed(savedAs("A"), "A2");
		expect(isEdited(changed)).toBe(true);
		expect(afterSave(changed)).toEqual({ saved: sound("A2"), draft: null });
		expect(afterDiscard(changed)).toEqual(savedAs("A"));
	});

	it("takes any contents as a draft when it has not been read yet", () => {
		const unread: Entry = { saved: null, draft: null };
		expect(isEdited(withContents(unread, sound("X")))).toBe(true);
		expect(() => renamed(unread, "X")).toThrow(/not been read/);
	});
});

describe("moving presets around", () => {
	it("moves one down and shifts the ones between", () => {
		const after = moved(bank(), 0, 2);
		expect(names(after)).toEqual(["B", "C", "A", "D"]);
		expect(edited(after)).toEqual([true, true, true, false]);
		expect(after.map((entry) => entry.saved?.name)).toEqual(["A", "B", "C", "D"]); // nothing is saved yet
	});

	it("moves one up, and back again without leaving drafts", () => {
		const up = moved(bank(), 3, 1);
		expect(names(up)).toEqual(["A", "D", "B", "C"]);
		expect(edited(moved(up, 1, 3))).toEqual([false, false, false, false]);
	});

	it("says which slots a move touches, and refuses if one of them was never read", () => {
		expect(slotsBetween(3, 1)).toEqual([1, 2, 3]);
		const slots = bank();
		slots[1] = { saved: null, draft: null };
		expect(() => moved(slots, 0, 2)).toThrow(/not been read/);
		expect(names(moved(slots, 2, 3))).toEqual(["A", "?", "D", "C"]); // the unread one is not touched
	});

	it("swaps two, and places a copy", () => {
		const after = swapped(bank(), 0, 3);
		expect(names(after)).toEqual(["D", "B", "C", "A"]);
		expect(edited(after)).toEqual([true, false, false, true]);
		const copy = placed(bank(), 2, sound("A"));
		expect(names(copy)).toEqual(["A", "B", "A", "D"]);
		expect(edited(copy)).toEqual([false, false, true, false]);
	});
});
