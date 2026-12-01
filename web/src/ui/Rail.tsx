// On a phone: the signal chain as a row along the bottom, next to the channel. One stop per part, in
// the order the guitar's signal goes through them; the page on screen is lit, and a tap goes there.

import type { Slot } from "cata-core";
import { useEffect, useState } from "preact/hooks";
import { effectNamed, modelKey, SECTION } from "./describe.ts";
import { CATEGORY_CLASS, Icon, type IconName } from "./Icon.tsx";
import { useUi, valueAt } from "./store.ts";

/** The kind of effect in one short word. */
const SHORT: Record<string, string> = {
	Delay: "Delay",
	Modulation: "Mod",
	"Pitch/Filter": "Pitch",
	Reverb: "Reverb",
};

interface Stop {
	id: string;
	/** One short word under the stop. */
	short: string;
	label: string;
	icon: IconName;
	kind?: string;
	off: boolean;
}

function jump(id: string): void {
	const card = document.getElementById(`card-${id}`);
	const pages = document.getElementById("cards");
	if (!card || !pages) return;
	if (pages.scrollWidth > pages.clientWidth) {
		// pages side by side (a phone): slide sideways to the page, and nothing else
		const left = card.getBoundingClientRect().left - pages.getBoundingClientRect().left + pages.scrollLeft;
		pages.scrollTo({ left, behavior: "smooth" });
	} else {
		card.scrollIntoView({ behavior: "smooth", block: "start" });
	}
}

/** The card that takes up the top part of the screen, as the reader scrolls. */
function useCardInView(ids: readonly string[]): string | null {
	const [inView, setInView] = useState<string | null>(null);
	const key = ids.join(",");
	useEffect(() => {
		const seen = new Map<string, number>();
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) seen.set(entry.target.id.slice(5), entry.intersectionRatio);
				let best: string | null = null;
				for (const [id, ratio] of seen) if (ratio > 0 && (!best || ratio > (seen.get(best) ?? 0))) best = id;
				setInView(best);
			},
			// only the upper part of the screen counts, so the card being read wins over the next one
			{ rootMargin: "0px 0px -45% 0px", threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] },
		);
		for (const id of key.split(",")) {
			const card = document.getElementById(`card-${id}`);
			if (card) observer.observe(card);
		}
		return () => observer.disconnect();
	}, [key]);
	return inView;
}

export function Rail() {
	const { snap } = useUi();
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
	const inView = useCardInView(stops.map((stop) => stop.id));

	return (
		<nav id="rail" class="rail" aria-label="Signal chain" data-needs-amp>
			<span class="rail-end" aria-hidden="true">
				<Icon name="guitar" size={15} />
			</span>
			{stops.map((stop) => (
				<button
					key={stop.id}
					type="button"
					class={`stop ${stop.kind ?? ""}${stop.off ? " off" : ""}${stop.id === inView ? " here" : ""}`}
					aria-label={`${stop.label}${stop.off ? " (off)" : ""}. Show controls.`}
					aria-current={stop.id === inView ? "location" : undefined}
					onClick={() => jump(stop.id)}
				>
					<span class="dot">
						<Icon name={stop.icon} size={15} />
					</span>
					<span class="word">{stop.short}</span>
				</button>
			))}
			<span class="rail-end" aria-hidden="true">
				<Icon name="speaker" size={15} />
			</span>
		</nav>
	);
}
