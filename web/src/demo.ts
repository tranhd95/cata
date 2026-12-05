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

/**
 * Open the demo, or leave it, in a fresh page. A phone paired before does not come back: a pairing made
 * with the simulated amp must not get control of a real one, and the other way round.
 */
export function openDemo(on: boolean): void {
	try {
		for (const key of Object.values(PAIRING_KEYS)) sessionStorage.removeItem(key);
	} catch {
		// nothing kept
	}
	location.assign(`${location.pathname}${on ? "?demo" : ""}`);
}
