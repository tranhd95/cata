// The cards: amp, the two effects, noise gate, output. Each shows the main controls of one part of the
// signal chain and its advanced settings.

import { catalyst60, type Slot } from "cata-core";
import type { ComponentChildren } from "preact";
import type { Section } from "../device.ts";
import { Options, PickerButton, Route, Stomp, Toggle } from "./controls.tsx";
import { effectNamed, modelKey, SECTION, settingList } from "./describe.ts";
import { CATEGORY_CLASS, Icon, type IconName } from "./Icon.tsx";
import { Knob } from "./Knob.tsx";
import { type Key, setValue, update, useUi, valueAt } from "./store.ts";
import { TIPS } from "./tips.ts";

const CATEGORIES = [...new Set(catalyst60.effects.map((effect) => effect.category))];

function Card(props: {
	id: string;
	kind?: string;
	icon: IconName;
	title: string;
	header?: ComponentChildren;
	children: ComponentChildren;
}) {
	return (
		<section class={`card ${props.kind ?? ""}`} id={`card-${props.id}`} aria-label={props.title}>
			<header>
				<h2>
					<Icon name={props.icon} />
					{props.title}
				</h2>
				{props.header}
			</header>
			{props.children}
		</section>
	);
}

/** The advanced settings of a section, by kind: knobs, option groups, switches. */
function useSettings(section: Section) {
	const { snap } = useUi();
	const list = settingList(snap, section);
	const key = (name: string): Key => `${section}/${name}`;
	return {
		knobs: list.filter((s) => s.kind === "number").map((s) => <Knob key={s.name} k={key(s.name)} />),
		options: [
			...list
				.filter((s) => s.kind === "choice")
				.map((s) => (
					<Options
						key={s.name}
						k={key(s.name)}
						options={s.options ?? []}
						segmented={(s.options?.length ?? 0) <= 4}
					/>
				)),
			...list.filter((s) => s.kind === "bool").map((s) => <Toggle key={s.name} k={key(s.name)} />),
		],
	};
}

/**
 * All twelve amps as one grid: the model's name, with the kind of sound underneath. (The amp itself
 * spreads them over six selector positions in two banks; here that split would only be noise.)
 */
function AmpPicker() {
	const { snap } = useUi();
	const value = valueAt(snap, "amp");
	return (
		<div class="picker">
			{value === undefined && <span class="note">Amp not known yet</span>}
			<div class="chips amps" role="group" aria-label="Amp">
				{catalyst60.amps.map((amp) => (
					<button
						key={amp.name}
						class="chip"
						type="button"
						aria-pressed={amp.name === value}
						data-tip={TIPS.amps[amp.name]}
						onClick={() => setValue("amp", amp.name)}
					>
						{amp.model}
						<small>{amp.name.replace(" 2", "")}</small>
					</button>
				))}
			</div>
		</div>
	);
}

/** The effect models, a category at a time. The two slots cannot hold the same category. */
function ModelPicker({ slot }: { slot: Slot }) {
	const { snap, browse } = useUi();
	const value = valueAt(snap, modelKey(slot));
	const taken = effectNamed(valueAt(snap, modelKey(slot === "fx1" ? "fx2" : "fx1")))?.category;
	const browsing = browse[slot];
	const category =
		browsing && browsing !== taken
			? browsing
			: (effectNamed(value)?.category ?? CATEGORIES.find((c) => c !== taken));
	return (
		<div class="picker">
			<div class="tabs" role="tablist" aria-label={`${SECTION[slot]} category`}>
				{CATEGORIES.map((c) => (
					<button
						key={c}
						type="button"
						role="tab"
						class={`tab ${CATEGORY_CLASS[c] ?? ""}`}
						aria-selected={c === category}
						disabled={c === taken}
						data-tip={
							c === taken
								? "Used by the other effect slot. The two effects must be of different types."
								: TIPS.cats[c]
						}
						onClick={() => update({ browse: { ...browse, [slot]: c } })}
					>
						<Icon name={CATEGORY_CLASS[c] ?? "sliders"} size={14} />
						{c}
					</button>
				))}
			</div>
			{value === undefined && <span class="note">Model not known yet</span>}
			<div class="chips" role="group" aria-label={`${SECTION[slot]} model`}>
				{catalyst60.effects
					.filter((effect) => effect.category === category)
					.map((effect) => (
						<button
							key={effect.name}
							class="chip"
							type="button"
							aria-pressed={effect.name === value}
							data-tip={TIPS.models[effect.name]}
							onClick={() => {
								const { [slot]: _, ...rest } = browse;
								update({ browse: rest });
								setValue(modelKey(slot), effect.name);
							}}
						>
							{effect.name}
						</button>
					))}
			</div>
		</div>
	);
}

function EffectCard({ slot }: { slot: Slot }) {
	const { snap } = useUi();
	const { knobs, options } = useSettings(slot);
	const category = CATEGORY_CLASS[effectNamed(valueAt(snap, modelKey(slot)))?.category ?? ""];
	return (
		<Card id={slot} kind={`fx ${category ?? ""}`} icon={category ?? "sliders"} title={SECTION[slot]}>
			<Route slot={slot} />
			<ModelPicker slot={slot} />
			<div class="knobs big main">
				<Knob k={`${slot}Amount`} />
			</div>
			{knobs.length > 0 && <div class="knobs">{knobs}</div>}
			{options.length > 0 && (
				<div class="sub opts">
					<h3>
						<Icon name="sliders" size={14} />
						Options
					</h3>
					<div class="row">{options}</div>
				</div>
			)}
			<Stomp k={`${slot}On`} />
		</Card>
	);
}

export function Cards() {
	const amp = useSettings("amp");
	const global = useSettings("global");
	return (
		<main id="cards" class="cards" data-needs-amp>
			<Card id="amp" kind="amp" icon="amp" title="Amp">
				<div class="mainpanel">
					<AmpPicker />
					<div class="knobs big">
						<Knob k="gain" />
						<Knob k="bass" />
						<Knob k="mid" />
						<Knob k="treble" />
						<Knob k="presence" />
						<Knob k="channelVolume" />
					</div>
				</div>
				<div class="subpanels">
					<div class="sub">
						<h3>
							<Icon name="boost" size={14} />
							Boost
						</h3>
						<div class="row">
							<Knob k="boostLevel" />
							<Toggle k="boostOn" label="On" />
						</div>
					</div>
					<div class="sub">
						<h3>
							<Icon name="sliders" size={14} />
							Advanced
						</h3>
						<div class="row">
							{amp.knobs}
							{amp.options}
						</div>
					</div>
				</div>
			</Card>
			<EffectCard slot="fx1" />
			<EffectCard slot="fx2" />
			<Card id="gate" icon="gate" title="Noise gate" header={<Toggle k="gateOn" label="On" />}>
				<div class="knobs">
					<Knob k="gateThreshold" />
					<Knob k="gateDecay" />
				</div>
			</Card>
			<Card id="out" kind="half" icon="out" title="Output and global">
				<div class="row">
					<PickerButton k="cabinet" options={catalyst60.cabinets} label="Cabinet" />
					<PickerButton k="mic" options={catalyst60.mics} label="Mic" />
				</div>
				<p class="note">Cabinet and mic shape the direct out, headphones and USB signal, not the speaker.</p>
				<div class="sub">
					<h3>
						<Icon name="sliders" size={14} />
						Global
					</h3>
					<div class="row">
						{global.knobs}
						{global.options}
						<Toggle k="fxLoop" />
					</div>
				</div>
			</Card>
		</main>
	);
}
