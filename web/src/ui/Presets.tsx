import { useRef } from "preact/hooks";
// Presets live in a sidebar on the left: the twelve on the amp, then the library in this browser.
// A preset with a yellow dot differs from what is saved. The sidebar can be hidden; the choice is
// remembered on this device.

import { type Entry, isEdited, PRESET_SLOTS, shownSound } from "cata-core";
import { exportAll, exportLibrary, exportSound, importAll, importToLibrary, withoutSlot } from "./files.ts";
import { Icon } from "./Icon.tsx";
import {
	copyTo,
	copyToLibrary,
	discard,
	discardAll,
	editedCount,
	type Ref,
	sameRef,
	saveAll,
	select,
	swap,
} from "./manager.ts";
import { ask, isNarrow, recall, setSide, update, useUi } from "./store.ts";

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
	/** For the swap transition: how many rows away this preset came from. */
	slide?: number;
}) {
	const { current, working, picked } = useUi();
	const isCurrent = sameRef(current, props.target);
	const isPicked = sameRef(picked, props.target);
	// Touch screens cannot drag between rows: hold a preset to pick it up, then tap where it should go.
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
			hold.current = null; // the hold picked it up; this release is not a tap
			return;
		}
		hold.current = null;
		if (picked) {
			if (isPicked) return update({ picked: null });
			if (props.onDropped) props.onDropped(picked);
			return update({ picked: null });
		}
		// On a narrow screen the sidebar covers the panel: get out of the way, as picking Manual does.
		if (isNarrow()) setSide(false);
		void select(props.target, props.label);
	};
	const edited = isEdited(props.entry);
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
				class={`pmain${isCurrent ? " cur" : ""}${edited ? " edited" : ""}`}
				aria-current={isCurrent ? "true" : undefined}
				disabled={working !== null}
				draggable
				onDragStart={(event) => event.dataTransfer?.setData(DRAG_TYPE, JSON.stringify(props.target))}
				onClick={onClick}
				onPointerDown={startHold}
				onPointerUp={endHold}
				onPointerCancel={endHold}
				onPointerLeave={endHold}
				onContextMenu={(event) => {
					// a long touch is "pick up", not the browser's menu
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
					onClick={() => discard(props.target)}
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

function askDiscardAll(): void {
	ask({
		title: "Discard all changes",
		lines: ["!All presets with a yellow dot go back to their saved version. You cannot undo this."],
		action: "Discard all",
		working: "Going back",
		run: async () => {
			await discardAll();
		},
	});
}

export function Sidebar() {
	const { snap, bank, library, working, swapMark, picked } = useUi();
	const count = editedCount();
	return (
		<aside id="side" class="side" aria-label="Presets" data-busy={working ? "yes" : undefined}>
			<header>
				<h2>
					<Icon name="preset" />
					Presets
				</h2>
				<button class="btn icon" type="button" aria-label="Hide presets" onClick={() => setSide(false)}>
					<Icon name="sidebar" />
				</button>
			</header>
			{/* always there, so that the list below never moves; off while there is nothing to save */}
			<div class="topbtns">
				<button
					id="save-all"
					class={`btn save-all${count > 0 ? " pending" : ""}`}
					type="button"
					disabled={working !== null || count === 0}
					onClick={saveAll}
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
				<div class="prow">
					<button type="button" class="pmain" onClick={() => recall(0, "Manual mode")}>
						<span class="slot">M</span>
						<span class="nm">Manual</span>
						<span class="sub2">the amp's own knobs</span>
					</button>
				</div>
				{PRESET_SLOTS.map((slot, index) => {
					const entry = bank[index] ?? { saved: null, draft: null };
					// a slot that was not read yet shows the name the amp gives for it
					const full = shownSound(entry)?.name ?? snap.presetNames[index] ?? "";
					return (
						<Row
							// a swapped row is drawn again, so that it slides in from where its preset was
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
				<p class="hint">Drag a preset onto another to swap the two; on a touch screen, hold it, then tap.</p>
			)}

			<h3 class="libhead">Library, in this browser</h3>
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
			<p class="hint">
				This browser keeps the library, and can delete it. Export the library to keep a copy.
			</p>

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
		</aside>
	);
}

/** The button in the header that opens and closes the sidebar; it shows the current preset's name. */
export function PresetsButton() {
	const { snap, sideOpen } = useUi();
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
				<b>{snap.presetName || "Presets"}</b>
			</button>
		</div>
	);
}
