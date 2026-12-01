// The first thing a new visitor sees: what this is, what it is not, and what to know before touching
// the amp. "Don't show this again" keeps it closed in this browser; the footer opens it again.

import { TESTED } from "cata-core";
import { useEffect, useState } from "preact/hooks";
import { remote } from "../device.ts";
import { Icon } from "./Icon.tsx";

const SEEN_KEY = "cata.welcome.seen";

function seen(): boolean {
	try {
		return localStorage.getItem(SEEN_KEY) === "1";
	} catch {
		return false;
	}
}

let open = !seen() && !remote; // a phone paired from a link goes straight to its job
const listeners = new Set<() => void>();

export function showWelcome(): void {
	open = true;
	for (const listener of listeners) listener();
}

/** Is the welcome showing? The start sheet waits for it. */
export const welcomeShowing = () => open;

function close(keepClosed: boolean): void {
	open = false;
	window.dispatchEvent(new Event("cata:welcome-closed"));
	try {
		if (keepClosed) localStorage.setItem(SEEN_KEY, "1");
	} catch {
		// then it shows again next time
	}
	for (const listener of listeners) listener();
}

export function Welcome() {
	const [, redraw] = useState(0);
	const [never, setNever] = useState(seen());
	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		return () => void listeners.delete(listener);
	}, []);
	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") close(never);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	});
	if (!open) return null;
	return (
		<div class="modal welcome">
			<div class="sheet welcomesheet" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
				<header>
					<h2 id="welcome-title">
						<img src="/icon.svg" alt="" width="40" height="40" />
						Welcome to Cata
					</h2>
				</header>
				<div class="savebody">
					<p class="lead">
						Edit your Line 6 Catalyst 60 in this browser. Connect the amp with a USB cable to see and change
						every knob, effect and preset.
					</p>
					<ul class="welcome-list">
						<li>
							<Icon name="preset" />
							<span>
								<b>Unofficial.</b> Line 6 and Yamaha Guitar Group did not make this app and do not support it.
								Line 6 and Catalyst are their trademarks.
							</span>
						</li>
						<li>
							<Icon name="amp" />
							<span>
								<b>
									Tested only on a {TESTED.model} with firmware {TESTED.firmware}.
								</b>{" "}
								On other amps or firmware, some values can be wrong. The app tells you when this applies.
							</span>
						</li>
						<li>
							<Icon name="save" />
							<span>
								<b>Use at your own risk.</b> The app changes and saves presets on your amp. First, make a
								copy: open Presets and select “Export all”.
							</span>
						</li>
						<li>
							<Icon name="read" />
							<span>
								<b>One editor at a time.</b> Close Catalyst Edit before you connect. Disconnect here before
								you open Catalyst Edit.
							</span>
						</li>
						<li>
							<Icon name="sliders" />
							<span>
								<b>Knobs.</b> Drag up or right to turn up. Drag down or left to turn down. On a touch screen,
								hold the knob first. Tap a value to type it.
							</span>
						</li>
						<li>
							<Icon name="phone" />
							<span>
								<b>Use your phone as a remote.</b> On the computer with the amp, select “Pair a phone”. Scan
								the code with the phone. Both must be on the same Wi-Fi, with no VPN.
							</span>
						</li>
					</ul>
					<div class="welcome-foot">
						<label class="check">
							<input type="checkbox" checked={never} onChange={(e) => setNever(e.currentTarget.checked)} />
							Don't show this again
						</label>
						<button class="apply" type="button" onClick={() => close(never)}>
							Got it
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
