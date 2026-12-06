// Sync of the two libraries, on a remote: the "Sync with the main device" button, and the question
// after the remote connects, if the two libraries are different.

import { remote } from "../device.ts";
import { compareLibraries, syncLibraries } from "./manager.ts";
import { ask, getUi, message, toast } from "./store.ts";

const ASK_KEY = "cata.sync.ask";

function askOnConnect(): boolean {
	try {
		return localStorage.getItem(ASK_KEY) !== "0";
	} catch {
		return true;
	}
}

function setAskOnConnect(on: boolean): void {
	try {
		localStorage.setItem(ASK_KEY, on ? "1" : "0");
	} catch {
		// then it asks again next time
	}
}

const presets = (n: number) => (n === 1 ? "1 preset" : `${n} presets`);
const verb = (n: number, one: string, more: string) => (n === 1 ? one : more);

/**
 * Compare the two libraries and ask before the sync. `onConnect`: the remote just connected; ask only if
 * the libraries are different and the user did not say "Don't ask again", and keep quiet on a failure.
 */
export async function offerSync(onConnect = false): Promise<void> {
	if (onConnect && !askOnConnect()) return;
	let diff: Awaited<ReturnType<typeof compareLibraries>>;
	try {
		diff = await compareLibraries();
	} catch (error) {
		if (!onConnect) toast(message(error), "bad");
		return;
	}
	const { toHere, toMain } = diff;
	if (toHere.length === 0 && toMain.length === 0) {
		if (!onConnect) toast("The two libraries have the same presets.");
		return;
	}
	// Another question is open: do not push it away.
	if (onConnect && getUi().ask) return;
	ask({
		title: onConnect ? "Sync the libraries?" : "Sync the libraries",
		lines: [
			...(onConnect ? ["The library on this device is different from the library on the main device."] : []),
			...(toHere.length
				? [
						`${presets(toHere.length)} from the main device ${verb(toHere.length, "comes", "come")} to this device.`,
					]
				: []),
			...(toMain.length
				? [
						`${presets(toMain.length)} from this device ${verb(toMain.length, "goes", "go")} to the main device.`,
					]
				: []),
			"Then both libraries have all the presets. If a different preset has the same name, the copy gets a number, for example “Blues Lead (2)”. Nothing is deleted.",
		],
		action: "Sync",
		working: "Syncing",
		first: { action: "Not now", working: "Closing", ends: true, run: async () => undefined },
		option: onConnect
			? { label: "Don't ask again", checked: false, set: (on) => setAskOnConnect(!on) }
			: { label: "Ask when this device connects", checked: askOnConnect(), set: setAskOnConnect },
		run: async () => {
			const { here, there } = await syncLibraries();
			toast(`Libraries synced: ${presets(here)} came here, ${presets(there)} went to the main device.`);
		},
	});
}

/** On a remote: ask one time after it connects to the main device, if the libraries are different. */
export function startSync(): void {
	if (!remote) return;
	let asked = false;
	remote.onPresets(() => {
		if (asked) return;
		asked = true;
		// After the "Remote connected" message.
		window.setTimeout(() => void offerSync(true), 1500);
	});
}
