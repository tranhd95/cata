// What the amp has loaded, the way the amp itself shows it: the bank, and channel A, B or Manual. Below
// it, in words, whether that is the saved preset or something not saved yet. When it is changed, a tap
// on it offers to save or discard, so that this is never more than one tap away, on a phone too.

import { isEdited, PRESET_SLOTS, shownSound } from "cata-core";
import { fmt, fullLabel } from "./describe.ts";
import { discard, entryOf, type Ref, save } from "./manager.ts";
import { ask, type Change, changedKeys, getUi, savedValue, useUi } from "./store.ts";

/** What changed: each setting with its saved value and its new one. */
function changeRows(): Change[] {
	const ui = getUi();
	return changedKeys(ui).map((key) => ({
		label: fullLabel(ui.snap, key),
		was: fmt(ui.snap, key, savedValue(ui, key)),
		now: fmt(ui.snap, key),
	}));
}

function offer(ref: Ref, where: string): void {
	const inSlot = ref.kind === "slot";
	const rows = changeRows();
	ask({
		title: `${where}: changed, not saved`,
		lines: [
			rows.length === 0
				? "The name changed, or a setting that the app does not show."
				: `${rows.length} change${rows.length > 1 ? "s" : ""} since it was saved:`,
			...(rows.length ? [{ changes: rows }] : []),
			inSlot
				? "Save writes the changes to the amp. Discard goes back to the saved version."
				: "Save keeps the changes in the library. Discard goes back.",
		],
		first: { action: "Discard changes", working: "Going back", ends: true, run: () => discard(ref) },
		action: inSlot ? `Save to ${where}` : "Save in the library",
		working: "Saving",
		run: () => save(ref),
	});
}

export function Readout() {
	const ui = useUi();
	const { snap, current, working } = ui;
	const connected = snap.midi.state === "connected";
	const index = connected ? snap.presetIndex : null;
	const manual = index === 0;
	const bank = index ? Math.ceil(index / 2) : null;
	const channel = index ? (index % 2 === 1 ? "A" : "B") : manual ? "M" : null;
	const changed = connected && current !== null && isEdited(entryOf(current));

	let state: { text: string; edited: boolean };
	if (!connected) state = { text: "Not connected", edited: false };
	else if (index === null) state = { text: "Reading…", edited: false };
	else if (current?.kind === "library") {
		const name = shownSound(entryOf(current))?.name ?? "";
		state = { text: `Library: ${name}. Not saved on the amp.`, edited: true };
	} else if (manual) state = { text: "The amp's own knobs", edited: false };
	else if (changed) state = { text: "Changed, not saved", edited: true };
	else state = { text: "Saved", edited: false };

	const label = !connected
		? "Not connected"
		: manual
			? "Manual"
			: bank
				? `Bank ${bank}, channel ${channel}`
				: "Not known yet";
	const where = current?.kind === "slot" ? (PRESET_SLOTS[current.index] ?? "") : "Library preset";

	const inner = (
		<>
			<span class="cap">On the amp</span>
			<span class="lcd" aria-hidden="true">
				{bank && <span class="bank">{bank}</span>}
				<span class={`ch ch-${(channel ?? "none").toLowerCase()}`}>{channel ?? "–"}</span>
			</span>
			<span class={`rstate${state.edited ? " edited" : ""}`}>
				{state.text}
				{changed && <span class="rtap"> · tap to save or discard</span>}
			</span>
		</>
	);

	if (changed && current) {
		return (
			<button
				id="readout"
				class="readout changed"
				type="button"
				disabled={working !== null}
				aria-label={`On the amp: ${label}. ${state.text}. Save or discard.`}
				onClick={() => offer(current, where)}
			>
				{inner}
			</button>
		);
	}
	return (
		<section
			id="readout"
			class="readout"
			aria-label={`On the amp: ${label}. ${state.text}`}
			aria-live="polite"
		>
			{inner}
		</section>
	);
}
