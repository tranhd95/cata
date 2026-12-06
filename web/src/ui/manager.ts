// The preset manager: the amp's twelve slots and a library in the browser, each preset with what is
// saved and, while it is being changed, a draft. Changes show at once; the amp is written only on "Save".
//
// What the amp allows decides how this works:
//   - the names of all twelve presets can be read at any time;
//   - the settings of a preset can only be read while it is the current sound, so a slot is "read"
//     the first time it is clicked (or when its contents are needed for a move or a copy);
//   - writing a slot means: put the sound on the amp, name it, save. That is heard.
//
// With a remote, the main device owns the twelve slots: their drafts, their saved copies and which
// preset is current. The remote shows what the main device sends (host.ts), and asks the main device
// to do each change to a slot. Each device keeps its own library.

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
import { device, remote, type Snapshot } from "../device.ts";
import type { SharedPresets } from "../pair/link.ts";
import { keepStorage, load as loadStored, store } from "./storage.ts";
import { clearUndo, forgetRecent, getUi, idle, message, subscribe, toast, update } from "./store.ts";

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

/** How many presets have a draft. With `keptHere`, on a remote: only those of this library. */
export function editedCount(keptHere = false): number {
	const { bank, library } = getUi();
	const slots = keptHere && remote ? 0 : bank.filter(isEdited).length;
	return slots + library.filter((item) => isEdited(item.entry)).length;
}

/** On a remote: the slots that this browser remembers from its own amp, kept for when it is a main device. */
let ownBank: Entry[] | null = null;

let saveTimer: number | undefined;
function remember(): void {
	clearTimeout(saveTimer);
	saveTimer = window.setTimeout(() => {
		const { bank, library } = getUi();
		const kept = remote ? (ownBank ?? PRESET_SLOTS.map(() => EMPTY_ENTRY)) : bank;
		void store(DOCUMENT, { bank: kept, library } satisfies Stored);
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
	if (remote) {
		// The main device follows the slots. Here only a preset of this library can be current.
		clearTimeout(settleTimer);
		if (snap.midi.state === "connected" && !getUi().working)
			settleTimer = window.setTimeout(() => {
				if (!getUi().working && device.connected) compareOwn();
			}, SETTLE_MS);
		return;
	}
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

/** On a remote: note what the amp plays in the current preset, if it is one of this library. */
function compareOwn(): void {
	const { current } = getUi();
	if (current?.kind !== "library") return;
	let now: Sound;
	try {
		now = device.currentSound();
	} catch {
		return;
	}
	const entry = entryOf(current);
	const name = shownSound(entry)?.name ?? now.name;
	setEntry(current, withContents(entry, { name, tone: now.tone }));
	remember();
}

/** On a remote: what the main device is doing, in words. */
let mainWorking: string | null = null;
/** On the main device: a task that the remote asked for. Its messages and its failure go back there. */
let asked: { messages: string[]; error: unknown } | null = null;

/** A message for the user: shown here, or sent to the remote that asked for the task. */
function say(text: string): void {
	if (asked) asked.messages.push(text);
	else toast(text);
}

function showWorking(label: string | null): void {
	update({ working: label ?? mainWorking });
}

/** Do something that talks to the amp. Reports are not followed meanwhile; a failure is shown. */
async function work(label: string, task: () => Promise<void>): Promise<void> {
	if (working) return;
	working = true;
	showWorking(label);
	try {
		await task();
	} catch (error) {
		if (asked) asked.error = error;
		else toast(message(error), "bad");
	} finally {
		working = false;
		// What the manager loaded is not a preset picked elsewhere.
		lastIndex = device.snapshot().presetIndex;
		clearTimeout(settleTimer);
		showWorking(null);
		update({ snap: device.snapshot() });
		if (device.connected) {
			if (remote) compareOwn();
			else compare(device.snapshot());
		}
		remember();
	}
}

/**
 * On a remote: ask the main device to do a change to the slots. The remote shows `label` until the
 * main device answers. A failure throws.
 */
async function onMain<T>(
	label: string,
	action: string,
	args: unknown[],
	progress?: (done: number) => void,
): Promise<T> {
	if (!remote) throw new Error("Not a remote.");
	if (working) throw new Error("Cata is busy. Try again.");
	working = true;
	showWorking(label);
	try {
		const { value, messages } = await remote.presets<T>(action, args, progress);
		for (const text of messages) toast(text);
		return value;
	} finally {
		working = false;
		showWorking(null);
		update({ snap: device.snapshot() });
	}
}

/** onMain, with a failure shown and not thrown. True if it worked. */
async function okOnMain(label: string, action: string, args: unknown[]): Promise<boolean> {
	try {
		await onMain(label, action, args);
		return true;
	} catch (error) {
		toast(message(error), "bad");
		return false;
	}
}

async function tryOnMain(label: string, action: string, args: unknown[]): Promise<void> {
	await okOnMain(label, action, args);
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
		// On a remote, the main device must know that the amp plays a preset of this library.
		if (remote) await remote.presets("play", [ref.id, sound]);
		else await device.loadSound(sound);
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
	if (!current) {
		// Reading moved the amp to a slot: that slot is what the amp plays now.
		const index = device.snapshot().presetIndex;
		if (touched) update({ current: index ? { kind: "slot", index: index - 1 } : null });
		return;
	}
	const after = shownSound(entryOf(current));
	if (touched || !before || !after || !sameSound(before, after)) await load(current);
}

const currentShown = (): Sound | null => {
	const { current } = getUi();
	return current ? shownSound(entryOf(current)) : null;
};

// ---- what the user can do --------------------------------------------------------------
// On a remote, each change to a slot goes to the main device (onMain). A change to this library stays here.

export const select = async (ref: Ref, label: string): Promise<void> => {
	clearUndo();
	// The row and the readout show the preset at once, while the amp loads it.
	update({ loading: ref });
	try {
		if (remote && ref.kind === "slot") await tryOnMain(`Loading ${label}…`, "select", [ref, label]);
		else await work(`Loading ${label}…`, () => load(ref));
	} finally {
		update({ loading: null });
	}
};

export const rename = (ref: Ref, name: string) => {
	if (remote && ref.kind === "slot") return tryOnMain("Reading…", "rename", [ref, name]);
	return work("Reading…", async () => {
		const before = currentShown();
		const touched = ref.kind === "slot" ? await read([ref.index]) : false;
		setEntry(ref, renamed(entryOf(ref), name.slice(0, 32)));
		// the current preset only got a new name: the amp still plays the right sound
		if (touched) await settle(true, before);
	});
};

export const move = (from: number, to: number) => {
	if (remote) return tryOnMain("Moving…", "move", [from, to]);
	return work("Moving…", async () => {
		if (from === to) return;
		const before = currentShown();
		const touched = await read(slotsBetween(from, to));
		update({ bank: moved(getUi().bank, from, to) });
		await settle(touched, before);
	});
};

export const swap = (a: number, b: number) => {
	if (remote) return tryOnMain("Swapping…", "swap", [a, b]);
	return work("Swapping…", async () => {
		if (a === b) return;
		const before = currentShown();
		const touched = await read([a, b]);
		update({ bank: swapped(getUi().bank, a, b), swapMark: { a, b, n: Date.now() } });
		await settle(touched, before);
	});
};

/** Put a copy of a preset (from a slot or the library) into a slot. */
export const copyTo = (from: Ref, to: number) => {
	if (remote) {
		if (from.kind === "slot") return tryOnMain("Copying…", "copyTo", [from, to]);
		const sound = shownSound(entryOf(from));
		if (!sound) return Promise.resolve(toast("Cannot read this preset.", "bad"));
		return tryOnMain("Copying…", "place", [sound, to]);
	}
	return work("Copying…", async () => {
		const before = currentShown();
		const touched = from.kind === "slot" ? await read([from.index]) : false;
		const sound = shownSound(entryOf(from));
		if (!sound) throw new Error("Cannot read this preset.");
		update({ bank: placed(getUi().bank, to, sound) });
		await settle(touched, before);
	});
};

/** Put a sound that the remote sent into a slot. */
const place = (sound: Sound, to: number) =>
	work("Copying…", async () => {
		const before = currentShown();
		update({ bank: placed(getUi().bank, to, sound) });
		await settle(false, before);
	});

/** What a slot holds, read from the amp if it was never read. Null if that did not work. */
async function readSlot(index: number): Promise<Sound | null> {
	let sound: Sound | null = null;
	await work("Reading…", async () => {
		const before = currentShown();
		const touched = await read([index]);
		sound = shownSound(getUi().bank[index] ?? EMPTY_ENTRY);
		if (!sound) throw new Error("Cannot read this preset.");
		await settle(touched, before);
	});
	return sound;
}

export async function copyToLibrary(index: number): Promise<void> {
	let sound: Sound | null;
	if (remote) {
		try {
			sound = await onMain<Sound | null>("Reading…", "readSlot", [index]);
		} catch (error) {
			return toast(message(error), "bad");
		}
	} else sound = await readSlot(index);
	if (!sound) return;
	const added = addToLibrary(sound);
	remember();
	toast(added ? `“${added}” is now in the library too.` : "The library already has this preset.");
}

/** "5A Night Drive" names its slot. In the library, and in another slot, that part would be wrong. */
const withoutSlotPrefix = (name: string) => name.replace(/^[1-6][AB] /, "");
const settingsOnly = (sound: Sound): Sound => ({ ...sound, name: "" });

/**
 * Add a sound to the library, unless it is there already with the same settings. A name that is taken
 * gets a number: "Night Drive (2)". Returns the name it got, or null if nothing was added.
 */
function addToLibrary(sound: Sound): string | null {
	const { library } = getUi();
	const there = library.flatMap((item) => shownSound(item.entry) ?? []);
	if (there.some((other) => sameSound(settingsOnly(other), settingsOnly(sound)))) return null;
	const name = freeName(
		sound,
		there.map((other) => other.name),
	);
	update({ library: [...library, { id: newId(), entry: { saved: { ...sound, name }, draft: null } }] });
	return name;
}

/** The name that a preset gets in a library that has these names: its own, or with a number. */
function freeName(sound: Sound, taken: readonly string[]): string {
	const base = withoutSlotPrefix(sound.name).trim() || "Preset";
	let name = base;
	for (let n = 2; taken.includes(name); n++) {
		const tail = ` (${n})`;
		name = base.slice(0, 32 - tail.length) + tail;
	}
	return name;
}

/** The names that these presets get when they are added one after the other to a library with `taken`. */
function arrivalNames(sounds: readonly Sound[], taken: readonly string[]): Arrival[] {
	const names = [...taken];
	return sounds.map((sound) => {
		const name = freeName(sound, names);
		names.push(name);
		return { name, renamed: name !== (withoutSlotPrefix(sound.name).trim() || "Preset") };
	});
}

/** A preset that a sync adds: the name it gets, and if that is not its own name. */
export interface Arrival {
	name: string;
	renamed: boolean;
}

export function removeFromLibrary(id: string): void {
	const { library, current } = getUi();
	update({
		library: library.filter((item) => item.id !== id),
		current: sameRef(current, { kind: "library", id }) ? null : current,
	});
	remember();
}

export const discard = (ref: Ref) => {
	forgetRecent();
	if (remote && ref.kind === "slot") return tryOnMain("Going back…", "discard", [ref]);
	return work("Going back…", async () => {
		const entry = afterDiscard(entryOf(ref));
		setEntry(ref, entry);
		if (sameRef(getUi().current, ref)) await backTo(ref, entry.saved);
	});
};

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

/** Take back every change that is not saved: in the slots, and in the library unless `slotsOnly`. */
async function discardAllHere(slotsOnly: boolean): Promise<void> {
	await work("Going back…", async () => {
		const { bank, library, current } = getUi();
		const wasEdited = current ? isEdited(entryOf(current)) : false;
		update({
			bank: bank.map(afterDiscard),
			...(slotsOnly
				? {}
				: { library: library.map((item) => ({ ...item, entry: afterDiscard(item.entry) })) }),
		});
		if (current && wasEdited && (!slotsOnly || current.kind === "slot"))
			await backTo(current, entryOf(current).saved);
		forgetRecent();
		say("All changes discarded.");
	});
}

/** Take back every change that is not saved, in both lists. */
export async function discardAll(): Promise<void> {
	if (!remote) return discardAllHere(false);
	forgetRecent();
	if (getUi().bank.some(isEdited) && !(await okOnMain("Going back…", "discardAll", []))) return;
	await work("Going back…", async () => {
		const { library, current } = getUi();
		const wasEdited = current?.kind === "library" && isEdited(entryOf(current));
		update({ library: library.map((item) => ({ ...item, entry: afterDiscard(item.entry) })) });
		if (current && wasEdited) await backTo(current, entryOf(current).saved);
		say("All changes discarded.");
	});
}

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

export const save = (ref: Ref) => {
	if (remote && ref.kind === "slot") return tryOnMain("Saving…", "save", [ref]);
	return work("Saving…", async () => {
		await saveOne(ref);
		const { current } = getUi();
		// writing a slot leaves the amp on that slot; go back to the preset that was being played
		if (ref.kind === "slot" && current && !sameRef(current, ref)) await load(current);
		say(ref.kind === "slot" ? `Saved to ${slotName(ref.index)}.` : "Saved in the library.");
	});
};

/** Save every draft: in the slots, and in the library unless `slotsOnly`. */
async function saveAllHere(slotsOnly: boolean): Promise<void> {
	await work("Saving…", async () => {
		const { bank, library, current } = getUi();
		let slots = 0;
		for (const [index, entry] of bank.entries()) {
			if (!isEdited(entry)) continue;
			showWorking(`Saving ${slotName(index)}…`);
			await saveOne({ kind: "slot", index });
			slots++;
		}
		if (!slotsOnly) for (const item of library) await saveOne({ kind: "library", id: item.id });
		if (slots && current) await load(current);
		say("All changes saved.");
	});
}

export async function saveAll(): Promise<void> {
	if (!remote) return saveAllHere(false);
	if (getUi().bank.some(isEdited) && !(await okOnMain("Saving…", "saveAll", []))) return;
	await work("Saving…", async () => {
		for (const item of getUi().library) await saveOne({ kind: "library", id: item.id });
		say("All changes saved.");
	});
}

/**
 * The "Save current sound" dialog wrote the current sound into a slot. That slot now holds exactly what
 * is playing, and it is the loaded preset.
 */
export function slotWritten(index: number): void {
	if (remote) {
		void remote.presets("slotWritten", [index]).catch(() => undefined);
		return;
	}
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
	if (remote) return onMain<string | null>("Reading all 12…", "exportAll", [], progress);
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
	if (remote) return onMain<string[]>("Writing all 12…", "importAll", [text], progress);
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

// ---- for a remote: the main device does the changes to the slots ---------------------------------

/** On the main device: the library preset of the remote that the amp plays, by its id there. */
let remoteCurrent: string | null = null;

/** The remote plays a preset of its library. This device then has no current preset of its own. */
const play = (id: string, sound: Sound) =>
	work("Loading…", async () => {
		update({ current: null });
		remoteCurrent = id;
		await device.loadSound(sound);
	});

const slotRef = (value: unknown): { kind: "slot"; index: number } => {
	const index = Number((value as { index?: unknown } | null)?.index);
	if (!Number.isInteger(index) || index < 0 || index >= PRESET_SLOTS.length) throw new Error("No such slot.");
	return { kind: "slot", index };
};
const slotIndex = (value: unknown): number => slotRef({ index: value }).index;

type Asked = (args: unknown[], progress: (done: number) => void) => Promise<unknown>;

const FOR_REMOTE: Record<string, Asked> = {
	select: (a) => select(slotRef(a[0]), String(a[1])),
	rename: (a) => rename(slotRef(a[0]), String(a[1])),
	move: (a) => move(slotIndex(a[0]), slotIndex(a[1])),
	swap: (a) => swap(slotIndex(a[0]), slotIndex(a[1])),
	copyTo: (a) => copyTo(slotRef(a[0]), slotIndex(a[1])),
	place: (a) => place(checked(a[0]), slotIndex(a[1])),
	readSlot: (a) => readSlot(slotIndex(a[0])),
	discard: (a) => discard(slotRef(a[0])),
	save: (a) => save(slotRef(a[0])),
	saveAll: () => saveAllHere(true),
	discardAll: () => discardAllHere(true),
	play: (a) => play(String(a[0]), checked(a[1])),
	slotWritten: async (a) => slotWritten(slotIndex(a[0])),
	exportAll: (_a, progress) => exportAllSlots(progress),
	importAll: (a, progress) => importAllSlots(String(a[0]), progress),
	libraryList: async () => savedLibrary(),
	libraryAdd: async (a) => {
		const added = addFromPeer(a[0]);
		if (added) toast(`The remote added ${added === 1 ? "a preset" : `${added} presets`} to the library.`);
		return added;
	},
};

/**
 * On the main device: do what the remote asks. Resolves with the result and the messages for the user
 * of the remote; rejects with the failure, which the remote shows.
 */
export async function forRemote(
	action: string,
	args: unknown[],
	progress: (done: number) => void,
): Promise<{ value: unknown; messages: string[] }> {
	const run = FOR_REMOTE[action];
	if (!run) throw new Error(`The main device cannot do “${action}”.`);
	// One task at a time: wait for the one that runs now.
	while (working) await idle();
	const call: { messages: string[]; error: unknown } = { messages: [], error: null };
	asked = call;
	let value: unknown;
	try {
		value = await run(args, progress);
	} finally {
		asked = null;
	}
	if (call.error) throw call.error;
	return { value: value ?? null, messages: call.messages };
}

/** On the main device: the twelve presets, for the remote. */
export function sharedPresets(): SharedPresets {
	const { bank, current, working: label } = getUi();
	return {
		bank,
		working: label,
		current:
			current?.kind === "slot"
				? current
				: current
					? { kind: "library", owner: "main" }
					: remoteCurrent
						? { kind: "library", owner: "remote", id: remoteCurrent }
						: null,
	};
}

// ---- the libraries of the two devices ----------------------------------------------------------
// Each device keeps its own library. Sync makes the two the same: each gets the presets that only the
// other has. Two presets with the same settings are the same preset, whatever their names. Only what is
// saved goes over; a draft stays where it is.

/** The saved presets of this library. */
const savedLibrary = (): Sound[] => getUi().library.flatMap((item) => item.entry.saved ?? []);

/** The presets of `from` whose settings `to` does not have, each one time. */
function notIn(from: readonly Sound[], to: readonly Sound[]): Sound[] {
	const out: Sound[] = [];
	for (const sound of from) {
		const same = (other: Sound) => sameSound(settingsOnly(other), settingsOnly(sound));
		if (!to.some(same) && !out.some(same)) out.push(sound);
	}
	return out;
}

/** The saved presets of this library, for the other device. */
export const libraryForPeer = (): Sound[] => savedLibrary();

/**
 * What a sync would do, from the other device's list: `toHere` come to this library, `toThere` go to the
 * other device. Throws if the list has something that is not a preset.
 */
export function libraryDiff(theirs: unknown): {
	toHere: Sound[];
	toThere: Sound[];
	/** The names that they get on arrival, in the same sequence. */
	namesHere: Arrival[];
	namesThere: Arrival[];
} {
	const list = (Array.isArray(theirs) ? theirs : []).map(checked);
	const mine = savedLibrary();
	const toHere = notIn(list, mine);
	const toThere = notIn(mine, list);
	const shownHere = getUi().library.flatMap((item) => shownSound(item.entry)?.name ?? []);
	return {
		toHere,
		toThere,
		namesHere: arrivalNames(toHere, shownHere),
		namesThere: arrivalNames(
			toThere,
			list.map((sound) => sound.name),
		),
	};
}

/**
 * Add the presets that the other device sent. A preset whose name is taken by a different preset gets a
 * number, as in "Night Drive (2)". Returns how many were added.
 */
export function addFromPeer(sounds: unknown): number {
	const list = (Array.isArray(sounds) ? sounds : []).map(checked);
	const added = list.filter((sound) => addToLibrary(sound) !== null).length;
	remember();
	return added;
}

/** On a remote: take over the twelve presets as the main device has them. */
function fromMain(shared: SharedPresets): void {
	const wasWorking = mainWorking !== null;
	mainWorking = shared.working;
	const { library } = getUi();
	const mine =
		shared.current?.kind === "library" && shared.current.owner === "remote" ? shared.current.id : null;
	const current: Ref | null =
		shared.current?.kind === "slot"
			? { kind: "slot", index: shared.current.index }
			: mine && library.some((item) => item.id === mine)
				? { kind: "library", id: mine }
				: null;
	update({ bank: shared.bank, current, working: working ? getUi().working : mainWorking });
	// The screen waits while the main device works; then it shows what the amp plays now.
	if (wasWorking && !mainWorking && !working) update({ snap: device.snapshot() });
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
	const library = stored && Array.isArray(stored.library) ? stored.library : [];
	const bank =
		stored && Array.isArray(stored.bank) && stored.bank.length === PRESET_SLOTS.length ? stored.bank : null;
	if (remote) {
		// The slots come from the main device. The ones remembered here wait for when this is a main device.
		ownBank = bank;
		update({ library });
		remote.onPresets(fromMain);
	} else {
		if (bank) update({ bank, library });
		// A preset of this device is current again: the amp no longer plays the remote's library preset.
		subscribe(() => {
			if (getUi().current) remoteCurrent = null;
		});
	}
	void keepStorage();
	device.subscribe(follow);
}
