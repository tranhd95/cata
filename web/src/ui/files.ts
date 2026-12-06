// Sounds as files: one preset (.catl6p) or all twelve (.catl6a), both in Catalyst Edit's formats.
// On a phone or tablet, an exported file goes to the share sheet, so that it can go to Google Drive,
// Dropbox, Files, email or another app of the device, without a sign-in here. Elsewhere it downloads.

import { PRESET_SLOTS } from "cata-core";
import { device } from "../device.ts";
import { addFromFile, exportAllSlots, importAllSlots, libraryFile } from "./manager.ts";
import { ask, attempt, getUi, toast, untested } from "./store.ts";

export function download(text: string, filename: string): void {
	const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * The file as the share sheet gets it. Chrome (and Edge, Samsung Internet and the other browsers made from
 * Chromium) shares only some types of file, by name and by type: `.txt` and text/plain are allowed,
 * `.catl6p`, `.catl6a` and `.json` are not. There the name gets `.txt` at the end, and the import takes
 * such a file back. Safari keeps the name.
 */
function shareable(text: string, filename: string): File {
	const brands = (navigator as { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
	const chromium = brands?.some((entry) => entry.brand === "Chromium") ?? false;
	return new File([text], chromium ? `${filename}.txt` : filename, { type: "text/plain" });
}

/** A phone or tablet whose browser can share this file. */
function canShareFile(file: File): boolean {
	return (
		window.matchMedia("(pointer: coarse)").matches &&
		typeof navigator.canShare === "function" &&
		navigator.canShare({ files: [file] })
	);
}

/** Open the share sheet with the file; download it if the sheet cannot open. Null if the user cancelled. */
async function shareOrDownload(text: string, filename: string): Promise<"shared" | "downloaded" | null> {
	const file = shareable(text, filename);
	if (canShareFile(file)) {
		try {
			await navigator.share({ files: [file] });
			return "shared";
		} catch (error) {
			if ((error as Error).name === "AbortError") return null;
			// any other failure: download it
		}
	}
	download(text, filename);
	return "downloaded";
}

/**
 * Give an exported file to the user: on a phone or tablet the share sheet, elsewhere a download. A toast
 * says what happened: `downloaded` for a download, or "<what> shared." The share sheet opens only right
 * after a tap. After a long task, such as reading all 12 presets, a dialog asks for that tap.
 */
export async function saveFile(
	text: string,
	filename: string,
	what: string,
	downloaded: string,
): Promise<void> {
	const report = (how: "shared" | "downloaded" | null) => {
		if (how) toast(how === "shared" ? `${what} shared.` : downloaded);
	};
	const file = shareable(text, filename);
	if (canShareFile(file) && navigator.userActivation && !navigator.userActivation.isActive) {
		// After the dialog that started the task has closed.
		window.setTimeout(
			() =>
				ask({
					title: "The file is ready",
					lines: [
						filename,
						"Share it to Google Drive, Dropbox, Files, email or another app, or download it.",
					],
					action: "Share…",
					working: "Sharing",
					first: {
						action: "Download",
						working: "Downloading",
						ends: true,
						run: async () => {
							download(text, filename);
							report("downloaded");
						},
					},
					run: async () => report(await shareOrDownload(text, filename)),
				}),
			0,
		);
		return;
	}
	report(await shareOrDownload(text, filename));
}

// What the imports take. `.txt`: a file that was shared from Chrome, which added it to the name.
const PRESET_FILES = ".catl6p,.json,application/json,.txt,text/plain";
const SET_FILES = ".catl6a,.txt,text/plain";

// Presets, sets and libraries are text files of a few kilobytes to a few megabytes.
const FILE_MAX = 20_000_000;

/** Let the user pick a file, then hand over its name and text. */
function pickFile(accept: string, use: (name: string, text: string) => Promise<void>): void {
	const input = document.createElement("input");
	input.type = "file";
	input.accept = accept;
	input.addEventListener("change", () => {
		const file = input.files?.[0];
		if (!file) return;
		void attempt(async () => {
			if (file.size > FILE_MAX)
				throw new Error(`${file.name} is too large for a preset, set or library file.`);
			await use(file.name, await file.text());
		});
	});
	input.click();
}

const safeName = (name: string) => name.replace(/[^\w .-]+/g, "_").trim() || "sound";
const withoutSlot = (name: string, slot: string) =>
	name.startsWith(`${slot} `) ? name.slice(slot.length + 1) : name;

export const exportSound = () =>
	attempt(async () => {
		const preset = await device.exportPreset();
		await saveFile(
			preset.text,
			`${safeName(preset.name)}.catl6p`,
			"Preset file",
			"Saved as a Catalyst Edit preset file.",
		);
	});

/** Takes a Catalyst Edit preset, or a file in this panel's own format. */
export function importSound(): void {
	pickFile(PRESET_FILES, async (_, text) => {
		const problems = await device.importFile(text);
		if (problems.length) toast(`Imported. These failed: ${problems.join("; ")}`, "bad");
		else toast("Sound sent to the amp. It is not saved yet.");
	});
}

const setName = () => `cata-presets-${new Date().toISOString().slice(0, 10)}.catl6a`;

async function exportAllToFile(progress: (done: number) => void): Promise<void> {
	const text = await exportAllSlots(progress);
	if (!text) return;
	await saveFile(text, setName(), "File with all 12 presets", "All 12 presets exported to one file.");
}

/** Before an import, which keeps its dialog open: a plain download, so that no second dialog comes. */
async function downloadAll(progress: (done: number) => void): Promise<void> {
	const text = await exportAllSlots(progress);
	if (!text) return;
	download(text, setName());
	toast("All 12 presets exported to one file.");
}

/** Add presets to the library from a file: a Catalyst Edit preset, or a library exported from here. */
export function importToLibrary(): void {
	pickFile(PRESET_FILES, async (_, text) => {
		const count = addFromFile(text);
		toast(
			count === 0
				? "The library already has this."
				: count === 1
					? "Added to the library."
					: `${count} presets added to the library.`,
		);
	});
}

export function exportLibrary(): void {
	void saveFile(
		libraryFile(),
		`cata-library-${new Date().toISOString().slice(0, 10)}.cata.json`,
		"Library file",
		"Library exported to one file.",
	);
}

export function exportAll(): void {
	if (!device.connected) {
		toast("Not connected to the amp.", "bad");
		return;
	}
	ask({
		title: "Export all 12 presets",
		lines: [
			"The amp loads each preset, one after the other, to read it. This takes approximately 6 seconds, and you hear each preset.",
			"!Unsaved edits in Manual mode are lost. Edited preset drafts are restored once export finishes.",
		],
		action: "Export all",
		working: "Reading",
		run: exportAllToFile,
	});
}

export function importAll(): void {
	if (!device.connected) {
		toast("Not connected to the amp.", "bad");
		return;
	}
	pickFile(SET_FILES, async (filename, text) => {
		const names = await device.setNames(text);
		const risk = untested(getUi().snap);
		ask({
			title: "Replace all 12 presets",
			lines: [
				`“${filename}” has these presets:`,
				PRESET_SLOTS.map((slot, i) => [slot, withoutSlot(names[i] ?? "", slot)] as const),
				"!This replaces all 12 presets on the amp. You cannot undo this. To keep the current presets, export them first.",
				...(risk ? [`!${risk} Some presets can be written wrong.`] : []),
			],
			first: { action: "Export the current presets first", working: "Reading", run: downloadAll },
			action: "Replace all 12",
			working: "Writing",
			run: async (progress) => {
				const problems = await importAllSlots(text, progress);
				if (problems.length) toast(`Not all presets were saved. ${problems.join("; ")}.`, "bad");
				else toast("All 12 presets written to the amp.");
			},
		});
	});
}

export { withoutSlot };
