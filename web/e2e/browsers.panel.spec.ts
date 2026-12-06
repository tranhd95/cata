import { type Browser, expect, type Page, test } from "@playwright/test";
import { WELCOMED } from "../playwright.config.ts";
import { phoneOf } from "./devices.ts";

// What differs between browsers: one without Web MIDI (Safari, most phone browsers), and the page on a
// phone in each engine.

test("a browser without Web MIDI says so and still offers the remote and the demo", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.addInitScript(() => {
		Reflect.deleteProperty(Navigator.prototype, "requestMIDIAccess");
	});
	await page.goto("/");
	const sheet = page.getByRole("dialog", { name: "How do you want to start?" });
	await expect(sheet).toContainText("This browser has no Web MIDI.");
	await expect(sheet.getByRole("textbox", { name: "Code from the main device" })).toBeVisible();
	await expect(sheet.getByRole("button", { name: "Try a demo amp" })).toBeVisible();
	await sheet.getByRole("button", { name: "Close", exact: true }).click();
	await expect(sheet).toBeHidden();
	await expect(page.locator("#status")).toHaveText("Not connected");
	expect(errors).toEqual([]);
});

async function phonePage(browser: Browser, url: string): Promise<Page> {
	const context = await browser.newContext({
		...phoneOf(browser.browserType().name()),
		baseURL: "http://localhost:5173",
		storageState: WELCOMED,
	});
	const page = await context.newPage();
	await page.goto(url);
	return page;
}

/** How far anything sticks out past the right edge of the screen, in pixels. */
const overflow = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("on a phone the page fits the screen, connected or not", async ({ browser }) => {
	const page = await phonePage(browser, "/?sim");
	const sheet = page.getByRole("dialog", { name: "How do you want to start?" });
	await expect(sheet).toBeVisible();
	const card = await sheet.boundingBox();
	const pair = await sheet.getByRole("button", { name: "Join", exact: true }).boundingBox();
	expect(card && pair && card.x + card.width - (pair.x + pair.width)).toBeGreaterThanOrEqual(8);
	expect(await overflow(page)).toBe(0);

	await sheet.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(page.locator(".pbtn")).toContainText("Clean Spar");
	expect(await overflow(page)).toBe(0);
	const show = await page.locator(".adv-toggle").boundingBox();
	expect(show?.height).toBeGreaterThanOrEqual(44);

	// a knob still works by touch-sized steps on the phone
	await page.locator(".knob[data-key=gain]").focus();
	await page.keyboard.press("ArrowUp");
	await expect(page.locator(".knob[data-key=gain]")).toHaveAttribute("aria-valuetext", "26 %");

	// the tabs at the bottom switch the page
	await page.locator(".phone-dock").getByRole("button", { name: /Out/ }).click();
	await expect(page.getByRole("button", { name: /Cabinet/ })).toBeInViewport();
	expect(await overflow(page)).toBe(0);
	// a page of its own: close it, so that its connection does not run on through the next tests
	await page.context().close();
});
