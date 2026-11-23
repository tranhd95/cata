// The signal chain along the top: guitar to speaker, with each block showing its state. A click on a
// block scrolls to its card.

import { catalyst60, type Slot } from "cata-core";
import type { ComponentChildren } from "preact";
import { effectNamed, fmt, modelKey, SECTION, spec } from "./describe.ts";
import { CATEGORY_CLASS, Icon, type IconName } from "./Icon.tsx";
import { type Key, useUi, valueAt } from "./store.ts";

function jump(id: string): void {
	const card = document.getElementById(`card-${id}`);
	if (!card) return;
	card.scrollIntoView({ behavior: "smooth", block: "start" });
	card.classList.remove("flash");
	void card.offsetWidth; // restart the animation
	card.classList.add("flash");
}

function Block(props: {
	kind?: string;
	icon: IconName;
	target: string;
	title: string;
	value: ComponentChildren;
	sub: string;
	off: boolean;
}) {
	return (
		<button
			type="button"
			class={`blk ${props.kind ?? ""}${props.off ? " off" : ""}`}
			onClick={() => jump(props.target)}
			aria-label={`${props.title}: ${props.value}. ${props.sub}. Show controls.`}
		>
			<span class="t">
				<Icon name={props.icon} size={13} />
				{props.title}
			</span>
			<span class="v">{props.value}</span>
			<span class="s">{props.sub}</span>
		</button>
	);
}

const End = ({ icon, title }: { icon: IconName; title: string }) => (
	<div class="blk end">
		<span class="t">
			<Icon name={icon} size={13} />
			{title}
		</span>
	</div>
);

export function Chain() {
	const { snap } = useUi();
	const value = (key: Key) => valueAt(snap, key);
	const onOff = (key: Key) => (value(key) === undefined ? "?" : value(key) ? "On" : "Off");

	const effect = (slot: Slot) => {
		const category = CATEGORY_CLASS[effectNamed(value(modelKey(slot)))?.category ?? ""];
		const amount = `${slot}Amount` as const;
		return (
			<Block
				key={slot}
				kind={`fx ${category ?? ""}`}
				icon={category ?? "sliders"}
				target={slot}
				title={SECTION[slot]}
				value={value(modelKey(slot)) ?? "?"}
				sub={`${onOff(`${slot}On`)} · ${spec(snap, amount).label.toLowerCase()} ${fmt(snap, amount)}`}
				off={value(`${slot}On`) === false}
			/>
		);
	};
	const slots = ["fx1", "fx2"] as const;
	const amp = catalyst60.amps.find((a) => a.name === value("amp"));

	const blocks = [
		<End key="guitar" icon="guitar" title="Guitar" />,
		<Block
			key="gate"
			icon="gate"
			target="gate"
			title="Gate"
			value={onOff("gateOn")}
			sub={`threshold ${fmt(snap, "gateThreshold")}`}
			off={value("gateOn") === false}
		/>,
		...slots.filter((slot) => value(`${slot}Post`) === false).map(effect),
		<Block
			key="boost"
			kind="amp"
			icon="boost"
			target="amp"
			title="Boost"
			value={onOff("boostOn")}
			sub={`level ${fmt(snap, "boostLevel")}`}
			off={value("boostOn") === false}
		/>,
		<Block
			key="amp"
			kind="amp"
			icon="amp"
			target="amp"
			title="Amp"
			value={amp?.model ?? "?"}
			sub={amp ? `${amp.name.replace(" 2", "")} · gain ${fmt(snap, "gain")}` : "amp not known"}
			off={false}
		/>,
		// an effect whose position is not known yet is drawn after the amp
		...slots.filter((slot) => value(`${slot}Post`) !== false).map(effect),
		<End key="speaker" icon="speaker" title="Speaker" />,
		<Block
			key="out"
			icon="mic"
			target="out"
			title="Direct out"
			value={`${value("cabinet") ?? "?"} · ${value("mic") ?? "?"}`}
			sub="XLR, phones, USB only"
			off={value("global/CabMicEnable") === false}
		/>,
	];

	return (
		<section id="chain" class="chain" aria-label="Signal chain" data-needs-amp>
			{blocks.flatMap((block, index) =>
				index ? [<span key={`wire-${block.key}`} class="wire" aria-hidden="true" />, block] : [block],
			)}
		</section>
	);
}
