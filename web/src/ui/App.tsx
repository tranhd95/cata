import { TESTED } from "cata-core";
import { useEffect } from "preact/hooks";
import { remote } from "../device.ts";
import { Cards } from "./Cards.tsx";
import { Chain } from "./Chain.tsx";
import { Dialogs } from "./dialogs.tsx";
import { Icon } from "./Icon.tsx";
import { Celebration, GuestNotice, PairButton, PairDialog } from "./Pair.tsx";
import { PresetsButton, Sidebar } from "./Presets.tsx";
import { Rail } from "./Rail.tsx";
import { Readout } from "./Readout.tsx";
import { openStart, Start } from "./Start.tsx";
import { connectOrRead, disconnect, isNarrow, setSide, setSideWidth, untested, useUi } from "./store.ts";
import { showWelcome, Welcome } from "./Welcome.tsx";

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

/** Read everything from the amp again; only while connected. */
function ReadButton() {
	const { snap, reading } = useUi();
	if (snap.midi.state !== "connected") return null;
	return (
		<button
			id="read"
			class="btn iconbtn"
			type="button"
			disabled={reading}
			aria-label="Read from amp"
			data-tip="Read all settings from the amp again."
			onClick={() => void connectOrRead()}
		>
			<Icon name="read" />
			<span id="read-t" class="vh">
				{reading ? "Reading…" : "Read from amp"}
			</span>
		</button>
	);
}

/**
 * The connection as one button that also says how it stands. Without an amp: Connect, which opens the
 * start sheet. With one: a live dot and the amp's name, and a click lets go of it.
 */
function ConnectionButton() {
	const { midi } = useUi().snap;
	const { state, message } = midi;
	if (state === "connected") {
		return (
			<button
				id="disconnect"
				class="btn conn on"
				type="button"
				data-tip={
					remote
						? "End the pairing. This phone then works on its own again."
						: "Disconnect from the amp. Do this before you open Catalyst Edit."
				}
				onClick={disconnect}
			>
				<span class="sdot" aria-hidden="true" />
				<span class="cname">{midi.port ?? "Connected"}</span>
				<span class="cact">{remote ? "Unpair" : "Disconnect"}</span>
				<span id="status" class="vh">
					Connected
				</span>
			</button>
		);
	}
	if (remote) {
		return (
			<button id="read" class="btn conn" type="button" disabled>
				<span class="sdot" aria-hidden="true" />
				<span id="status">{message ?? "Waiting for the computer"}</span>
			</button>
		);
	}
	const lost = state === "lost";
	return (
		<button
			id="read"
			class={`btn conn primary${lost ? " lost" : ""}`}
			type="button"
			disabled={state === "connecting"}
			data-tip={message}
			onClick={openStart}
		>
			<span class="sdot" aria-hidden="true" />
			<span id="read-t">{state === "connecting" ? "Connecting…" : lost ? "Reconnect" : "Connect"}</span>
			<span id="status" class="vh">
				{state === "connecting" ? "Connecting…" : (message ?? "Not connected")}
			</span>
		</button>
	);
}
export function App() {
	const { snap, toast, sideOpen } = useUi();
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
			<Rail />
			<SideGrip />
			<div class="topgrid">
				<Readout />
				<div class="topmain">
					<header class="top">
						<div class="brand">
							<PresetsButton />
							<h1 class="logo">
								<img src="/icon.svg" alt="" width="48" height="48" />
								Cata
							</h1>
						</div>
						<div class="top-right">
							<PairButton />
							<ReadButton />
							<ConnectionButton />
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
					{risk} Some values can be wrong. Be careful when you save or import.
				</div>
			)}

			<Cards />
			<Dialogs />
			<PairDialog />
			<GuestNotice />
			<Celebration />

			<Welcome />
			<Start />

			<footer class="foot">
				Cata · unofficial editor for the {TESTED.model} · tested with firmware {TESTED.firmware} · not from
				Line 6 ·{" "}
				<button class="linkbtn" type="button" onClick={showWelcome}>
					About and tips
				</button>
			</footer>
		</>
	);
}
