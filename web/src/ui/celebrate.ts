// A moment of "done": a check mark over the page, a short chime and, on a phone, a tap of vibration;
// the way a card reader says the payment went through. Used when a phone and the computer pair.

import { useEffect, useState } from "preact/hooks";

export interface Celebration {
	id: number;
	title: string;
	detail: string;
}

let shown: Celebration | null = null;
let next = 0;
const listeners = new Set<() => void>();
const SHOW_MS = 1600;

function notify(): void {
	for (const listener of listeners) listener();
}

/** Two quick rising notes, made by the browser; silent where the browser does not allow sound yet. */
function chime(soft: boolean): void {
	try {
		const audio = new AudioContext();
		const start = audio.currentTime + 0.02;
		const notes = soft
			? [[0, 1318.5]]
			: [
					[0, 1046.5],
					[0.12, 1568],
				];
		for (const [at = 0, pitch = 0] of notes) {
			const tone = audio.createOscillator();
			const level = audio.createGain();
			tone.type = "sine";
			tone.frequency.value = pitch;
			level.gain.setValueAtTime(0, start + at);
			level.gain.linearRampToValueAtTime(soft ? 0.08 : 0.16, start + at + 0.012);
			level.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.42);
			tone.connect(level).connect(audio.destination);
			tone.start(start + at);
			tone.stop(start + at + 0.45);
		}
		setTimeout(() => void audio.close(), 900);
	} catch {
		// no sound, then
	}
}

/** Show the moment. `soft` for a quieter one, such as getting back in after a drop. */
export function celebrate(title: string, detail = "", soft = false): void {
	const id = ++next;
	shown = { id, title, detail };
	chime(soft);
	navigator.vibrate?.(soft ? 15 : [18, 70, 30]);
	notify();
	setTimeout(() => {
		if (shown?.id !== id) return;
		shown = null;
		notify();
	}, SHOW_MS);
}

export function useCelebration(): Celebration | null {
	const [, redraw] = useState(0);
	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		return () => void listeners.delete(listener);
	}, []);
	return shown;
}
