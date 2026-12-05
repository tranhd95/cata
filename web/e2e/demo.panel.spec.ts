// The demo (?demo): the simulated amp for visitors without an amp. It must work in every browser, never
// use Web MIDI, and keep its drafts apart from the real ones.

import { expect, test } from "@playwright/test";

test("the demo starts from the start screen, never uses Web MIDI, and leaves nothing behind", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.addInitScript(() => {
		Object.defineProperty(Navigator.prototype, "requestMIDIAccess", {
			configurable: true,
			value: () => {
				(window as unknown as { midiAsked?: boolean }).midiAsked = true;
				return Promise.reject(new Error("no MIDI in this test"));
			},
		});
	});
	await page.goto("/");
	const start = page.getByRole("dialog", { name: "How do you want to start?" });
	await start.getByRole("button", { name: "Try a demo amp" }).click();

	await expect(page).toHaveURL(/\?demo$/);
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(start).toHaveCount(0);
	const note = page.locator("#demo-note");
	await expect(note).toContainText("Nothing here goes to a real amp.");

	const gain = page.locator(".knob[data-key=gain]");
	await expect(gain).toHaveAttribute("aria-valuetext", "25 %");
	await gain.focus();
	for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowUp");
	await expect(gain).toHaveAttribute("aria-valuetext", "30 %");
	await expect(page.locator(".pmain.edited")).toHaveCount(1);
	expect(await page.evaluate(() => (window as unknown as { midiAsked?: boolean }).midiAsked)).toBeUndefined();

	await note.getByRole("button", { name: "Leave the demo" }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator("#demo-note")).toHaveCount(0);
	await expect(start).toBeVisible();
	await expect(start).toContainText("You left the demo.");
	await start.getByRole("button", { name: "Close", exact: true }).click();
	await expect(page.locator("#status")).toHaveText("Not connected");
	// the draft made in the demo stays in the demo
	await expect(page.locator(".pmain.edited")).toHaveCount(0);
	expect(errors).toEqual([]);
});

test("a link to the demo opens it connected, and the demo keeps its draft after a reload", async ({
	page,
}) => {
	await page.goto("/?demo");
	await expect(page.locator("#status")).toHaveText("Connected");
	const treble = page.locator(".knob[data-key=treble]");
	await expect(treble).toHaveAttribute("aria-valuetext", "60 %");
	await page.waitForTimeout(800); // let the page remember 1A as it is now
	await treble.focus();
	await page.keyboard.press("ArrowDown");
	await expect(page.locator(".pmain.edited")).toHaveCount(1);
	await page.waitForTimeout(800); // let the draft reach the browser's database
	await page.reload();
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(page.locator(".pmain.edited")).toHaveCount(1);
});

test("in the demo, the header button leaves the demo; the start screen says so once", async ({ page }) => {
	await page.goto("/");
	const start = page.getByRole("dialog", { name: "How do you want to start?" });
	await start.getByRole("button", { name: "Try a demo amp" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await page.locator("#disconnect").click();
	await expect(page).toHaveURL(/\/$/);
	await expect(start).toContainText("You left the demo.");
	// Back does not go into the demo again: the demo was replaced in the history
	await page.goBack();
	await expect(page).not.toHaveURL(/\?demo/);
	await page.reload();
	await expect(start).toContainText("No amp at hand?");
	await expect(start.getByRole("button", { name: "Try a demo amp" })).toBeVisible();
});
