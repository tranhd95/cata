// The page without a real amp. Both modes use the simulated amp (simAmp.ts), which sends nothing to a MIDI
// port, and both keep their drafts and library apart from the real ones (storage.ts).
//   ?demo  For visitors: the page connects to the simulated amp at once. In every build.
//   ?sim   For development: the simulated amp shows up on the start screen like a real one, and Connect
//          works as with the real one. Dev server only.

const params = new URLSearchParams(location.search);

/** The demo: the page is connected to the simulated amp from the start. */
export const demo = params.has("demo");

/** The simulated amp is the only amp this page can use. */
export const simulated = demo || (import.meta.env.DEV && params.has("sim"));

/** Where the computer keeps a pairing across a reload of the tab (pair/host.ts), for each mode. */
export const PAIRING_KEYS = { real: "cata-pair-host", simulated: "cata-pair-host-sim" } as const;

// The demo and the real page look the same. After "Leave the demo", the start screen says that the
// page is now the real one: once, not after a later reload.
const LEFT_KEY = "cata.demo.left";

function tookLeftMark(): boolean {
	try {
		const left = sessionStorage.getItem(LEFT_KEY) === "1";
		sessionStorage.removeItem(LEFT_KEY);
		return left;
	} catch {
		return false;
	}
}

/** This page was opened by leaving the demo. */
export const leftDemo = !demo && tookLeftMark();

/**
 * Open the demo, or leave it, in a fresh page. A phone paired before does not come back: a pairing made
 * with the simulated amp must not get control of a real one, and the other way round.
 * Leaving replaces the demo in the history: Back then does not go into the demo again.
 */
export function openDemo(on: boolean): void {
	try {
		for (const key of Object.values(PAIRING_KEYS)) sessionStorage.removeItem(key);
		if (!on) sessionStorage.setItem(LEFT_KEY, "1");
	} catch {
		// nothing kept
	}
	if (on) location.assign(`${location.pathname}?demo`);
	else location.replace(location.pathname);
}
