// The way in, while this page has no amp: two halves. Connect an amp to this device by USB, or pair
// with a computer that has one, to use this device as its remote. It shows after the welcome, on each
// visit until something is connected, and again from the header's Connect button.

import { type AmpInfo, TESTED } from "cata-core";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { remote } from "../device.ts";
import { Icon } from "./Icon.tsx";
import { JoinForm } from "./Pair.tsx";
import { connectOrRead, useUi } from "./store.ts";
import { welcomeShowing } from "./Welcome.tsx";

// After the welcome, if that is showing; at once otherwise.
let open = !remote && !welcomeShowing();
const listeners = new Set<() => void>();

function set(next: boolean): void {
	open = next;
	for (const listener of listeners) listener();
}

window.addEventListener("cata:welcome-closed", () => {
	if (!remote) set(true);
});

export const openStart = () => set(true);
export const closeStart = () => set(false);

const hasMidi = () => "requestMIDIAccess" in navigator;

function Half(props: { icon: "amp" | "phone"; title: string; children: ComponentChildren }) {
	return (
		<section class="half" aria-label={props.title}>
			<div class="halfhead">
				<span class="halficon">
					<Icon name={props.icon} size={28} />
				</span>
				<h3>{props.title}</h3>
			</div>
			{props.children}
		</section>
	);
}

/** One amp in the list: a live dot, its name, and what it said about itself. */
function AmpRow(props: { name: string; info: AmpInfo | null | undefined }) {
	const { info } = props;
	return (
		<>
			<span class="dot on pulse" aria-hidden="true" />
			<b class="aname">{props.name}</b>
			<span class="afw">
				{info === undefined
					? "Asking…"
					: info === null
						? "No answer. Is Catalyst Edit open?"
						: info.model
							? `Firmware ${info.firmware ?? "unknown"}`
							: `Not a ${TESTED.model}?`}
			</span>
			{info?.tested && <span class="tag ok">Tested</span>}
			{info && !info.tested && <span class="tag warn">Not tested</span>}
		</>
	);
}

/** Connect an amp on this device: the amps the browser sees, as a short list, then one button. */
function ConnectHalf() {
	const { snap, amps, ampInfo } = useUi();
	const { state, message } = snap.midi;
	const connecting = state === "connecting";
	const [picked, setPicked] = useState<string | null>(null);
	const chosen = amps?.find((amp) => amp.id === picked) ?? amps?.[0];
	const index = chosen && amps ? amps.indexOf(chosen) : -1;
	const name = chosen ? `${chosen.name}${amps && amps.length > 1 ? ` (${index + 1})` : ""}` : "";
	const info = chosen ? ampInfo[chosen.id] : undefined;

	let list: ComponentChildren;
	let button: ComponentChildren;
	if (!hasMidi()) {
		list = <p class="warn">This browser cannot use MIDI. Use Chrome or Edge, or pair with a computer.</p>;
	} else if (amps === null) {
		list = <p class="hint">The browser asks to allow MIDI devices. Select “Allow”.</p>;
		button = (
			<button class="apply big" type="button" disabled={connecting} onClick={() => void connectOrRead()}>
				{connecting ? "Connecting…" : "Connect"}
			</button>
		);
	} else {
		list = (
			<fieldset class="amplist">
				<legend class="listcap">
					{amps.length > 1 ? `${amps.length} amps found` : amps.length === 1 ? "Amp found" : "Amps"}
				</legend>
				{amps.length === 0 ? (
					<div class="arow searching">
						<span class="dot" aria-hidden="true" />
						<span class="afw">Looking for the amp…</span>
					</div>
				) : amps.length === 1 && amps[0] ? (
					<div class="arow">
						<AmpRow name={amps[0].name} info={ampInfo[amps[0].id]} />
					</div>
				) : (
					amps.map((amp, i) => (
						<button
							key={amp.id}
							type="button"
							aria-pressed={amp === chosen}
							class={`arow pick${amp === chosen ? " chosen" : ""}`}
							onClick={() => setPicked(amp.id)}
						>
							<AmpRow name={`${amp.name} (${i + 1})`} info={ampInfo[amp.id]} />
						</button>
					))
				)}
			</fieldset>
		);
		button = (
			<button
				class="apply big"
				type="button"
				disabled={connecting || !chosen}
				onClick={() => chosen && void connectOrRead(chosen.id)}
			>
				{connecting ? "Connecting…" : chosen ? `Connect to ${name}` : "No amp found"}
			</button>
		);
	}
	return (
		<Half icon="amp" title="Connect the amp">
			<ol class="steps">
				<li>Connect the amp to this device with a USB cable.</li>
				<li>Turn the amp on.</li>
				<li>Close Catalyst Edit.</li>
			</ol>
			<div class="halfend">
				{list}
				{info && !info.tested && (
					<p class="warn small">
						Tested only on a {TESTED.model} with firmware {TESTED.firmware}. Some values can be wrong. Export
						your presets first.
					</p>
				)}
				{message && state !== "connecting" && <p class="warn small">{message}</p>}
				{button}
			</div>
		</Half>
	);
}
export function Start() {
	const [, redraw] = useState(0);
	const { snap } = useUi();
	const connected = snap.midi.state === "connected";
	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		return () => void listeners.delete(listener);
	}, []);
	// Once the amp is connected there is nothing to choose.
	useEffect(() => {
		if (connected && open) set(false);
	}, [connected]);
	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") set(false);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	});
	if (!open || remote || connected) return null;
	return (
		<div class="modal start">
			<div class="sheet startsheet" role="dialog" aria-modal="true" aria-labelledby="start-title">
				<header>
					<h2 id="start-title">
						<img src="/icon.svg" alt="" width="34" height="34" />
						How do you want to start?
					</h2>
				</header>
				<div class="halves">
					<ConnectHalf />
					<div class="or" aria-hidden="true">
						<span>or</span>
					</div>
					<Half icon="phone" title="Pair with a computer">
						<ol class="steps">
							<li>Connect both devices to the same Wi-Fi. Turn off any VPN.</li>
							<li>On the computer with the amp, open Cata and select “Pair a phone”.</li>
							<li>Scan the code, or type the 6 digits below.</li>
						</ol>
						<div class="halfend">
							<JoinForm intro={false} />
						</div>
					</Half>
				</div>
				<div class="startfoot">
					<button class="linkbtn" type="button" onClick={() => set(false)}>
						Look around first
					</button>
				</div>
			</div>
		</div>
	);
}
