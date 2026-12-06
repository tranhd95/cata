// Presets live in a tinted sidebar rail on the left: Manual, the twelve amp slots, and the browser
// library. Edited presets carry an amber dot and confirm before flashing multiple slots to the amp.

import { type Entry, isEdited, PRESET_SLOTS, shownSound } from "cata-core";
import { useRef } from "preact/hooks";
import { remote } from "../device.ts";
import { usePairHost } from "../pair/host.ts";
import { soundChanges } from "./describe.ts";
import { exportAll, exportLibrary, exportSound, importAll, importToLibrary, withoutSlot } from "./files.ts";
import { Icon } from "./Icon.tsx";
import {
	copyTo,
	copyToLibrary,
	discard,
	discardAll,
	editedCount,
	entryOf,
	type Ref,
	sameRef,
	saveAll,
	select,
	swap,
} from "./manager.ts";
import { ask, type Change, cycleTheme, getUi, isNarrow, recall, setSide, update, useUi } from "./store.ts";
import { offerSync } from "./sync.ts";
import { showWelcome } from "./Welcome.tsx";

const DRAG_TYPE = "application/x-cata-preset";
const HOLD_MS = 450;

function dragged(event: DragEvent): Ref | null {
	try {
		return JSON.parse(event.dataTransfer?.getData(DRAG_TYPE) ?? "") as Ref;
	} catch {
		return null;
	}
}

/** One preset in a list: click to play it, drag it to move or copy it, "more" for everything else. */
function Row(props: {
	target: Ref;
	entry: Entry;
	slot?: string;
	name: string;
	label: string;
	onDropped?: (from: Ref) => void;
	slide?: number;
}) {
	const { current, working, picked, loading } = useUi();
	const isCurrent = sameRef(current, props.target);
	const isLoading = sameRef(loading, props.target);
	// A click marks the row at once; it pulses until the amp plays the preset.
	const lit = loading ? isLoading : isCurrent;
	const isPicked = sameRef(picked, props.target);
	const hold = useRef<{ timer: number; fired: boolean } | null>(null);
	const startHold = (event: PointerEvent) => {
		if (event.pointerType !== "touch" || working) return;
		const timer = window.setTimeout(() => {
			if (!hold.current) return;
			hold.current.fired = true;
			navigator.vibrate?.(15);
			update({ picked: props.target });
		}, HOLD_MS);
		hold.current = { timer, fired: false };
	};
	const endHold = () => {
		if (hold.current) clearTimeout(hold.current.timer);
	};
	const onClick = () => {
		if (hold.current?.fired) {
			hold.current = null;
			return;
		}
		hold.current = null;
		if (picked) {
			if (isPicked) return update({ picked: null });
			if (props.onDropped) props.onDropped(picked);
			return update({ picked: null });
		}
		if (isNarrow()) setSide(false);
		void select(props.target, props.label);
	};
	const edited = isEdited(props.entry);
	const askDiscardRow = () => {
		ask({
			title: `Discard changes to ${props.label}?`,
			lines: ["!All unsaved edits in this preset will return to its saved version."],
			action: "Discard changes",
			working: "Going back",
			run: () => discard(props.target),
		});
	};
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: dropping is an extra; every move is also in the "more" dialog
		<div
			class={`prow${props.slide ? " swapped" : ""}${isPicked ? " picked" : ""}`}
			style={props.slide ? { "--dy": `${props.slide * 100}%` } : undefined}
			onDragOver={(event) => {
				if (!props.onDropped || !event.dataTransfer?.types.includes(DRAG_TYPE)) return;
				event.preventDefault();
				(event.currentTarget as HTMLElement).classList.add("drop");
			}}
			onDragLeave={(event) => (event.currentTarget as HTMLElement).classList.remove("drop")}
			onDrop={(event) => {
				(event.currentTarget as HTMLElement).classList.remove("drop");
				const from = dragged(event);
				if (!from || !props.onDropped) return;
				event.preventDefault();
				props.onDropped(from);
			}}
		>
			<button
				type="button"
				class={`pmain${lit ? " cur" : ""}${isLoading ? " loading" : ""}${edited ? " edited" : ""}`}
				aria-current={isCurrent ? "true" : undefined}
				aria-busy={isLoading ? "true" : undefined}
				disabled={working !== null}
				draggable
				onDragStart={(event) => event.dataTransfer?.setData(DRAG_TYPE, JSON.stringify(props.target))}
				onClick={onClick}
				onPointerDown={startHold}
				onPointerUp={endHold}
				onPointerCancel={endHold}
				onPointerLeave={endHold}
				onContextMenu={(event) => {
					if (hold.current) event.preventDefault();
				}}
			>
				{props.slot && <span class="slot">{props.slot}</span>}
				<span class="nm">{props.name || "–"}</span>
				{edited && <span class="dot" role="img" aria-label="not saved" title="Not saved yet" />}
			</button>
			{edited && (
				<button
					type="button"
					class="pundo"
					aria-label={`Discard the changes to ${props.label}`}
					title="Discard changes"
					disabled={working !== null}
					onClick={askDiscardRow}
				>
					<Icon name="undo" size={15} />
				</button>
			)}
			<button
				type="button"
				class="pmore"
				aria-label={`Settings of ${props.label}`}
				title="Rename, copy, save…"
				disabled={working !== null}
				onClick={() => update({ presetMenu: props.target })}
			>
				<Icon name="gear" size={15} />
			</button>
		</div>
	);
}

function askSaveAll(): void {
	const { bank, library, snap } = getUi();
	const rows: [string, string][] = [];
	const details: { title: string; changes: Change[] }[] = [];
	const listChanges = (title: string, entry: Entry) => {
		if (!entry.saved || !entry.draft) return;
		const changes = soundChanges(snap, entry.saved, entry.draft);
		if (changes.length > 0) details.push({ title, changes });
	};
	for (const [index, entry] of bank.entries()) {
		if (!isEdited(entry)) continue;
		const slot = PRESET_SLOTS[index] ?? "?";
		const name = withoutSlot(shownSound(entry)?.name ?? snap.presetNames[index] ?? "", slot);
		rows.push([slot, name || "–"]);
		listChanges(`${slot} ${name || "–"}`, entry);
	}
	for (const item of library) {
		if (!isEdited(item.entry)) continue;
		const name = shownSound(item.entry)?.name ?? "Library preset";
		rows.push(["Lib", name]);
		listChanges(`Library: ${name}`, item.entry);
	}
	ask({
		title: `Save ${rows.length} modified preset${rows.length > 1 ? "s" : ""}?`,
		lines: [
			"These presets will be written permanently:",
			rows,
			...(details.length > 0 ? ["What changes in each:", ...details] : []),
			"Slots on the amp are updated in turn, then your current sound is restored.",
		],
		action: `Save all (${rows.length})`,
		working: "Saving",
		run: () => saveAll(),
	});
}

function askDiscardAll(): void {
	ask({
		title: "Discard all changes",
		lines: ["!All presets with an amber dot return to their saved version. You cannot undo this."],
		action: "Discard all",
		working: "Going back",
		run: async () => {
			await discardAll();
		},
	});
}

export function Sidebar() {
	const { snap, bank, library, current, working, swapMark, picked, theme } = useUi();
	const { state: hostState } = usePairHost();
	const count = editedCount();
	const isManual = snap.midi.state === "connected" && snap.presetIndex === 0 && current === null;
	const isDark =
		theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

	return (
		<aside id="side" class="side" aria-label="Presets" data-busy={working ? "yes" : undefined}>
			<header class="side-head">
				<h2>
					<Icon name="preset" />
					Presets
				</h2>
				<button class="btn iconbtn" type="button" aria-label="Hide presets" onClick={() => setSide(false)}>
					<Icon name="sidebar" />
				</button>
			</header>

			<div class="topbtns">
				<button
					id="save-all"
					class={`btn save-all${count > 0 ? " pending" : ""}`}
					type="button"
					disabled={working !== null || count === 0}
					onClick={askSaveAll}
				>
					{working ?? (count > 0 ? `Save all (${count})` : "Save all")}
				</button>
				<button
					id="discard-all"
					class="btn"
					type="button"
					disabled={working !== null || count === 0}
					onClick={askDiscardAll}
				>
					Discard all
				</button>
			</div>

			<div class="plist" data-needs-amp>
				<div class="prow manual-row">
					<button
						type="button"
						class={`pmain${isManual ? " cur" : ""}`}
						aria-current={isManual ? "true" : undefined}
						onClick={() => recall(0, "Manual mode")}
					>
						<span class="slot">M</span>
						<span class="nm">Manual</span>
						<span class="sub2">amp knobs</span>
					</button>
				</div>
				{PRESET_SLOTS.map((slot, index) => {
					const entry = bank[index] ?? { saved: null, draft: null };
					const full = shownSound(entry)?.name ?? snap.presetNames[index] ?? "";
					return (
						<Row
							key={
								swapMark && (swapMark.a === index || swapMark.b === index) ? `${slot}-${swapMark.n}` : slot
							}
							slide={
								swapMark?.a === index ? swapMark.b - index : swapMark?.b === index ? swapMark.a - index : 0
							}
							target={{ kind: "slot", index }}
							entry={entry}
							slot={slot}
							name={withoutSlot(full, slot)}
							label={`preset ${slot}`}
							onDropped={(from) => (from.kind === "slot" ? swap(from.index, index) : copyTo(from, index))}
						/>
					);
				})}
			</div>

			{picked ? (
				<div class="pickbar" role="status">
					<span>
						Tap a slot to {picked.kind === "slot" ? "swap with" : "copy"}{" "}
						<b>
							{picked.kind === "slot"
								? PRESET_SLOTS[picked.index]
								: (shownSound(
										library.find((item) => item.id === picked.id)?.entry ?? { saved: null, draft: null },
									)?.name ?? "")}
						</b>
					</span>
					<button class="btn" type="button" onClick={() => update({ picked: null })}>
						Cancel
					</button>
				</div>
			) : (
				<p class="hint">Drag a preset onto another to swap; on touch, hold then tap.</p>
			)}

			<h3 class="libhead">Library in this browser</h3>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: dropping is an extra; "Copy to library" is in the "more" dialog */}
			<div
				id="library"
				class="plist lib"
				onDragOver={(event) => {
					if (event.dataTransfer?.types.includes(DRAG_TYPE)) event.preventDefault();
				}}
				onDrop={(event) => {
					const from = dragged(event);
					if (from?.kind !== "slot") return;
					event.preventDefault();
					void copyToLibrary(from.index);
				}}
			>
				{library.length === 0 && <p class="hint">Empty. Drag a preset here to keep a copy.</p>}
				{library.map((item) => (
					<Row
						key={item.id}
						target={{ kind: "library", id: item.id }}
						entry={item.entry}
						name={shownSound(item.entry)?.name ?? ""}
						label={`“${shownSound(item.entry)?.name ?? ""}”`}
					/>
				))}
			</div>
			<div class="filebtns">
				<button class="btn" type="button" onClick={importToLibrary}>
					Add from file
				</button>
				<button class="btn" type="button" onClick={exportLibrary}>
					Export library
				</button>
			</div>
			{(remote || hostState.kind === "paired") && (
				<div class="filebtns">
					<button
						class="btn"
						type="button"
						disabled={(remote ? remote.link.kind !== "open" : false) || working !== null}
						onClick={() => void offerSync()}
					>
						<Icon name="remote" size={15} />
						<span>{remote ? "Sync with the main device" : "Sync with the remote"}</span>
					</button>
				</div>
			)}
			<p class="hint">Stored locally in this browser. Export the library for a permanent backup.</p>

			<div class="ampbtns" data-needs-amp>
				<h3 class="libhead">The current sound</h3>
				<div class="filebtns">
					<button
						class="btn"
						type="button"
						onClick={() => update({ save: { slot: null, name: snap.presetName ?? "", busy: false } })}
					>
						Save to slot…
					</button>
					<button class="btn" type="button" onClick={exportSound}>
						Export to file
					</button>
				</div>
				<h3 class="libhead">All 12 presets</h3>
				<div class="filebtns">
					<button class="btn" type="button" onClick={exportAll}>
						Export all
					</button>
					<button class="btn" type="button" onClick={importAll}>
						Import all…
					</button>
				</div>
			</div>

			<div class="side-foot">
				<button class="btn full phone-theme-btn" type="button" onClick={cycleTheme}>
					<Icon name={isDark ? "sun" : "moon"} size={15} />
					<span>{isDark ? "Switch to light theme" : "Switch to dark theme"}</span>
				</button>
				<button
					class="btn full"
					type="button"
					onClick={() => {
						if (isNarrow()) setSide(false);
						showWelcome();
					}}
				>
					<Icon name="info" size={15} />
					<span>About Cata and tips</span>
				</button>
			</div>
		</aside>
	);
}

/** The button in the header that opens and closes the sidebar; it shows the current preset's name. */
export function PresetsButton() {
	const { snap, sideOpen, loading } = useUi();
	// While a preset loads, the name of that preset: the click has an answer at once.
	const loadingName = loading
		? [loading.kind === "slot" ? PRESET_SLOTS[loading.index] : "", shownSound(entryOf(loading))?.name]
				.filter(Boolean)
				.join(" ")
		: "";
	return (
		<div id="presets" class="pmenu">
			<button
				class="btn pbtn"
				type="button"
				aria-expanded={sideOpen}
				aria-controls="side"
				aria-label={sideOpen ? "Hide presets" : "Show presets"}
				onClick={(event) => {
					event.stopPropagation();
					setSide(!sideOpen);
				}}
			>
				<Icon name="sidebar" />
				<b>{loadingName || snap.presetName || "Presets"}</b>
			</button>
		</div>
	);
}
