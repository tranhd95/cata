// Sounds as files: one preset (.catl6p) or all twelve (.catl6a), both in Catalyst Edit's formats.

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

/** Let the user pick a file, then hand over its name and text. */
function pickFile(accept: string, use: (name: string, text: string) => Promise<void>): void {
	const input = document.createElement("input");
	input.type = "file";
	input.accept = accept;
	input.addEventListener("change", () => {
		const file = input.files?.[0];
		if (file) void attempt(async () => use(file.name, await file.text()));
	});
	input.click();
}

const safeName = (name: string) => name.replace(/[^\w .-]+/g, "_").trim() || "sound";
const withoutSlot = (name: string, slot: string) =>
	name.startsWith(`${slot} `) ? name.slice(slot.length + 1) : name;

export const exportSound = () =>
	attempt(async () => {
		const preset = await device.exportPreset();
		download(preset.text, `${safeName(preset.name)}.catl6p`);
		toast("Sound exported as a Catalyst Edit preset file.");
	});

/** Takes a Catalyst Edit preset, or a file in this panel's own format. */
export function importSound(): void {
	pickFile(".catl6p,.json,application/json", async (_, text) => {
		const problems = await device.importFile(text);
		if (problems.length) toast(`Imported, except: ${problems.join("; ")}`, "bad");
		else toast("Sound sent to the amp. It is not saved to a preset yet.");
	});
}

async function downloadAll(progress: (done: number) => void): Promise<void> {
	const text = await exportAllSlots(progress);
	if (!text) return;
	download(text, `cata-presets-${new Date().toISOString().slice(0, 10)}.catl6a`);
	toast("All 12 presets exported to one file.");
}

/** Add presets to the library from a file: a Catalyst Edit preset, or a library exported from here. */
export function importToLibrary(): void {
	pickFile(".catl6p,.json,application/json", async (_, text) => {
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
	download(libraryFile(), `cata-library-${new Date().toISOString().slice(0, 10)}.cata.json`);
	toast("Library exported to one file.");
}

export function exportAll(): void {
	if (!device.connected) {
		toast("Not connected to the amp.", "bad");
		return;
	}
	ask({
		title: "Export all 12 presets",
		lines: [
			"The amp loads each preset in turn so that it can be read. This takes about half a minute, and you will hear the sound change.",
			"!Changes to the current sound that are not saved to a preset will be lost.",
		],
		action: "Export all",
		working: "Reading",
		run: downloadAll,
	});
}

export function importAll(): void {
	if (!device.connected) {
		toast("Not connected to the amp.", "bad");
		return;
	}
	pickFile(".catl6a", async (filename, text) => {
		const names = await device.setNames(text);
		const risk = untested(getUi().snap);
		ask({
			title: "Replace all 12 presets",
			lines: [
				`“${filename}” holds these presets:`,
				PRESET_SLOTS.map((slot, i) => [slot, withoutSlot(names[i] ?? "", slot)] as const),
				"!This replaces all 12 presets on the amp. It cannot be undone. Export the present ones first if you may want them back.",
				...(risk ? [`!${risk} The presets may not be written correctly.`] : []),
			],
			first: { action: "Export present presets first", working: "Reading", run: downloadAll },
			action: "Replace all 12",
			working: "Writing",
			run: async (progress) => {
				const problems = await importAllSlots(text, progress);
				if (problems.length) toast(`Written, except: ${problems.join("; ")}`, "bad");
				else toast("All 12 presets written to the amp.");
			},
		});
	});
}

export { withoutSlot };
