import { type Browser, expect, type Page, test } from "@playwright/test";
import { WELCOMED } from "../playwright.config.ts";

// On a touch screen, an exported file goes to the share sheet (Google Drive, Dropbox, Files…); on a
// computer it downloads. The share sheet of the system cannot be driven from here, so navigator.share is
// replaced with one that keeps what it got.

async function open(browser: Browser, touch: boolean, tapExpired = false): Promise<Page> {
	const context = await browser.newContext({
		baseURL: "http://localhost:5173",
		storageState: WELCOMED,
		viewport: { width: 1280, height: 800 },
		hasTouch: touch,
		isMobile: touch,
	});
	await context.addInitScript((expired) => {
		const w = window as unknown as { shared: string[]; sharedText: string[] };
		w.shared = [];
		w.sharedText = [];
		Object.assign(navigator, {
			canShare: () => true,
			share: async ({ files }: { files: File[] }) => {
				for (const file of files) {
					w.shared.push(`${file.name} ${file.type} ${file.size > 0}`);
					w.sharedText.push(await file.text());
				}
			},
		});
		// As after a long task: the last tap is too old to open the share sheet.
		if (expired) Object.defineProperty(navigator, "userActivation", { value: { isActive: false } });
	}, tapExpired);
	const page = await context.newPage();
	await page.goto("/?sim");
	await page.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toContainText("Connected");
	return page;
}

const shared = (page: Page) => page.evaluate(() => (window as unknown as { shared: string[] }).shared);

test.beforeEach(({ browserName }) => {
	// Only Chromium can pretend to be a phone with a desktop-sized screen (isMobile).
	test.skip(browserName !== "chromium", "isMobile is a Chromium setting.");
});

test("on a touch screen, Export library opens the share sheet with the file", async ({ browser }) => {
	const page = await open(browser, true);
	await page.getByRole("button", { name: "Export library" }).click();
	await expect(page.locator(".toast")).toContainText("Library file shared.");
	expect(await shared(page)).toEqual([
		// Chrome shares only some types of file: the name gets .txt
		expect.stringMatching(/^cata-library-.*\.cata\.json\.txt text\/plain true$/),
	]);
	await page.context().close();
});

test("when the tap is too old, a dialog asks for one, and Share opens the share sheet", async ({
	browser,
}) => {
	const page = await open(browser, true, true);
	await page.getByRole("button", { name: "Export library" }).click();
	const ready = page.getByRole("dialog", { name: "The file is ready" });
	await expect(ready).toContainText(".cata.json");
	await ready.getByRole("button", { name: "Share…" }).click();
	await expect(page.locator(".toast")).toContainText("Library file shared.");
	expect(await shared(page)).toHaveLength(1);
	await page.context().close();
});

test("on a computer, Export library downloads the file", async ({ browser }) => {
	const page = await open(browser, false);
	const download = page.waitForEvent("download");
	await page.getByRole("button", { name: "Export library" }).click();
	expect((await download).suggestedFilename()).toMatch(/^cata-library-.*\.cata\.json$/);
	expect(await shared(page)).toEqual([]);
	await page.context().close();
});

test("a library file shared from Chrome, with .txt at the end, can be added again", async ({ browser }) => {
	const phone = await open(browser, true);
	await phone.getByRole("button", { name: "Settings of preset 1A" }).click();
	await phone.getByRole("button", { name: "Copy to library" }).click();
	await expect(phone.locator("#library .pmain")).toHaveText(["Clean Sparkle"]);
	await phone.keyboard.press("Escape");
	await phone.getByRole("button", { name: "Export library" }).click();
	await expect(phone.locator(".toast")).toContainText("Library file shared.");
	const [text] = await phone.evaluate(() => (window as unknown as { sharedText: string[] }).sharedText);
	await phone.context().close();

	const computer = await open(browser, false);
	const chooser = computer.waitForEvent("filechooser");
	await computer.getByRole("button", { name: "Add from file" }).click();
	await (await chooser).setFiles({
		name: "cata-library.cata.json.txt",
		mimeType: "text/plain",
		buffer: Buffer.from(text ?? ""),
	});
	await expect(computer.locator(".toast")).toContainText("Added to the library.");
	await expect(computer.locator("#library .pmain")).toHaveText(["Clean Sparkle"]);
	await computer.context().close();
});
