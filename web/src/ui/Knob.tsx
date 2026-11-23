// A rotary knob. Touch: drag sideways (vertical swipes scroll the page). Mouse: sideways or up and down.
// Keyboard: arrows, Page Up/Down, Home, End. Tap the value to type an exact number.

import { nearest } from "cata-core";
import { useRef, useState } from "preact/hooks";
import { fmt, fullLabel, spec, tip } from "./describe.ts";
import { getUi, type Key, savedValue, setDragging, setValue, useUi, valueAt } from "./store.ts";

const START = -135;
const SWEEP = 270;
/** How far the pointer travels for the knob's whole range, in pixels. */
const TRAVEL = 220;

function point(radius: number, degrees: number): [number, number] {
	const angle = (degrees * Math.PI) / 180;
	return [36 + radius * Math.sin(angle), 36 - radius * Math.cos(angle)];
}

function arc(radius: number, from: number, to: number): string {
	const [x0, y0] = point(radius, from);
	const [x1, y1] = point(radius, to);
	const large = to - from > 180 ? 1 : 0;
	return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function Knob({ k }: { k: Key }) {
	const ui = useUi();
	const { snap } = ui;
	const was = typeof valueAt(snap, k) === "number" ? savedValue(ui, k) : undefined;
	const drag = useRef<{ x: number; y: number; from: number; moved: boolean } | null>(null);
	const [active, setActive] = useState(false);
	const [typing, setTyping] = useState(false);

	const s = spec(snap, k);
	const value = valueAt(snap, k);
	const known = typeof value === "number";
	// The knob turns through positions: the value itself, or the step number where a control moves in steps.
	const steps = s.steps;
	const [first, last] = steps ? [0, steps.shown.length - 1] : [s.min, s.max];
	const span = last - first;
	const position = (v: number) => (steps ? steps.at(v) : v);
	const clamp = (p: number) => Math.max(first, Math.min(last, Math.round(p)));
	/** The position now, read fresh: a handler can run before the component is drawn again. */
	const now = () => {
		const latest = valueAt(getUi().snap, k);
		return typeof latest === "number" ? position(latest) : Math.round((first + last) / 2);
	};
	const turnTo = (p: number, live = false) => setValue(k, steps ? steps.value(p) : p, live);
	/** The number a person reads and types: what the step shows, or the value itself. */
	const shown = (v: number) => (steps ? (steps.shown[steps.at(v)] ?? 0) : v);
	/** The position for a typed number. */
	const typed = (x: number) => (steps ? nearest(steps.shown, x) : clamp(x));

	const degrees = START + SWEEP * (known ? (position(value) - first) / span : 0.5);
	const [px, py] = point(9, degrees);
	const [qx, qy] = point(19, degrees);

	const onPointerDown = (event: PointerEvent) => {
		const target = event.target as Element;
		if (target.closest(".kv, .was") || event.button > 0) return;
		drag.current = { x: event.clientX, y: event.clientY, from: now(), moved: false };
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
	};
	const onPointerMove = (event: PointerEvent) => {
		const d = drag.current;
		if (!d) return;
		const delta = event.clientX - d.x + (event.pointerType === "mouse" ? d.y - event.clientY : 0);
		if (!d.moved && Math.abs(delta) < 4) return;
		if (!d.moved) {
			d.moved = true;
			setDragging(true);
			setActive(true);
		}
		const next = clamp(d.from + (delta / TRAVEL) * span);
		if (next !== now()) turnTo(next, true);
	};
	const onPointerEnd = () => {
		const d = drag.current;
		drag.current = null;
		if (!d?.moved) return;
		setActive(false);
		turnTo(now()); // make sure the amp ends on the value shown
		setDragging(false);
	};
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.target !== event.currentTarget) return;
		const big = Math.max(1, Math.round(span / 10));
		const steps: Record<string, number> = {
			ArrowUp: 1,
			ArrowRight: 1,
			ArrowDown: -1,
			ArrowLeft: -1,
			PageUp: big,
			PageDown: -big,
		};
		const step = steps[event.key];
		const next = step
			? clamp(now() + step)
			: event.key === "Home"
				? first
				: event.key === "End"
					? last
					: null;
		if (next === null) return;
		event.preventDefault();
		turnTo(next);
	};

	return (
		<div
			class={`knob${known ? "" : " unknown"}${active ? " active" : ""}${was === undefined ? "" : " changed"}`}
			role="slider"
			tabIndex={0}
			data-key={k}
			data-tip={tip(snap, k)}
			aria-label={fullLabel(snap, k)}
			aria-valuemin={s.min}
			aria-valuemax={s.max}
			aria-valuenow={known ? shown(value) : s.min}
			aria-valuetext={fmt(snap, k)}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={onPointerEnd}
			onPointerCancel={onPointerEnd}
			onKeyDown={onKeyDown}
			onDblClick={(event) => {
				// a double click on the dial goes back to what the preset has saved
				if (was !== undefined && !(event.target as Element).closest(".kv, .was")) setValue(k, was);
			}}
		>
			<svg viewBox="0 0 72 72" aria-hidden="true">
				<path class="track" d={arc(30, START, START + SWEEP)} />
				{known && position(value) > first && <path class="arc" d={arc(30, START, degrees)} />}
				<circle class="cap" cx={36} cy={36} r={21} />
				<line class="ptr" x1={px} y1={py} x2={qx} y2={qy} />
			</svg>
			{typing ? (
				<input
					class="kv"
					type="number"
					inputMode="decimal"
					min={s.min}
					max={s.max}
					step={steps ? "any" : 1}
					value={known ? shown(value) : ""}
					aria-label={`${fullLabel(snap, k)} value`}
					ref={(input) => {
						if (input && document.activeElement !== input) {
							input.focus();
							input.select();
						}
					}}
					onChange={(event) => {
						const text = event.currentTarget.value;
						if (text !== "") turnTo(typed(Number(text)));
						setTyping(false);
					}}
					onBlur={() => setTyping(false)}
					onKeyDown={(event) => {
						if (event.key === "Escape") setTyping(false);
					}}
				/>
			) : (
				<button
					class="kv"
					type="button"
					aria-label={`Type a value for ${fullLabel(snap, k)}`}
					onClick={() => setTyping(true)}
				>
					{fmt(snap, k)}
				</button>
			)}
			<div class="kl">{s.label}</div>
			{was === undefined ? (
				<div class="was" />
			) : (
				<button class="was" type="button" title="Go back to the saved value" onClick={() => setValue(k, was)}>
					was {fmt(snap, k, was)}
				</button>
			)}
		</div>
	);
}
