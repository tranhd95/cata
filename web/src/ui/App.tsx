import { TESTED } from "cata-core";
import { useEffect } from "preact/hooks";
import { Cards } from "./Cards.tsx";
import { Chain } from "./Chain.tsx";
import { Dialogs } from "./dialogs.tsx";
import { Icon } from "./Icon.tsx";
import { PresetsButton, Sidebar } from "./Presets.tsx";
import { Readout } from "./Readout.tsx";
import { connectOrRead, disconnect, isNarrow, setSide, setSideWidth, untested, useUi } from "./store.ts";

/** The edge of the sidebar: drag it to make the sidebar wider or narrower. */
function SideGrip() {
	const onPointerDown = (event: PointerEvent) => {
		const grip = event.currentTarget as HTMLElement;
		grip.setPointerCapture(event.pointerId);
		const move = (e: PointerEvent) => setSideWidth(e.clientX);
		const end = (e: PointerEvent) => {
			setSideWidth(e.clientX, true);
			grip.removeEventListener("pointermove", move);
			grip.removeEventListener("pointerup", end);
			grip.removeEventListener("pointercancel", end);
		};
		grip.addEventListener("pointermove", move);
		grip.addEventListener("pointerup", end);
		grip.addEventListener("pointercancel", end);
	};
	const onKeyDown = (event: KeyboardEvent) => {
		const step = event.key === "ArrowLeft" ? -16 : event.key === "ArrowRight" ? 16 : 0;
		if (!step) return;
		const width = Number.parseInt(
			getComputedStyle(document.documentElement).getPropertyValue("--side-w"),
			10,
		);
		setSideWidth((width || 340) + step, true);
	};
	return (
		<div
			id="side-grip"
			role="separator"
			aria-orientation="vertical"
			aria-label="Sidebar width"
			aria-valuenow={0}
			tabIndex={0}
			onPointerDown={onPointerDown}
			onKeyDown={onKeyDown}
		/>
	);
}

function Status() {
	const { midi } = useUi().snap;
	if (midi.state === "connected") {
		return (
			<span id="status" class="pill ok" title={midi.port ?? ""}>
				Connected
			</span>
		);
	}
	if (midi.state === "connecting") {
		return (
			<span id="status" class="pill">
				Connecting…
			</span>
		);
	}
	return (
		<span id="status" class={midi.message ? "pill bad" : "pill"}>
			{midi.message ?? "Not connected"}
		</span>
	);
}

export function App() {
	const { snap, toast, sideOpen, reading } = useUi();
	const { state } = snap.midi;
	const risk = untested(snap);

	// The page's own layout follows two facts: is the amp connected, and is the sidebar open.
	useEffect(() => {
		const offline = state !== "connected";
		document.body.classList.toggle("offline", offline);
		// Without an amp there is nothing these can do, so they do not take clicks or the keyboard.
		for (const part of document.querySelectorAll<HTMLElement>("[data-needs-amp]")) part.inert = offline;
		document.body.classList.toggle("side-open", sideOpen);
	}, [state, sideOpen]);

	// On a narrow screen the open sidebar covers the page: a tap outside it, or Escape, closes it.
	useEffect(() => {
		if (!sideOpen) return;
		const inside = (target: EventTarget | null) =>
			target instanceof Element && target.closest("#side, #presets, #modal") !== null;
		const onClick = (event: MouseEvent) => {
			if (isNarrow() && !inside(event.target)) setSide(false);
		};
		const onKey = (event: KeyboardEvent) => {
			if (isNarrow() && event.key === "Escape") setSide(false);
		};
		document.addEventListener("click", onClick);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("click", onClick);
			document.removeEventListener("keydown", onKey);
		};
	}, [sideOpen]);

	return (
		<>
			<Sidebar />
			<SideGrip />
			<div class="topgrid">
				<Readout />
				<div class="topmain">
					<header class="top">
						<div class="brand">
							<PresetsButton />
							<h1>Cata</h1>
							<Status />
						</div>
						<div class="top-right">
							{state === "connected" && (
								<button
									id="disconnect"
									class="btn"
									type="button"
									data-tip="Lets go of the amp. Do this before you open Catalyst Edit: the amp serves one editor at a time."
									onClick={disconnect}
								>
									Disconnect
								</button>
							)}
							<button
								id="read"
								class="btn"
								type="button"
								disabled={state === "connecting"}
								onClick={connectOrRead}
							>
								<Icon name="read" />
								<span id="read-t">
									{reading
										? "Reading…"
										: state === "connected"
											? "Read from amp"
											: state === "connecting"
												? "Connecting…"
												: "Connect to the amp"}
								</span>
							</button>
						</div>
					</header>
					<Chain />
				</div>
			</div>

			<div id="toast" class={`toast ${toast?.kind ?? "ok"}`} role="status" hidden={!toast}>
				{toast?.text}
			</div>

			{risk && (
				<div id="untested" class="toast bad" role="alert">
					{risk} Controls may show or set the wrong thing; take care with saving and importing.
				</div>
			)}

			<Cards />
			<Dialogs />

			<footer class="foot">
				The panel follows the amp: knobs turned on the amp show up here, and changes here go to the amp at
				once. Drag a knob sideways (or up and down with a mouse); tap its value to type a number. To keep a
				sound, use “Save current sound…”, or hold CH A or CH B on the amp for two seconds.
				<span class="legal">
					Tested only on a {TESTED.model} with firmware {TESTED.firmware}. An unofficial editor for the Line 6
					Catalyst 60. Not affiliated with Line 6 or Yamaha Guitar Group. Runs in this tab over Web MIDI. The
					amp serves one editor at a time: close Catalyst Edit before you connect here, and disconnect here
					before you open it.
				</span>
			</footer>
		</>
	);
}
