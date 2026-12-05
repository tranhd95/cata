// What the amp has loaded: the bank and channel (1A-6B or M) plus whether it matches the saved preset.
// When edited, tapping opens a diff review to save or discard; on phones when clean, tapping opens
// the Presets drawer right from the thumb zone.

import { isEdited, PRESET_SLOTS, shownSound } from "cata-core";
import { fmt, fullLabel } from "./describe.ts";
import { discard, entryOf, type Ref, save } from "./manager.ts";
import { ask, type Change, changedKeys, getUi, isNarrow, savedValue, setSide, useUi } from "./store.ts";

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
	const { snap, current, working, sideOpen } = ui;
	const connected = snap.midi.state === "connected";
	const index = connected ? snap.presetIndex : null;
	const manual = index === 0;
	const bank = index ? Math.ceil(index / 2) : null;
	const channel = index ? (index % 2 === 1 ? "A" : "B") : manual ? "M" : null;
	const changed = connected && current !== null && isEdited(entryOf(current));

	let state: { text: string; edited: boolean };
	if (!connected) state = { text: "Offline", edited: false };
	else if (index === null) state = { text: "Reading…", edited: false };
	else if (current?.kind === "library") {
		const name = shownSound(entryOf(current))?.name ?? "";
		state = { text: `Library: ${name}`, edited: true };
	} else if (manual) state = { text: "Amp knobs", edited: false };
	else if (changed) state = { text: "Unsaved", edited: true };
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
			<span class="lcd" aria-hidden="true">
				{bank && <span class="bank">{bank}</span>}
				<span class={`ch ch-${(channel ?? "none").toLowerCase()}`}>{channel ?? "–"}</span>
			</span>
			<span class="rmeta">
				<span class={`rstate${state.edited ? " edited" : ""}`}>{state.text}</span>
				<span class={changed ? "rtap" : "rcap"}>{changed ? "Review & save" : "On the amp"}</span>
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
				aria-label={`On the amp: ${label}. ${state.text}. Review and save or discard.`}
				onClick={() => offer(current, where)}
			>
				{inner}
			</button>
		);
	}
	return (
		<button
			id="readout"
			class="readout"
			type="button"
			aria-label={`On the amp: ${label}. ${state.text}. Open presets.`}
			aria-live="polite"
			onClick={() => {
				if (isNarrow()) setSide(!sideOpen);
			}}
		>
			{inner}
		</button>
	);
}
