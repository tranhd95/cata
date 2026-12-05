// The signal chain along the top: a single compact row of bordered nodes joined by connectors
// (Gate ─ Amp ─ FX1 ─ FX2), with Direct Out branched in parallel on the right.

import { catalyst60, type Slot } from "cata-core";
import type { ComponentChildren } from "preact";
import { effectNamed, fmt, modelKey, SECTION } from "./describe.ts";
import { CATEGORY_CLASS, Icon, type IconName } from "./Icon.tsx";
import { type Key, type PhonePage, setPhonePage, useUi, valueAt } from "./store.ts";

function jump(id: PhonePage): void {
	setPhonePage(id);
	const card = document.getElementById(`card-${id}`);
	if (!card) return;
	card.scrollIntoView({ behavior: "smooth", block: "start" });
	card.classList.remove("flash");
	void card.offsetWidth;
	card.classList.add("flash");
}

function Node(props: {
	kind?: string;
	icon: IconName;
	target: PhonePage;
	title: string;
	value: ComponentChildren;
	detail?: string | undefined;
	off: boolean;
}) {
	return (
		<button
			type="button"
			class={`cnode ${props.kind ?? ""}${props.off ? " off" : ""}`}
			onClick={() => jump(props.target)}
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
				<span class="parallel" aria-hidden="true" title="Parallel direct output">
					∥
				</span>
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
