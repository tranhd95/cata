// The signal chain along the top: a single compact row of bordered nodes joined by connectors
// (Gate ─ Amp ─ FX1 ─ FX2). Direct Out follows after a divider line: it is a parallel output, not a step in
// the series.

import { catalyst60, type Slot } from "cata-core";
import type { ComponentChildren } from "preact";
import { effectNamed, fmt, modelKey, SECTION } from "./describe.ts";
import { CATEGORY_CLASS, Icon, type IconName } from "./Icon.tsx";
import { type Key, type PhonePage, setPhonePage, useUi, valueAt } from "./store.ts";

/**
 * Call back once the page has stopped scrolling. If it does not start to scroll soon, the target was
 * already in view: call back at once.
 */
function afterScroll(done: () => void): void {
	const start = performance.now();
	let last = window.scrollY;
	let moved = false;
	let still = 0;
	const check = () => {
		const y = window.scrollY;
		if (y !== last) {
			moved = true;
			still = 0;
		} else still++;
		last = y;
		const waited = performance.now() - start;
		if ((moved && still >= 3) || (!moved && waited > 150) || waited > 1500) done();
		else requestAnimationFrame(check);
	};
	requestAnimationFrame(check);
}

/** Space between a box that the page scrolls to and the edges of the view. */
const GAP = 12;

/**
 * How far the page must scroll so that a box is easy to see between `top` and `bottom`. 0 if most of
 * it is in view already: the page then does not move. Otherwise the smallest scroll that shows all of
 * the box, or its top if it is taller than the view.
 */
export function scrollToSee(box: { top: number; bottom: number }, top: number, bottom: number): number {
	const height = box.bottom - box.top;
	const room = bottom - top;
	const seen = Math.min(box.bottom, bottom) - Math.max(box.top, top);
	if (seen >= 0.75 * Math.min(height, room)) return 0;
	if (height > room || box.top < top) return box.top - top;
	return box.bottom - bottom;
}

/**
 * Show a card, or a section of it (`part`): scroll only if it is hard to see, then mark its border where
 * the eye arrives.
 */
function jump(id: PhonePage, part?: string): void {
	setPhonePage(id);
	const card = document.getElementById(`card-${id}`);
	const target = (part && card?.querySelector<HTMLElement>(part)) || card;
	if (!target) return;
	target.classList.remove("flash");
	const bars = document.querySelector(".deck-bar")?.getBoundingClientRect().bottom ?? 0;
	const shift = scrollToSee(target.getBoundingClientRect(), bars + GAP, window.innerHeight - GAP);
	if (shift) {
		const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
		window.scrollBy({ top: shift, behavior: still ? "instant" : "smooth" });
	}
	const mark = () => {
		target.classList.remove("flash");
		void target.offsetWidth; // start the animation again if it still runs
		target.classList.add("flash");
	};
	if (shift) afterScroll(mark);
	else mark();
}

function Node(props: {
	kind?: string;
	icon: IconName;
	target: PhonePage;
	/** A section in the card of `target` to show, as a CSS selector. */
	part?: string;
	title: string;
	value: ComponentChildren;
	detail?: string | undefined;
	off: boolean;
}) {
	return (
		<button
			type="button"
			class={`cnode ${props.kind ?? ""}${props.off ? " off" : ""}`}
			onClick={() => jump(props.target, props.part)}
			aria-label={`${props.title}: ${props.value}${props.detail ? `. ${props.detail}` : ""}. Show controls.`}
		>
			<span class="cicon" aria-hidden="true">
				<Icon name={props.icon} size={15} />
			</span>
			<span class="cbody">
				<span class="ck">{props.title}</span>
				<span class="cv">{props.value}</span>
			</span>
		</button>
	);
}

export function Chain() {
	const { snap } = useUi();
	const value = (key: Key) => valueAt(snap, key);
	const onOff = (key: Key) => (value(key) === undefined ? "–" : value(key) ? "On" : "Off");

	const effect = (slot: Slot) => {
		const model = value(modelKey(slot));
		const category = CATEGORY_CLASS[effectNamed(model)?.category ?? ""];
		const isOff = value(`${slot}On`) === false;
		return (
			<Node
				key={slot}
				kind={`fx ${category ?? ""}`}
				icon={category ?? "sliders"}
				target={slot}
				title={SECTION[slot]}
				value={model ? String(model) : "–"}
				detail={`${onOff(`${slot}On`)} · ${value(`${slot}Post`) === false ? "Pre" : "Post"}`}
				off={isOff}
			/>
		);
	};

	const slots = ["fx1", "fx2"] as const;
	const amp = catalyst60.amps.find((a) => a.name === value("amp"));
	const cab = value("cabinet");
	const mic = value("mic");

	const series = [
		<Node
			key="gate"
			kind="gate"
			icon="gate"
			target="gate"
			title="Gate"
			value={value("gateOn") === true ? fmt(snap, "gateThreshold") : onOff("gateOn")}
			off={value("gateOn") === false}
		/>,
		...slots.filter((slot) => value(`${slot}Post`) === false).map(effect),
		<Node
			key="boost"
			kind="amp boost"
			icon="boost"
			target="amp"
			part=".boost-sec"
			title="Boost"
			value={value("boostOn") === true ? fmt(snap, "boostLevel") : onOff("boostOn")}
			off={value("boostOn") === false}
		/>,
		<Node
			key="amp"
			kind="amp main"
			icon="amp"
			target="amp"
			title="Amp"
			value={amp?.model ?? "–"}
			detail={amp ? `${amp.name.replace(" 2", "")} · gain ${fmt(snap, "gain")}` : undefined}
			off={false}
		/>,
		...slots.filter((slot) => value(`${slot}Post`) !== false).map(effect),
	];

	return (
		<section id="chain" class="chain" aria-label="Signal chain" data-needs-amp>
			<div class="chain-series">
				{series.flatMap((node, index) =>
					index ? [<span key={`wire-${node.key}`} class="wire" aria-hidden="true" />, node] : [node],
				)}
			</div>
			<div class="chain-branch">
				<Node
					key="out"
					kind="out"
					icon="mic"
					target="out"
					title="Direct out"
					value={cab && mic ? `${String(cab)} · ${String(mic)}` : "Cab · Mic"}
					detail="XLR, phones, USB"
					off={value("global/CabMicEnable") === false}
				/>
			</div>
		</section>
	);
}
