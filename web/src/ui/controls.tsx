// The controls other than knobs: switches, option groups, and the buttons that open a list.

import type { Slot } from "cata-core";
import { fullLabel, SECTION, spec, tip } from "./describe.ts";
import { Icon } from "./Icon.tsx";
import { type Key, savedValue, setValue, update, useUi, valueAt } from "./store.ts";

const checked = (value: unknown) => (value === undefined ? "mixed" : Boolean(value));

/** An on/off switch. */
export function Toggle({ k, label }: { k: Key; label?: string }) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	return (
		<button
			class={`tog${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			role="switch"
			data-key={k}
			data-tip={tip(snap, k)}
			aria-checked={checked(value)}
			aria-label={fullLabel(snap, k)}
			onClick={() => setValue(k, !value)}
		>
			<span class="tl">{label ?? spec(snap, k).label}</span>
			<span class="track" aria-hidden="true">
				<span class="thumb" />
			</span>
		</button>
	);
}

/** More options than fit in a row: a button that shows the chosen one and opens the whole list. */
const LONG_LIST = 8;

/** A few options side by side (`segmented`), a row of chips when there are more, or a list to open. */
export function Options({
	k,
	options,
	segmented,
}: {
	k: Key;
	options: readonly string[];
	segmented: boolean;
}) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	if (options.length > LONG_LIST) {
		const label = spec(snap, k).label;
		return (
			<button
				class={`pick${savedValue(ui, k) === undefined ? "" : " changed"}`}
				type="button"
				data-key={k}
				data-tip={tip(snap, k)}
				aria-haspopup="dialog"
				aria-label={`${fullLabel(snap, k)}: ${options[Number(value)] ?? "not known"}. Change.`}
				onClick={() => update({ picker: { key: k, options, label } })}
			>
				<span class="cap">{label}</span>
				<b>{options[Number(value)] ?? "?"}</b>
				<span class="caret" aria-hidden="true">
					▸
				</span>
			</button>
		);
	}
	return (
		<div class="field" data-tip={tip(snap, k)}>
			<span class="cap">{spec(snap, k).label}</span>
			<div
				class={`${segmented ? "seg" : "chips"}${savedValue(ui, k) === undefined ? "" : " changed"}`}
				role="group"
				aria-label={fullLabel(snap, k)}
			>
				{options.map((text, index) => (
					<button
						key={text}
						class={segmented ? undefined : "chip"}
						type="button"
						aria-pressed={index === value}
						onClick={() => setValue(k, index)}
					>
						{text}
					</button>
				))}
			</div>
		</div>
	);
}

/** Shows the chosen cabinet or mic; opens the full list. */
export function PickerButton({
	k,
	options,
	label,
}: {
	k: "cabinet" | "mic";
	options: readonly string[];
	label: string;
}) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	return (
		<button
			class={`pick${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			data-key={k}
			data-tip={tip(snap, k)}
			aria-haspopup="dialog"
			aria-label={`${fullLabel(snap, k)}: ${value ?? "not known"}. Change.`}
			onClick={() => update({ picker: { key: k, options, label } })}
		>
			<Icon name={k === "mic" ? "mic" : "cab"} />
			<span class="cap">{label}</span>
			<b>{value === undefined ? "?" : String(value)}</b>
			<span class="caret" aria-hidden="true">
				▸
			</span>
		</button>
	);
}

/** Where the effect sits: one button that swaps it to the other side of the amp. */
export function Route({ slot }: { slot: Slot }) {
	const ui = useUi();
	const { snap } = ui;
	const k = slot === "fx1" ? "fx1Post" : "fx2Post";
	const post = valueAt(snap, k);
	const where = post === undefined ? "at an unknown position" : post ? "after the amp" : "before the amp";
	return (
		<button
			class={`route${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			data-key={k}
			data-tip={tip(snap, k)}
			aria-label={`${SECTION[slot]} is ${where}. Tap to swap.`}
			onClick={() => setValue(k, !post)}
		>
			<span class="swap" aria-hidden="true">
				⇄
			</span>
			<span class="rl">{post === undefined ? "position ?" : post ? "after amp" : "before amp"}</span>
		</button>
	);
}

/** On/off as a big button: filled in the section's colour while on. */
export function Power({ k }: { k: Key }) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	return (
		<button
			class={`power${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			role="switch"
			data-key={k}
			aria-checked={checked(value)}
			aria-label={fullLabel(snap, k)}
			onClick={() => setValue(k, !value)}
		>
			<Icon name="power" size={20} />
			<span>{value === undefined ? "?" : value ? "On" : "Off"}</span>
		</button>
	);
}

/** Before or after the amp, both shown, the current one picked. */
export function Position({ slot }: { slot: Slot }) {
	const ui = useUi();
	const { snap } = ui;
	const k = slot === "fx1" ? "fx1Post" : "fx2Post";
	const post = valueAt(snap, k);
	const changed = savedValue(ui, k) !== undefined;
	return (
		<div class={`position${changed ? " changed" : ""}`} role="group" aria-label={`${SECTION[slot]} position`}>
			{[false, true].map((after) => (
				<button
					key={String(after)}
					type="button"
					aria-pressed={post === after}
					onClick={() => setValue(k, after)}
				>
					{after ? "After amp" : "Before amp"}
				</button>
			))}
		</div>
	);
}

/** On/off as a footswitch with a light, like the pedal it stands for. */
export function Stomp({ k }: { k: Key }) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	return (
		<div class="stompwrap">
			<button
				class={`stomp${savedValue(ui, k) === undefined ? "" : " changed"}`}
				type="button"
				role="switch"
				data-key={k}
				data-tip={tip(snap, k)}
				aria-checked={checked(value)}
				aria-label={fullLabel(snap, k)}
				onClick={() => setValue(k, !value)}
			>
				<span class="led" aria-hidden="true" />
				<span class="foot" aria-hidden="true" />
				<span class="st">{value === undefined ? "?" : value ? "On" : "Off"}</span>
			</button>
		</div>
	);
}
