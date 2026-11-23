// What the amp has loaded, the way the amp itself shows it: the bank, and channel A, B or Manual. Below
// it, in words, whether that is the saved preset or something not saved yet.

import { isEdited, shownSound } from "cata-core";
import { entryOf } from "./manager.ts";
import { useUi } from "./store.ts";

export function Readout() {
	const ui = useUi();
	const { snap, current } = ui;
	const connected = snap.midi.state === "connected";
	const index = connected ? snap.presetIndex : null;
	const manual = index === 0;
	const bank = index ? Math.ceil(index / 2) : null;
	const channel = index ? (index % 2 === 1 ? "A" : "B") : manual ? "M" : null;

	let state: { text: string; edited: boolean };
	if (!connected) state = { text: "Not connected", edited: false };
	else if (index === null) state = { text: "Reading…", edited: false };
	else if (current?.kind === "library") {
		const name = shownSound(entryOf(current))?.name ?? "";
		state = { text: `Library: ${name}. Not saved on the amp.`, edited: true };
	} else if (manual) state = { text: "The amp's own knobs", edited: false };
	else if (current?.kind === "slot" && isEdited(entryOf(current))) {
		state = { text: "Changed, not saved", edited: true };
	} else state = { text: "Saved", edited: false };

	const label = !connected
		? "Not connected"
		: manual
			? "Manual"
			: bank
				? `Bank ${bank}, channel ${channel}`
				: "Not known yet";

	return (
		<section
			id="readout"
			class="readout"
			aria-label={`On the amp: ${label}. ${state.text}`}
			aria-live="polite"
		>
			<span class="cap">On the amp</span>
			<div class="lcd" aria-hidden="true">
				{bank && <span class="bank">{bank}</span>}
				<span class={`ch ch-${(channel ?? "none").toLowerCase()}`}>{channel ?? "–"}</span>
			</div>
			<span class={`rstate${state.edited ? " edited" : ""}`}>{state.text}</span>
		</section>
	);
}
