// Presets as things a person manages: each has what is saved and, while it is being changed, a draft.
// Pure data and functions; nothing here talks to the amp. A shell decides when to read and write.

import { dumps, type Json, type ToneGroups } from "./preset.js";

/** A preset's contents: its name and its settings, in the form a preset file holds them. */
export interface Sound {
	name: string;
	tone: ToneGroups;
}

/**
 * One preset, in a slot of the amp or in a library.
 * `saved` is what is stored (on the amp, or in the library); null for a slot that has not been read yet.
 * `draft` is a changed version that is not stored yet; null when there is none.
 */
export interface Entry {
	saved: Sound | null;
	draft: Sound | null;
}

export const EMPTY_ENTRY: Entry = { saved: null, draft: null };

/** What a person sees for this preset: the draft if there is one, else what is saved. */
export const shownSound = (entry: Entry): Sound | null => entry.draft ?? entry.saved;

/** True while the preset differs from what is saved. */
export const isEdited = (entry: Entry): boolean => entry.draft !== null;

export function sameSound(a: Sound, b: Sound): boolean {
	return a.name === b.name && dumps(a.tone as Json) === dumps(b.tone as Json);
}

/** The entry with `sound` as its contents: a draft if that differs from what is saved, none if it is the same. */
export function withContents(entry: Entry, sound: Sound): Entry {
	if (entry.saved && sameSound(entry.saved, sound)) return { saved: entry.saved, draft: null };
	return { saved: entry.saved, draft: sound };
}

/** The entry after its draft was stored. */
export function afterSave(entry: Entry): Entry {
	return { saved: entry.draft ?? entry.saved, draft: null };
}

/** The entry without its draft. */
export function afterDiscard(entry: Entry): Entry {
	return { saved: entry.saved, draft: null };
}

export function renamed(entry: Entry, name: string): Entry {
	const sound = need(entry, "rename");
	return withContents(entry, { ...sound, name });
}

function need(entry: Entry, what: string): Sound {
	const sound = shownSound(entry);
	if (!sound) throw new Error(`Cannot ${what} a preset that has not been read yet.`);
	return sound;
}

/** Which slots must be read before `moved(slots, from, to)` can work. */
export function slotsBetween(from: number, to: number): number[] {
	const [low, high] = from < to ? [from, to] : [to, from];
	return Array.from({ length: high - low + 1 }, (_, i) => low + i);
}

/**
 * The slots after the preset in `from` was moved to `to`; the ones between shift by one. Every slot
 * keeps what it has saved and gets a draft where its contents changed.
 */
export function moved(slots: readonly Entry[], from: number, to: number): Entry[] {
	const contents = slots.map((entry, i) =>
		slotsBetween(from, to).includes(i) ? need(entry, "move") : shownSound(entry),
	);
	const [taken] = contents.splice(from, 1);
	contents.splice(to, 0, taken ?? null);
	return slots.map((entry, i) => {
		const sound = contents[i];
		return sound ? withContents(entry, sound) : entry;
	});
}

/** The slots after `a` and `b` exchanged their contents. */
export function swapped(slots: readonly Entry[], a: number, b: number): Entry[] {
	const [first, second] = [need(slots[a] ?? EMPTY_ENTRY, "swap"), need(slots[b] ?? EMPTY_ENTRY, "swap")];
	return slots.map((entry, i) =>
		i === a ? withContents(entry, second) : i === b ? withContents(entry, first) : entry,
	);
}

/** The slots after `to` got the contents of `sound` (a copy from another slot, or from a library). */
export function placed(slots: readonly Entry[], to: number, sound: Sound): Entry[] {
	return slots.map((entry, i) => (i === to ? withContents(entry, sound) : entry));
}
