// The panel against a real amp. Every write puts back what was already there: a preset is saved onto its
// own slot, and the set that is imported is the one that was just exported. Sounds that were not saved to
// a preset are lost, because presets are loaded along the way.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { readSet } from "cata-core";

const KEEP = join(import.meta.dirname, ".from-amp");
const toast = (page: Page) => page.locator("#toast");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test.describe.configure({ mode: "serial" });

let page: Page;
let startSet: string | null = null;

test.beforeAll(async ({ browser }) => {
	mkdirSync(KEEP, { recursive: true });
	const context = await browser.newContext({ permissions: ["midi", "midi-sysex"] });
	page = await context.newPage();
	await page.goto("http://localhost:5173/");
	const ports = await page.evaluate(async () => {
		const access = await navigator.requestMIDIAccess({ sysex: true });
		return [...access.outputs.values()].map((port) => port.name ?? "");
	});
	test.skip(
		!ports.some((name) => /catalyst/i.test(name)),
		`No Catalyst MIDI port. Found: ${ports.join(", ")}`,
	);
	// A safety net: keep all twelve presets as they are now, and put them back at the end, whether
	// the tests pass or not. A test that fails halfway can leave a slot changed.
	const keep = () =>
		page.evaluate(async () => {
			const { device } = await import("/src/device.ts");
			await device.connect();
			const text = await device.exportSet();
			await device.disconnect();
			return text;
		});
	// A copy is trusted only when two reads in a row agree: a misread copy must never be written back.
	const same = async (a: string, b: string) =>
		JSON.stringify(await readSet(a)) === JSON.stringify(await readSet(b));
	let previous = await keep().catch(async () => {
		await page.reload(); // the dev server can reload the page once while it prepares
		return keep();
	});
	for (let tries = 0; tries < 3 && startSet === null; tries++) {
		const next = await keep();
		if (await same(previous, next)) startSet = next;
		else previous = next;
	}
	test.skip(
		startSet === null,
		"Two reads of the amp's presets did not agree; not testing without a safe copy.",
	);
	if (!startSet) return;
	writeFileSync(join(KEEP, `${Date.now()}-before-tests.catl6a`), startSet);
}, 120_000);

test.afterAll(async () => {
	if (startSet && page) {
		const exportNow = () =>
			page.evaluate(async () => {
				const { device } = await import("/src/device.ts");
				if (!device.connected) await device.connect();
				return device.exportSet();
			});
		const same = async () =>
			JSON.stringify(await readSet(await exportNow())) === JSON.stringify(await readSet(startSet ?? ""));
		if (!(await same())) {
			const problems = await page
				.evaluate(async (text) => {
					const { device } = await import("/src/device.ts");
					return device.importSet(text);
				}, startSet)
				.catch((error: unknown) => [String(error)]);
			if (problems.length || !(await same())) {
				throw new Error(
					`THE AMP'S PRESETS COULD NOT BE PUT BACK. The copy is in e2e/.from-amp/*-before-tests.catl6a. ${problems.join("; ")}`,
				);
			}
		}
	}
	await page?.context().close();
}, 180_000);

/** Click something that downloads a file; returns the file's name and text. */
async function download(action: () => Promise<void>, timeout = 30_000) {
	const [file] = await Promise.all([page.waitForEvent("download", { timeout }), action()]);
	const path = join(KEEP, `${Date.now()}-${file.suggestedFilename()}`);
	await file.saveAs(path);
	return { name: file.suggestedFilename(), path, text: readFileSync(path, "utf8") };
}

/** Wait until the preset manager has finished with the amp. */
const idle = () => expect(page.locator("#side[data-busy]")).toHaveCount(0, { timeout: 30_000 });

/** Manual mode: the readout shows M. The Manual row is then the current row of the list too. */
const inManual = async () => (await page.locator("#readout .lcd").textContent())?.trim() === "M";

/** Click something that asks for a file, and give it one. */

async function choose(action: () => Promise<void>, path: string) {
	const [chooser] = await Promise.all([page.waitForEvent("filechooser"), action()]);
	await chooser.setFiles(path);
}

const sound = (text: string) => JSON.parse(text).data.tone;

/** Connect from the start sheet, which shows while there is no amp (Connect in the header opens it). */
async function connect() {
	const start = page.getByRole("dialog", { name: "How do you want to start?" });
	if (!(await start.isVisible())) await page.locator("#read").click();
	await start
		.getByRole("button", { name: /^Connect/ })
		.first()
		.click();
	await expect(page.locator("#status")).toHaveText("Connected", { timeout: 20_000 });
}

test("connects and shows the amp's presets", async () => {
	await connect();
	await expect(page.locator("#readout .lcd")).toHaveText(/^([1-6][AB]|M)$/);
	await expect(page.locator("#side .plist:not(.lib) .pmain")).toHaveCount(13);
	// This is the amp the panel was tested on, so there is no warning about model or firmware.
	await expect(page.locator("#untested")).toHaveCount(0);
	await expect(page.locator("#side .plist:not(.lib) .pmain").nth(1).locator(".nm")).not.toHaveText("–");
});

test("knobs reach the amp: a main control and an advanced setting", async () => {
	// Work on a preset, not in Manual mode: a preset has a saved version to compare with.
	if (await inManual()) {
		await page.locator("#side .plist:not(.lib) .pmain").nth(11).click();
		await idle();
	}
	await expect(page.locator("#readout .lcd")).not.toHaveText("M", { timeout: 15_000 });
	await expect(page.locator("#side .plist:not(.lib) .pmain.cur")).toHaveCount(1, { timeout: 15_000 });
	// The changes are not saved; the next test loads the preset again, which undoes them.
	for (const key of ["gain", "amp/Sag"]) {
		const knob = page.locator(`.knob[data-key="${key}"]`);
		const before = Number(await knob.getAttribute("aria-valuenow"));
		const up = before <= 50;
		await knob.focus();
		await page.keyboard.press(up ? "PageUp" : "PageDown");
		await expect(knob).toHaveAttribute("aria-valuenow", String(before + (up ? 10 : -10)));
		// What the panel shows could be its own guess. Read the amp again and look at what it holds.
		await page.locator("#read").click();
		await expect(page.locator("#read-t")).toHaveText("Read from amp", { timeout: 15_000 });
		const after = Number(await knob.getAttribute("aria-valuenow"));
		expect(Math.abs(after - (before + (up ? 10 : -10)))).toBeLessThanOrEqual(1);
	}
	// A long list of options opens as a list: the note length of a tempo-synced effect.
	const subdivision = page.locator('.pick[data-key$="/Subdivision"]').first();
	if (await subdivision.count()) {
		await subdivision.click();
		const sheet = page.getByRole("dialog", { name: "Subdivision" });
		await expect(sheet.locator(".list button")).toHaveCount(19);
		await sheet.getByRole("button", { name: "1/8 dotted", exact: true }).click();
		await expect(subdivision.locator("b")).toHaveText("1/8 dotted");
		await page.locator("#read").click();
		await expect(page.locator("#read-t")).toHaveText("Read from amp", { timeout: 15_000 });
		await expect(subdivision.locator("b")).toHaveText("1/8 dotted");
	}
	// Controls that move in steps. The gate's decay reads in milliseconds.
	const reread = async () => {
		await page.locator("#read").click();
		await expect(page.locator("#read-t")).toHaveText("Read from amp", { timeout: 15_000 });
	};
	const decay = page.locator('.knob[data-key="gateDecay"]');
	await expect(decay.locator(".kv")).toHaveText(/^\d+ ms$/);
	const decayBefore = Number(await decay.getAttribute("aria-valuenow"));
	await decay.focus();
	await page.keyboard.press(decayBefore <= 500 ? "PageUp" : "PageDown");
	// Ten steps of one percent. The amp's scale is not even, so only check that it moved the right way.
	const decayNow = async () => Number(await decay.getAttribute("aria-valuenow"));
	await expect.poll(decayNow).not.toBe(decayBefore);
	const decayShown = await decayNow();
	expect(decayShown > decayBefore).toBe(decayBefore <= 500);
	await reread();
	// This one goes out as a MIDI control change, which has coarser steps than the amp's own.
	expect(Math.abs((await decayNow()) - decayShown)).toBeLessThanOrEqual(30);
	console.log(`gate decay: ${decayBefore} ms -> ${decayShown} ms, amp then reports ${await decayNow()} ms`);

	// The gate's threshold reads in decibels, and an effect's level too, as in Catalyst Edit.
	await expect(page.locator('.knob[data-key="gateThreshold"] .kv')).toHaveText(/^-?\d+ dB$/);
	const level = page.locator('.knob[data-key="fx1/Level"]');
	if (await level.count()) {
		await level.focus();
		await page.keyboard.press("End");
		await expect(level.locator(".kv")).toHaveText("6 dB");
		await page.keyboard.press("Home");
		await expect(level.locator(".kv")).toHaveText("-60 dB");
		for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowUp");
		await expect(level.locator(".kv")).toHaveText("0 dB");
		await reread();
		await expect(level.locator(".kv")).toHaveText("0 dB");
	}

	// A reverb's cut filters: hertz in the amp's own steps, and "Off" at the end of the range.
	const hall = page.locator("#card-fx2 .chip", { hasText: "Hall" });
	if (await hall.count()) {
		await hall.click();
		const hiCut = page.locator('.knob[data-key="fx2/HiCut"]');
		const lowCut = page.locator('.knob[data-key="fx2/LowCut"]');
		await expect(hiCut).toBeVisible({ timeout: 10_000 });
		await page.waitForTimeout(600); // the amp is loading the model
		await lowCut.focus();
		await page.keyboard.press("Home");
		await expect(lowCut.locator(".kv")).toHaveText("Off");
		await page.keyboard.press("PageUp");
		const lowWanted = await lowCut.getAttribute("aria-valuenow");
		await hiCut.focus();
		await page.keyboard.press("End");
		await expect(hiCut.locator(".kv")).toHaveText("Off");
		await page.keyboard.press("PageDown");
		const hiWanted = await hiCut.getAttribute("aria-valuenow");
		await expect(hiCut.locator(".kv")).toHaveText(`${hiWanted} Hz`);
		await reread();
		await expect(hiCut).toHaveAttribute("aria-valuenow", String(hiWanted));
		await expect(lowCut).toHaveAttribute("aria-valuenow", String(lowWanted));
	}
	await page.screenshot({ path: join(KEEP, "panel.png"), fullPage: true });
});

test("a changed control shows what the saved preset has", async () => {
	// the knob tests before left the gain away from the saved value
	const gain = page.locator('.knob[data-key="gain"]');
	await expect(gain).toHaveClass(/changed/, { timeout: 15_000 });
	await expect(gain.locator(".was")).toHaveText(/^was \d+ %$/);
	await expect(page.locator("#side .plist:not(.lib) .pmain.cur .dot")).toHaveCount(1);

	// a double click on the dial goes back to the saved value
	const saved = ((await gain.locator(".was").textContent()) ?? "").replace("was ", "");
	await gain.dblclick({ position: { x: 40, y: 30 } }); // on the dial, not on the value
	await expect(gain).not.toHaveClass(/changed/);
	await expect(gain.locator(".kv")).toHaveText(saved);
});

test("the big knob of a pitch effect is its interval, and Disconnect lets go of the amp", async () => {
	// not saved; the next test loads the preset again
	// The tab shows the category Pitch/Filter as "Pitch".
	await page.locator("#card-fx2").getByRole("tab", { name: "Pitch", exact: true }).click();
	await page.locator("#card-fx2 .chip", { hasText: "Pitch Shift" }).click();
	const interval = page.locator('.knob[data-key="fx2Amount"]');
	await expect(interval.locator(".kl")).toHaveText("Interval", { timeout: 10_000 });
	await page.waitForTimeout(600); // the amp is loading the model
	await interval.focus();
	await page.keyboard.press("Home");
	await expect(interval.locator(".kv")).toHaveText("-12 st");
	for (let i = 0; i < 19; i++) await page.keyboard.press("ArrowUp");
	await expect(interval.locator(".kv")).toHaveText("+7 st");
	await expect(page.locator('.knob[data-key="fx2/Mix"]')).toBeVisible();
	await page.locator("#read").click();
	await expect(page.locator("#read-t")).toHaveText("Read from amp", { timeout: 15_000 });
	await expect(interval.locator(".kv")).toHaveText("+7 st");

	await page.locator("#disconnect").click();
	// The changes above are a draft, so the page asks first. The draft stays.
	const question = page.getByRole("dialog", { name: "Disconnect from the amp?" });
	await expect(question).toContainText("unsaved changes");
	await question.getByRole("button", { name: "Disconnect", exact: true }).click();
	await expect(page.locator("#status")).toHaveText("Not connected");
	await expect(page.locator("#disconnect")).toHaveCount(0);
	await connect();
});

test("discarding from the channel box takes the knob back, and no change is shown after", async () => {
	const current = page.locator("#side .plist:not(.lib) .pmain.cur");
	if ((await current.count()) === 0 || (await inManual()))
		await page.locator("#side .plist:not(.lib) .pmain").nth(1).click();
	await idle();
	// start from the saved version
	if (await current.locator(".dot").count()) {
		await current.locator("xpath=..").locator(".pmore").click();
		await page.getByRole("button", { name: "Discard changes", exact: true }).click();
		await idle();
	}
	const gain = page.locator('.knob[data-key="gain"]');
	const before = Number(await gain.getAttribute("aria-valuenow"));
	await gain.focus();
	await page.keyboard.press(before <= 50 ? "PageUp" : "PageDown");
	await expect(gain).toHaveClass(/changed/, { timeout: 5_000 });
	await expect(page.locator("#readout")).toHaveClass(/changed/, { timeout: 5_000 });

	await page.locator("#readout").click();
	await expect(page.locator(".diff li")).toHaveCount(1);
	await page.getByRole("button", { name: "Discard changes", exact: true }).click();
	await idle();
	// the question closes: its list of changes is out of date now
	await expect(page.getByRole("dialog", { name: /changed, not saved/ })).toHaveCount(0);
	await expect(page.locator(".knob.changed, .tog.changed, .pick.changed")).toHaveCount(0, { timeout: 5_000 });
	await expect(gain).toHaveAttribute("aria-valuenow", String(before));
	await expect(page.locator("#readout .rstate")).toHaveText("Saved");
	// and it stays that way once the amp's reports have settled
	await page.waitForTimeout(2000);
	await expect(page.locator(".knob.changed")).toHaveCount(0);
	await expect(current.locator(".dot")).toHaveCount(0);
});

test("a preset survives export, import and a save onto its own slot", async () => {
	// Start from a saved preset, so that the save below stores exactly what the slot already holds.
	const rows = page.locator("#side .plist:not(.lib) .pmain");
	const current = page.locator("#side .plist:not(.lib) .pmain.cur");
	if ((await current.count()) === 0) await rows.nth(1).click();
	await idle();
	await expect(current).toHaveCount(1, { timeout: 15_000 });
	// The tests before left changes on this preset. They are a draft now; go back to what is saved.
	if (await current.locator(".dot").count()) {
		await current.locator("xpath=..").locator(".pmore").click();
		await page.getByRole("button", { name: "Discard changes", exact: true }).click();
		await idle();
	}
	await expect(current.locator(".dot")).toHaveCount(0);
	const slot = (await current.locator(".slot").textContent())?.trim() ?? "";

	const first = await download(() => button(page, "Export to file").click());
	expect(first.name).toMatch(/\.catl6p$/);
	expect(JSON.parse(first.text).schema).toBe("L6Preset");

	// through the library: add the file, play it from there
	await choose(() => button(page, "Add from file").click(), first.path);
	await expect(toast(page)).toContainText("Added to the library");
	const fromFile = page.locator("#library .pmain");
	await expect(fromFile).toHaveCount(1);
	await fromFile.click();
	await expect(fromFile).toHaveClass(/cur/, { timeout: 15_000 });
	// the amp stays on the slot it had; the readout says the sound comes from the library
	await expect(page.locator("#readout .rstate")).toContainText("Library:");
	await expect(page.locator("#readout .lcd")).toHaveText(slot);
	await idle();
	const second = await download(() => button(page, "Export to file").click());
	expect(sound(second.text)).toEqual(sound(first.text));

	await button(page, "Save to slot…").click();
	const dialog = page.getByRole("dialog", { name: "Save current sound" });
	// the sound came from the library, where names do not carry the slot: save it under its own name
	await dialog.locator("#save-name").fill(JSON.parse(first.text).data.meta.name);
	await dialog.locator(".slots button", { has: page.locator(".slot", { hasText: slot }) }).click();
	await dialog.getByRole("button", { name: `Save to ${slot}`, exact: true }).click();
	await expect(toast(page)).toContainText(`Saved to ${slot}`, { timeout: 15_000 });

	// Load the slot again from the amp's memory: it must hold the same sound.
	await page
		.locator("#side .plist:not(.lib) .pmain", { has: page.locator(".slot", { hasText: slot }) })
		.click();
	await idle();
	await page.waitForTimeout(500);
	const third = await download(() => button(page, "Export to file").click());
	expect(sound(third.text)).toEqual(sound(first.text));
	expect(JSON.parse(third.text).data.meta.name).toBe(JSON.parse(first.text).data.meta.name);
});

test("presets are managed with drafts: rename, discard, swap, save all", async () => {
	const row = (slot: string) =>
		page.locator("#side .plist:not(.lib) .prow", { has: page.locator(".slot", { hasText: slot }) });
	// Your presets carry their slot in the name ("5A Night Drive"); leave that out when comparing.
	const nameOf = async (slot: string) =>
		((await row(slot).locator(".nm").textContent()) ?? "").replace(/^[1-6][AB] /, "");
	// Save all first shows what changes in each preset; its own button writes them.
	const saveAll = async () => {
		await page.locator("#save-all").click();
		await page
			.getByRole("dialog", { name: /^Save \d+ modified presets?\?$/ })
			.getByRole("button", { name: /^Save all/ })
			.click();
	};
	const more = async (slot: string) => {
		await row(slot).locator(".pmore").click();
		return page.getByRole("dialog", { name: `Preset ${slot}` });
	};
	const before = await download(async () => {
		await button(page, "Export all").click();
		await page
			.getByRole("dialog", { name: "Export all 12 presets" })
			.getByRole("button", { name: "Export all", exact: true })
			.click();
	}, 120_000);
	const [first, second] = [await nameOf("5A"), await nameOf("5B")];

	// A copy in the library: once only, and without the slot in its name. The preset being played is
	// in the library already, from the test before, so take a different one.
	const playing = (
		(await page.locator("#side .plist:not(.lib) .pmain.cur .slot").textContent()) ?? ""
	).trim();
	const copied = playing === "1B" ? "2B" : "1B";
	const inLibrary = page.locator("#library .pmain");
	const had = await inLibrary.count();
	for (let i = 0; i < 2; i++) {
		const sheet = await more(copied);
		await sheet.getByRole("button", { name: "Copy to library", exact: true }).click();
		await idle();
	}
	await expect(inLibrary).toHaveCount(had + 1);
	await expect(toast(page)).toContainText("already has this preset");
	await expect(inLibrary.last().locator(".nm")).toHaveText(await nameOf(copied));

	// A rename makes a draft: yellow dot, nothing on the amp yet. Discard takes it back.
	let dialog = await more("5A");
	await dialog.locator("#preset-name").fill("Renamed here");
	await dialog.getByRole("button", { name: "Rename", exact: true }).click();
	await expect(row("5A").locator(".nm")).toHaveText("Renamed here", { timeout: 15_000 });
	// only the name changed, so no control is marked as different
	await expect(page.locator("#cards .changed")).toHaveCount(0);
	await expect(row("5A").locator(".dot")).toHaveCount(1);
	await expect(page.locator("#save-all")).toHaveText("Save all (1)", { timeout: 15_000 });
	// the arrow beside the gear takes it back, after a question
	await row("5A").locator(".pundo").click();
	await page
		.getByRole("dialog", { name: "Discard changes to preset 5A?" })
		.getByRole("button", { name: "Discard changes", exact: true })
		.click();
	await expect(row("5A").locator(".dot")).toHaveCount(0, { timeout: 15_000 });
	await expect(row("5A").locator(".pundo")).toHaveCount(0);
	await expect(page.locator("#save-all")).toBeDisabled();
	expect(await nameOf("5A")).toBe(first);

	// "Discard all" takes back every draft at once.
	dialog = await more("5B");
	await dialog.locator("#preset-name").fill("Another name");
	await dialog.getByRole("button", { name: "Rename", exact: true }).click();
	await expect(page.locator("#save-all")).toHaveText("Save all (1)", { timeout: 15_000 });
	await page.locator("#discard-all").click();
	await page
		.getByRole("dialog", { name: "Discard all changes" })
		.getByRole("button", { name: "Discard all", exact: true })
		.click();
	await expect(page.locator("#side .plist .dot")).toHaveCount(0, { timeout: 15_000 });
	await idle();

	// Swap two slots: both turn yellow, and the amp is unchanged until "Save all".
	await row("5A").locator(".pmain").dragTo(row("5B").locator(".pmain"));
	await expect(page.locator("#save-all")).toHaveText("Save all (2)", { timeout: 30_000 });
	expect([await nameOf("5A"), await nameOf("5B")]).toEqual([second, first]);
	await saveAll();
	await expect(toast(page)).toContainText("All changes saved", { timeout: 30_000 });
	await expect(page.locator("#side .plist .dot")).toHaveCount(0);

	// The amp itself now has them swapped: read it again from the amp, not from memory.
	await page.locator("#read").click();
	await expect(page.locator("#read-t")).toHaveText("Read from amp", { timeout: 15_000 });
	expect([await nameOf("5A"), await nameOf("5B")]).toEqual([second, first]);

	// Swap back and save, so that the amp ends as it started.
	await row("5A").locator(".pmain").dragTo(row("5B").locator(".pmain"));
	await expect(page.locator("#save-all")).toHaveText("Save all (2)", { timeout: 30_000 });
	await saveAll();
	await expect(toast(page)).toContainText("All changes saved", { timeout: 30_000 });
	await idle();
	const after = await download(async () => {
		await button(page, "Export all").click();
		await page
			.getByRole("dialog", { name: "Export all 12 presets" })
			.getByRole("button", { name: "Export all", exact: true })
			.click();
	}, 120_000);
	expect(await readSet(after.text)).toEqual(await readSet(before.text));
});

test("all twelve presets survive export, import and export again", async () => {
	const exportAll = async () => {
		await button(page, "Export all").click();
		const dialog = page.getByRole("dialog", { name: "Export all 12 presets" });
		return download(() => dialog.getByRole("button", { name: "Export all", exact: true }).click(), 120_000);
	};
	const first = await exportAll();
	expect(first.name).toMatch(/\.catl6a$/);
	const before = await readSet(first.text);
	expect(before.presets).toHaveLength(12);

	await choose(() => button(page, "Import all…").click(), first.path);
	const dialog = page.getByRole("dialog", { name: "Replace all 12 presets" });
	await expect(dialog.locator(".slotrow")).toHaveCount(12);
	await dialog.getByRole("button", { name: "Replace all 12", exact: true }).click();
	await expect(toast(page)).toContainText("All 12 presets written", { timeout: 120_000 });

	const second = await exportAll();
	expect(await readSet(second.text)).toEqual(before);
});
