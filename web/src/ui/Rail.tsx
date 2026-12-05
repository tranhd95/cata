// On a phone: the signal chain along the bottom, right in the thumb zone. One tap switches directly to
// any section (no horizontal swipe fighting with knob drags, and always navigable even offline).

import type { Slot } from "cata-core";
import { effectNamed, modelKey, SECTION } from "./describe.ts";
import { CATEGORY_CLASS, Icon, type IconName } from "./Icon.tsx";
import { type PhonePage, setPhonePage, useUi, valueAt } from "./store.ts";

const SHORT: Record<string, string> = {
	Delay: "Delay",
	Modulation: "Mod",
	"Pitch/Filter": "Pitch",
	Reverb: "Reverb",
};

interface Stop {
	id: PhonePage;
	short: string;
	label: string;
	icon: IconName;
	kind?: string;
	off: boolean;
}

export function Rail() {
	const { snap, phonePage } = useUi();
	const effect = (slot: Slot): Stop => {
		const category = CATEGORY_CLASS[effectNamed(valueAt(snap, modelKey(slot)))?.category ?? ""];
		const kindOf = effectNamed(valueAt(snap, modelKey(slot)))?.category ?? "";
		return {
			id: slot,
			short: SHORT[kindOf] ?? (slot === "fx1" ? "FX 1" : "FX 2"),
			label: `${SECTION[slot]}: ${String(valueAt(snap, modelKey(slot)) ?? "not known")}`,
			icon: category ?? "sliders",
			kind: `fx ${category ?? ""}`,
			off: valueAt(snap, `${slot}On`) === false,
		};
	};
	const slots = ["fx1", "fx2"] as const;
	const stops: Stop[] = [
		{ id: "gate", short: "Gate", label: "Noise gate", icon: "gate", off: valueAt(snap, "gateOn") === false },
		...slots.filter((slot) => valueAt(snap, `${slot}Post`) === false).map(effect),
		{
			id: "amp",
			short: "Amp",
			label: `Amp: ${String(valueAt(snap, "amp") ?? "not known")}`,
			icon: "amp",
			kind: "amp",
			off: false,
		},
		...slots.filter((slot) => valueAt(snap, `${slot}Post`) !== false).map(effect),
		{ id: "out", short: "Out", label: "Output and global", icon: "out", off: false },
	];

	return (
		<nav id="rail" class="rail" aria-label="Signal chain">
			{stops.map((stop) => {
				const active = stop.id === phonePage;
				return (
					<button
						key={stop.id}
						type="button"
						class={`stop ${stop.kind ?? ""}${stop.off ? " off" : ""}${active ? " here" : ""}`}
						aria-label={`${stop.label}${stop.off ? " (off)" : ""}. Show controls.`}
						aria-current={active ? "page" : undefined}
						onClick={() => {
							setPhonePage(stop.id);
							window.scrollTo({ top: 0, behavior: "instant" });
						}}
					>
						<span class="dot">
							<Icon name={stop.icon} size={16} />
						</span>
						<span class="word">{stop.short}</span>
					</button>
				);
			})}
		</nav>
	);
}
