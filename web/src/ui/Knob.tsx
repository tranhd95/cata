// A flat vector rotary knob. Drag up or right to turn up, down or left to turn down — immediate on
// both mouse and touch (no hold delay). Keyboard: arrows, Page Up/Down, Home, End. Tap the value to
// fine-tune with +/- steppers or type an exact number.

import { nearest } from "cata-core";
import { useEffect, useRef, useState } from "preact/hooks";
import { fmt, fullLabel, spec, tip } from "./describe.ts";
import {
	beginUndoGesture,
	commitUndoGesture,
	getUi,
	type Key,
	savedValue,
	setActiveKnob,
	setDragging,
	setValue,
	useUi,
	valueAt,
} from "./store.ts";

const START = -135;
const SWEEP = 270;
/** How far the pointer travels for the knob's whole range, in pixels. */
const TRAVEL = 210;
const TICKS = [-135, 0, 135] as const;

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
	const drag = useRef<{
		x: number;
		y: number;
		from: number;
		moved: boolean;
		touch: boolean;
	} | null>(null);
	const [active, setActive] = useState(false);
	const [editing, setEditing] = useState(false);
	const editWrap = useRef<HTMLDivElement>(null);

	const s = spec(snap, k);
	const value = valueAt(snap, k);
	const known = typeof value === "number";
	const steps = s.steps;
	const [first, last] = steps ? [0, steps.shown.length - 1] : [s.min, s.max];
	const span = Math.max(1, last - first);
	const position = (v: number) => (steps ? steps.at(v) : v);
	const clamp = (p: number) => Math.max(first, Math.min(last, Math.round(p)));
	const now = () => {
		const latest = valueAt(getUi().snap, k);
		return typeof latest === "number" ? position(latest) : Math.round((first + last) / 2);
	};
	const turnTo = (p: number, live = false) => setValue(k, steps ? steps.value(p) : p, live);
	const shown = (v: number) => (steps ? (steps.shown[steps.at(v)] ?? 0) : v);
	const typed = (x: number) => (steps ? nearest(steps.shown, x) : clamp(x));

	const degrees = START + SWEEP * (known ? (position(value) - first) / span : 0.5);
	const [px, py] = point(6, degrees);
	const [qx, qy] = point(19.5, degrees);

	const pushHud = (pos: number) => {
		const raw = steps ? steps.value(pos) : pos;
		const latest = getUi();
		const saved = savedValue(latest, k);
		setActiveKnob({
			label: fullLabel(latest.snap, k),
			value: fmt(latest.snap, k, raw),
			...(saved !== undefined
				? { was: fmt(latest.snap, k, saved) }
				: { baseline: latest.current ? "Saved" : "Manual" }),
		});
	};

	const onDialDown = (event: PointerEvent) => {
		if (event.button > 0) return;
		if (!(event.target as Element).closest(".kdial")) return;
		const element = event.currentTarget as Element;
		event.preventDefault();
		const startPos = now();
		drag.current = {
			x: event.clientX,
			y: event.clientY,
			from: startPos,
			moved: false,
			touch: event.pointerType === "touch",
		};
		beginUndoGesture(k);
		setActive(true);
		setDragging(true);
		if (event.pointerType === "touch") pushHud(startPos);
		try {
			element.setPointerCapture(event.pointerId);
		} catch {
			// pointer capture unavailable
		}
	};

	const onDialMove = (event: PointerEvent) => {
		const d = drag.current;
		if (!d) return;
		const delta = d.y - event.clientY + (event.clientX - d.x);
		if (!d.moved && Math.abs(delta) < 3) return;
		if (!d.moved) d.moved = true;
		const next = clamp(d.from + (delta / TRAVEL) * span);
		if (next !== now()) turnTo(next, true);
		pushHud(next);
	};

	const onDialEnd = () => {
		const d = drag.current;
		drag.current = null;
		setActive(false);
		setDragging(false);
		setActiveKnob(null);
		if (d?.moved) {
			turnTo(now());
			commitUndoGesture(k);
		} else {
			commitUndoGesture(k);
		}
	};

	// Close the inline fine-adjust popover on outside click or Escape.
	useEffect(() => {
		if (!editing) return;
		const onDown = (event: PointerEvent) => {
			if (editWrap.current && !editWrap.current.contains(event.target as Node)) setEditing(false);
		};
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") setEditing(false);
		};
		document.addEventListener("pointerdown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("pointerdown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [editing]);

	const onKeyDown = (event: KeyboardEvent) => {
		if (event.target !== event.currentTarget) return;
		const big = Math.max(1, Math.round(span / 10));
		const keySteps: Record<string, number> = {
			ArrowUp: 1,
			ArrowRight: 1,
			ArrowDown: -1,
			ArrowLeft: -1,
			PageUp: big,
			PageDown: -big,
		};
		const step = keySteps[event.key];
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
			onPointerDown={onDialDown}
			onPointerMove={onDialMove}
			onPointerUp={onDialEnd}
			onPointerCancel={onDialEnd}
			onContextMenu={(event) => {
				if ((event.target as Element).closest(".kdial")) event.preventDefault();
			}}
			onKeyDown={onKeyDown}
			onDblClick={(event) => {
				if (was !== undefined && !(event.target as Element).closest(".kv, .was, .kedit")) {
					setValue(k, was);
				}
			}}
		>
			<div class="kdial">
				<svg viewBox="0 0 72 72" aria-hidden="true">
					{TICKS.map((deg) => {
						const [x1, y1] = point(33.5, deg);
						const [x2, y2] = point(35.5, deg);
						return <line key={deg} class="ktick" x1={x1} y1={y1} x2={x2} y2={y2} />;
					})}
					<path class="track" d={arc(29.5, START, START + SWEEP)} />
					{known && position(value) > first && <path class="arc" d={arc(29.5, START, degrees)} />}
					<circle class="cap" cx={36} cy={36} r={21.5} />
					<line class="ptr" x1={px} y1={py} x2={qx} y2={qy} />
				</svg>
			</div>

			<div class="kv-wrap">
				<button
					class="kv"
					type="button"
					aria-label={`Adjust or type a value for ${fullLabel(snap, k)}`}
					onClick={() => setEditing(true)}
				>
					{fmt(snap, k)}
				</button>
				{editing && (
					<div class="kedit" ref={editWrap}>
						<button
							type="button"
							class="kstep"
							aria-label={`Decrease ${s.label}`}
							onClick={() => turnTo(clamp(now() - 1))}
						>
							−
						</button>
						<input
							class="kv-in"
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
							}}
							onKeyDown={(event) => {
								if (event.key === "Enter" || event.key === "Escape") setEditing(false);
							}}
						/>
						<button
							type="button"
							class="kstep"
							aria-label={`Increase ${s.label}`}
							onClick={() => turnTo(clamp(now() + 1))}
						>
							+
						</button>
					</div>
				)}
			</div>
			<div class="kl">{s.label}</div>
			{was === undefined ? (
				<div class="was" aria-hidden="true" />
			) : (
				<button class="was" type="button" title="Go back to the saved value" onClick={() => setValue(k, was)}>
					was {fmt(snap, k, was)}
				</button>
			)}
		</div>
	);
}
