// The preset manager: the amp's twelve slots and a library in the browser, each preset with what is
// saved and, while it is being changed, a draft. Changes show at once; the amp is written only on "Save".
//
// What the amp allows decides how this works:
//   - the names of all twelve presets can be read at any time;
//   - the settings of a preset can only be read while it is the current sound, so a slot is "read"
//     the first time it is clicked (or when its contents are needed for a move or a copy);
//   - writing a slot means: put the sound on the amp, name it, save. That is heard.

import {
	afterDiscard,
	afterSave,
	EMPTY_ENTRY,
	type Entry,
	isEdited,
	moved,
	PRESET_SLOTS,
	placed,
	readSet,
	renamed,
	type Sound,
	sameSound,
	shownSound,
	slotsBetween,
	swapped,
	toneToItems,
	withContents,
} from "cata-core";
import { device, type Snapshot } from "../device.ts";
import { keepStorage, load as loadStored, store } from "./storage.ts";
import { clearUndo, forgetRecent, getUi, message, toast, update } from "./store.ts";

/** A preset in one of the two lists. */
export type Ref = { kind: "slot"; index: number } | { kind: "library"; id: string };

export interface LibraryItem {
	id: string;
	entry: Entry;
}

interface Stored {
	bank: Entry[];
	library: LibraryItem[];
}

const DOCUMENT = "presets";
const LIBRARY_FORMAT = "cata-library";
export const sameRef = (a: Ref | null, b: Ref | null): boolean =>
	a !== null &&
	b !== null &&
	((a.kind === "slot" && b.kind === "slot" && a.index === b.index) ||
		(a.kind === "library" && b.kind === "library" && a.id === b.id));

const slotName = (index: number) => PRESET_SLOTS[index] ?? "?";
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// ---- reading and changing the two lists ---------------------------------------------

export function entryOf(ref: Ref): Entry {
	const { bank, library } = getUi();
	if (ref.kind === "slot") return bank[ref.index] ?? EMPTY_ENTRY;
	return library.find((item) => item.id === ref.id)?.entry ?? EMPTY_ENTRY;
}

function setEntry(ref: Ref, entry: Entry): void {
	const { bank, library } = getUi();
	if (ref.kind === "slot") update({ bank: bank.map((old, i) => (i === ref.index ? entry : old)) });
	else update({ library: library.map((item) => (item.id === ref.id ? { ...item, entry } : item)) });
}

/** How many presets have a draft. */
export function editedCount(): number {
	const { bank, library } = getUi();
	return bank.filter(isEdited).length + library.filter((item) => isEdited(item.entry)).length;
}

let saveTimer: number | undefined;
function remember(): void {
	clearTimeout(saveTimer);
	saveTimer = window.setTimeout(() => {
		const { bank, library } = getUi();
		void store(DOCUMENT, { bank, library } satisfies Stored);
	}, 300);
}

// ---- following the amp ----------------------------------------------------------------

let working = false;
let connected = false;
/** The loaded preset as last seen, to notice one picked with the amp's own buttons. */
let lastIndex: number | null = null;

/**
 * After every report from the amp. A report can be a knob turned, or part of another preset being
 * loaded (with the amp's own buttons, say). They look the same, so nothing is compared until the reports
 * have stopped for a moment and the amp has said which preset is loaded now.
 */
let settleTimer: number | undefined;
const SETTLE_MS = 400;

function follow(snap: Snapshot): void {
	if (snap.midi.state !== "connected") {
		connected = false;
		clearTimeout(settleTimer);
		return;
	}
	if (working) return;
	if (!connected) {
		// A new connection: the amp says which preset is loaded.
		connected = true;
		lastIndex = snap.presetIndex;
		update({ current: snap.presetIndex ? { kind: "slot", index: snap.presetIndex - 1 } : null });
		compare(snap, true);
		return;
	}
	clearTimeout(settleTimer);
	settleTimer = window.setTimeout(() => void afterQuiet(), SETTLE_MS);
}

async function afterQuiet(): Promise<void> {
	if (working || !device.connected) return;
	try {
		await device.checkPreset();
	} catch {
		return;
	}
	if (working) return;
	compare(device.snapshot());
}

/**
 * Note what the current preset holds now, and which preset that is. `fresh`: the amp itself loaded the
 * current preset (it was on when we connected, or it was picked on the amp), not the preset manager.
 */
function compare(snap: Snapshot, fresh = false): void {
	let { bank, current } = getUi();
	if (snap.presetIndex !== null && lastIndex !== null && snap.presetIndex !== lastIndex) {
		// Another preset was loaded, not by the preset manager: on the amp, or from Manual.
		current = snap.presetIndex ? { kind: "slot", index: snap.presetIndex - 1 } : null;
		fresh = true;
	}
	lastIndex = snap.presetIndex;
	// A slot whose name on the amp is not the one remembered was changed somewhere else.
	bank = bank.map((entry, i) =>
		entry.saved && entry.saved.name !== (snap.presetNames[i] ?? "") ? { ...entry, saved: null } : entry,
	);
	update({ bank, current });
	if (!current) return;
	let now: Sound;
	try {
		now = device.currentSound();
	} catch {
		return; // the amp is still loading a model; the next report will have everything
	}
	const entry = entryOf(current);
	const known = (sound: Sound | null) => sound !== null && sameSound(settingsOnly(sound), settingsOnly(now));
	if (current.kind === "slot" && !entry.saved && !entry.draft) {
		// First sight of this slot. What is on the amp is taken as what is saved in it.
		setEntry(current, { saved: now, draft: null });
	} else if (current.kind === "slot" && fresh && !known(entry.saved) && !known(entry.draft)) {
		// The amp loaded this slot itself and plays neither the remembered saved version nor the draft:
		// the slot was stored again elsewhere (Catalyst Edit, or the amp's own save) under the same name.
		// What the amp loaded is what is saved now; the remembered version is out of date.
		setEntry(current, { saved: { ...now, name: entry.saved?.name ?? now.name }, draft: null });
	} else {
		// The name is changed here, not on the amp, so only the settings are compared.
		const name = shownSound(entry)?.name ?? now.name;
		setEntry(current, withContents(entry, { name, tone: now.tone }));
	}
	remember();
}

/** Do something that talks to the amp. Reports are not followed meanwhile; a failure is shown. */
async function work(label: string, task: () => Promise<void>): Promise<void> {
	if (working) return;
	working = true;
	update({ working: label });
	try {
		await task();
	} catch (error) {
		toast(message(error), "bad");
	} finally {
		working = false;
		// What the manager loaded is not a preset picked elsewhere.
		lastIndex = device.snapshot().presetIndex;
		clearTimeout(settleTimer);
		update({ working: null, snap: device.snapshot() });
		if (device.connected) compare(device.snapshot());
		remember();
	}
}

/** Make a preset the current sound on the amp: the saved one, with its draft on top if it has one. */
async function load(ref: Ref): Promise<void> {
	if (ref.kind === "slot") {
		await device.recall(ref.index + 1);
		const onAmp = await device.readSound();
		const old = entryOf(ref);
		const draft = old.draft && !sameSound(old.draft, onAmp) ? old.draft : null;
		setEntry(ref, { saved: onAmp, draft });
		// A draft that only has another name needs nothing sent: the amp already plays the right sound.
		const sameSettings = draft !== null && sameSound({ ...draft, name: "" }, { ...onAmp, name: "" });
		if (draft && !sameSettings) await device.loadSound(draft);
	} else {
		const sound = shownSound(entryOf(ref));
		if (!sound) throw new Error("This preset is not in the library now.");
		await device.loadSound(sound);
	}
	update({ current: ref });
}

/** Read the slots that were never read, by loading each. Returns true if the amp's sound was changed. */
async function read(indexes: readonly number[]): Promise<boolean> {
	let touched = false;
	for (const index of indexes) {
		if (shownSound(getUi().bank[index] ?? EMPTY_ENTRY)) continue;
		await device.recall(index + 1);
		setEntry({ kind: "slot", index }, { saved: await device.readSound(), draft: null });
		touched = true;
	}
	return touched;
}

/** After the lists changed: put the amp back on the current preset if it no longer plays what is shown. */
async function settle(touched: boolean, before: Sound | null): Promise<void> {
	const { current } = getUi();
	if (!current) return;
	const after = shownSound(entryOf(current));
	if (touched || !before || !after || !sameSound(before, after)) await load(current);
}

const currentShown = (): Sound | null => {
	const { current } = getUi();
	return current ? shownSound(entryOf(current)) : null;
};

// ---- what the user can do --------------------------------------------------------------

export const select = (ref: Ref, label: string) =>
	work(`Loading ${label}…`, async () => {
		clearUndo();
		await load(ref);
	});

export const rename = (ref: Ref, name: string) =>
	work("Reading…", async () => {
		const before = currentShown();
		const touched = ref.kind === "slot" ? await read([ref.index]) : false;
		setEntry(ref, renamed(entryOf(ref), name.slice(0, 32)));
		// the current preset only got a new name: the amp still plays the right sound
		if (touched) await settle(true, before);
	});

export const move = (from: number, to: number) =>
	work("Moving…", async () => {
		if (from === to) return;
		const before = currentShown();
		const touched = await read(slotsBetween(from, to));
		update({ bank: moved(getUi().bank, from, to) });
		await settle(touched, before);
	});

export const swap = (a: number, b: number) =>
	work("Swapping…", async () => {
		if (a === b) return;
		const before = currentShown();
		const touched = await read([a, b]);
		update({ bank: swapped(getUi().bank, a, b), swapMark: { a, b, n: Date.now() } });
		await settle(touched, before);
	});

/** Put a copy of a preset (from a slot or the library) into a slot. */
export const copyTo = (from: Ref, to: number) =>
	work("Copying…", async () => {
		const before = currentShown();
		const touched = from.kind === "slot" ? await read([from.index]) : false;
		const sound = shownSound(entryOf(from));
		if (!sound) throw new Error("Cannot read this preset.");
		update({ bank: placed(getUi().bank, to, sound) });
		await settle(touched, before);
	});

export const copyToLibrary = (index: number) =>
	work("Reading…", async () => {
		const before = currentShown();
		const touched = await read([index]);
		const sound = shownSound(getUi().bank[index] ?? EMPTY_ENTRY);
		if (!sound) throw new Error("Cannot read this preset.");
		const added = addToLibrary(sound);
		toast(added ? `“${added}” is now in the library too.` : "The library already has this preset.");
		await settle(touched, before);
	});

/** "5A Night Drive" names its slot. In the library, and in another slot, that part would be wrong. */
const withoutSlotPrefix = (name: string) => name.replace(/^[1-6][AB] /, "");
const settingsOnly = (sound: Sound): Sound => ({ ...sound, name: "" });

/**
 * Add a sound to the library, unless it is there already with the same settings. A name that is taken
 * gets a number: "Night Drive (2)". Returns the name it got, or null if nothing was added.
 */
function addToLibrary(sound: Sound): string | null {
	const { library } = getUi();
	const base = withoutSlotPrefix(sound.name).trim() || "Preset";
	const there = library.flatMap((item) => shownSound(item.entry) ?? []);
	if (there.some((other) => sameSound(settingsOnly(other), settingsOnly(sound)))) return null;
	let name = base;
	for (let n = 2; there.some((other) => other.name === name); n++) {
		const tail = ` (${n})`;
		name = base.slice(0, 32 - tail.length) + tail;
	}
	update({ library: [...library, { id: newId(), entry: { saved: { ...sound, name }, draft: null } }] });
	return name;
}

export function removeFromLibrary(id: string): void {
	const { library, current } = getUi();
	update({
		library: library.filter((item) => item.id !== id),
		current: sameRef(current, { kind: "library", id }) ? null : current,
	});
	remember();
}

export const discard = (ref: Ref) =>
	work("Going back…", async () => {
		forgetRecent();
		const entry = afterDiscard(entryOf(ref));
		setEntry(ref, entry);
		if (sameRef(getUi().current, ref)) await backTo(ref, entry.saved);
	});

/**
 * Put the amp back on the saved version of a preset. That version is known already, so it is not read
 * again: a read can catch the amp halfway, and the amp may not reload a preset it is already on. The slot
 * is loaded, and if the amp still plays something else, the saved settings are sent.
 */
async function backTo(ref: Ref, saved: Sound | null): Promise<void> {
	if (!saved) return load(ref);
	if (ref.kind === "slot") await device.recall(ref.index + 1);
	const onAmp = await device.readSound();
	if (!sameSound(settingsOnly(onAmp), settingsOnly(saved))) await device.loadSound(saved);
	update({ current: ref });
}

/** Take back every change that is not saved, in both lists. */
export const discardAll = () =>
	work("Going back…", async () => {
		const { bank, library, current } = getUi();
		const wasEdited = current ? isEdited(entryOf(current)) : false;
		update({
			bank: bank.map(afterDiscard),
			library: library.map((item) => ({ ...item, entry: afterDiscard(item.entry) })),
		});
		if (current && wasEdited) await backTo(current, entryOf(current).saved);
		forgetRecent();
		toast("All changes discarded.");
	});

/**
 * Write one draft to where the preset lives: its slot on the amp, or the library. The draft is cleared
 * only after the amp confirms the save. If the amp does not take a setting, writeSlot throws, nothing is
 * saved, and the draft stays for another try.
 */
async function saveOne(ref: Ref): Promise<void> {
	const entry = entryOf(ref);
	if (!entry.draft) return;
	if (ref.kind === "slot") await device.writeSlot(ref.index + 1, entry.draft);
	setEntry(ref, afterSave(entry));
}

export const save = (ref: Ref) =>
	work("Saving…", async () => {
		await saveOne(ref);
		const { current } = getUi();
		// writing a slot leaves the amp on that slot; go back to the preset that was being played
		if (ref.kind === "slot" && current && !sameRef(current, ref)) await load(current);
		toast(ref.kind === "slot" ? `Saved to ${slotName(ref.index)}.` : "Saved in the library.");
	});

export const saveAll = () =>
	work("Saving…", async () => {
		const { bank, library, current } = getUi();
		let slots = 0;
		for (const [index, entry] of bank.entries()) {
			if (!isEdited(entry)) continue;
			update({ working: `Saving ${slotName(index)}…` });
			await saveOne({ kind: "slot", index });
			slots++;
		}
		for (const item of library) await saveOne({ kind: "library", id: item.id });
		if (slots && current) await load(current);
		toast("All changes saved.");
	});

/**
 * The "Save current sound" dialog wrote the current sound into a slot. That slot now holds exactly what
 * is playing, and it is the loaded preset.
 */
export function slotWritten(index: number): void {
	try {
		setEntry({ kind: "slot", index }, { saved: device.currentSound(), draft: null });
		update({ current: { kind: "slot", index } });
		remember();
	} catch {
		// not read yet; the next report from the amp sorts it out
	}
}

// ---- all twelve at once ----------------------------------------------------------------

/**
 * Read all twelve presets into one set file. The amp loads each in turn; the manager does not follow it
 * meanwhile, learns every slot on the way, and afterwards puts back what was playing, draft and all.
 */
export async function exportAllSlots(progress: (done: number) => void): Promise<string | null> {
	let text: string | null = null;
	await work("Reading all 12…", async () => {
		text = await device.exportSet(progress);
		const set = await readSet(text);
		update({
			bank: getUi().bank.map((entry, i) => {
				const preset = set.presets[i];
				return preset ? { saved: { name: preset.name, tone: preset.tone }, draft: entry.draft } : entry;
			}),
		});
		const { current } = getUi();
		if (current && isEdited(entryOf(current))) await load(current);
	});
	return text;
}

/**
 * Write a set file into all twelve slots. What the panel knew about the slots, drafts too, is dropped.
 * Returns the presets that were not saved. Throws if the import did not run or stopped: the caller must
 * not report success then.
 */
export async function importAllSlots(text: string, progress: (done: number) => void): Promise<string[]> {
	let outcome: { problems: string[] } | { error: unknown } | null = null;
	await work("Writing all 12…", async () => {
		try {
			outcome = { problems: await device.importSet(text, progress) };
		} catch (error) {
			outcome = { error }; // thrown below, after work(), so that only one message shows
		}
		// written or not, the slots may have changed
		const index = device.connected ? device.snapshot().presetIndex : null;
		update({
			bank: PRESET_SLOTS.map(() => ({ saved: null, draft: null })),
			current: index ? { kind: "slot", index: index - 1 } : null,
		});
	});
	const result = outcome as { problems: string[] } | { error: unknown } | null;
	if (!result) throw new Error("The presets were not written: Cata was busy. Try again.");
	if ("error" in result) throw result.error;
	return result.problems;
}

// ---- files -------------------------------------------------------------------------------

function checked(value: unknown): Sound {
	const sound = value as Partial<Sound> | null;
	if (!sound || typeof sound.name !== "string" || !sound.tone) throw new Error("This is not a preset.");
	toneToItems(sound.tone); // throws if the amp could not take it
	return { name: sound.name.slice(0, 32), tone: sound.tone };
}

/** Add presets to the library from a file: one Catalyst Edit preset, or a library saved from here. */
export function addFromFile(text: string): number {
	let parsed: { format?: unknown; presets?: unknown; data?: { meta?: { name?: unknown }; tone?: unknown } };
	try {
		parsed = JSON.parse(text);
	} catch {
		throw new Error("Cannot read this file.");
	}
	const sounds =
		parsed.format === LIBRARY_FORMAT && Array.isArray(parsed.presets)
			? parsed.presets.map(checked)
			: [checked({ name: parsed.data?.meta?.name, tone: parsed.data?.tone })];
	const added = sounds.filter((sound) => addToLibrary(sound) !== null).length;
	remember();
	return added;
}

/** The whole library as one file's text. A preset with a draft is written as it shows on screen. */
export function libraryFile(): string {
	const presets = getUi().library.flatMap((item) => shownSound(item.entry) ?? []);
	return `${JSON.stringify({ format: LIBRARY_FORMAT, version: 1, presets }, null, 1)}\n`;
}

// ---- start ---------------------------------------------------------------------------------

/** Bring back what was stored in the browser, then start following the amp. */
export async function startPresets(): Promise<void> {
	const stored = await loadStored<Stored>(DOCUMENT);
	if (stored && Array.isArray(stored.bank) && stored.bank.length === PRESET_SLOTS.length) {
		update({ bank: stored.bank, library: Array.isArray(stored.library) ? stored.library : [] });
	}
	void keepStorage();
	device.subscribe(follow);
}
