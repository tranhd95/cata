// Sync of the two libraries, from either device: the main device and its remote. The button is under
// the library on both. A remote also asks after it connects, if the two libraries are different.

import type { Sound } from "cata-core";
import { remote } from "../device.ts";
import { askRemote } from "../pair/host.ts";
import { addFromPeer, libraryDiff, libraryForPeer } from "./manager.ts";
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

/** The other device: its saved library, and a way to add presets to it. */
interface Peer {
	/** "the main device" or "the remote" */
	name: string;
	list(): Promise<unknown>;
	add(sounds: Sound[]): Promise<number>;
}

function peer(): Peer {
	const main = remote;
	if (main)
		return {
			name: "the main device",
			list: async () => (await main.presets<unknown>("libraryList", [])).value,
			add: async (sounds) => Number((await main.presets<number>("libraryAdd", [sounds])).value) || 0,
		};
	return {
		name: "the remote",
		list: () => askRemote<unknown>("libraryList", []),
		add: async (sounds) => Number(await askRemote<number>("libraryAdd", [sounds])) || 0,
	};
}

const presets = (n: number) => (n === 1 ? "1 preset" : `${n} presets`);

/** Make the two libraries the same. Returns how many presets each side got. */
async function sync(other: Peer): Promise<{ here: number; there: number }> {
	const { toHere, toThere } = libraryDiff(await other.list());
	const there = toThere.length ? await other.add(toThere) : 0;
	const here = toHere.length ? addFromPeer(toHere) : 0;
	return { here, there };
}

/**
 * Compare the two libraries and ask before the sync. `onConnect`: a remote just connected; ask only if
 * the libraries are different and the user did not say "Don't ask again", and keep quiet on a failure.
 */
export async function offerSync(onConnect = false): Promise<void> {
	if (onConnect && !askOnConnect()) return;
	const other = peer();
	let diff: ReturnType<typeof libraryDiff>;
	try {
		diff = libraryDiff(await other.list());
	} catch (error) {
		if (!onConnect) toast(message(error), "bad");
		return;
	}
	const { toHere, toThere, namesHere, namesThere } = diff;
	if (toHere.length === 0 && toThere.length === 0) {
		if (!onConnect) toast("The two libraries have the same presets.");
		return;
	}
	// Another question is open: do not push it away.
	if (onConnect && getUi().ask) return;
	const here = toHere.length;
	const there = toThere.length;
	ask({
		title: onConnect ? "Sync the libraries?" : "Sync the libraries",
		lines: [
			...(onConnect ? [`The library on this device is different from the library on ${other.name}.`] : []),
			...(here ? [{ title: `To this device, from ${other.name} (${here})`, names: namesHere }] : []),
			...(there ? [{ title: `To ${other.name}, from this device (${there})`, names: namesThere }] : []),
			[...namesHere, ...namesThere].some((item) => item.renamed)
				? "Then both libraries have all the presets. A different preset has the same name, so the copy gets a number. Nothing is deleted."
				: "Then both libraries have all the presets. Nothing is deleted.",
		],
		action: "Sync",
		working: "Syncing",
		first: { action: "Not now", working: "Closing", ends: true, run: async () => undefined },
		// The question on connect is the remote's, so only the remote has this setting.
		...(remote
			? {
					option: onConnect
						? { label: "Don't ask again", checked: false, set: (on: boolean) => setAskOnConnect(!on) }
						: { label: "Ask when this device connects", checked: askOnConnect(), set: setAskOnConnect },
				}
			: {}),
		run: async () => {
			const done = await sync(other);
			toast(
				`Libraries synced: ${presets(done.here)} came here, ${presets(done.there)} went to ${other.name}.`,
			);
		},
	});
}

/**
 * On a remote: answer the main device when it syncs (its button), and ask one time after connecting,
 * if the libraries are different.
 */
export function startSync(): void {
	if (!remote) return;
	remote.answerMain(async (action, args) => {
		if (action === "libraryList") return libraryForPeer();
		if (action === "libraryAdd") {
			const added = addFromPeer(args[0]);
			if (added)
				toast(`The main device added ${added === 1 ? "a preset" : `${added} presets`} to the library.`);
			return added;
		}
		throw new Error(`The remote cannot do “${action}”.`);
	});
	let asked = false;
	remote.onPresets(() => {
		if (asked) return;
		asked = true;
		// After the "Remote connected" message.
		window.setTimeout(() => void offerSync(true), 1500);
	});
}
