import { type Browser, devices, expect, type Page, test } from "@playwright/test";
import { WELCOMED } from "../playwright.config.ts";

// Pairing two tabs on this computer: one plays the computer, the other a phone. No amp is needed.

async function phone(browser: Browser, url = "/"): Promise<Page> {
	const { defaultBrowserType: _, ...pixel } = devices["Pixel 7"];
	const page = await (
		await browser.newContext({ ...pixel, baseURL: "http://localhost:5173", storageState: WELCOMED })
	).newPage();
	await page.goto(url);
	return page;
}

/** Open the pairing dialog on the computer; the link in its QR code, and its six-digit code. */
async function startPairing(computer: Page): Promise<{ link: string; code: string }> {
	await computer.goto("/");
	await computer.getByRole("button", { name: "Look around first" }).click();
	return pairAgain(computer);
}

/** Show a new code on the computer, as "Pair a phone" does. */
async function pairAgain(computer: Page): Promise<{ link: string; code: string }> {
	// "Pair a phone" shows once an amp is connected; there is none here, so start it the way it would.
	await computer.evaluate(async () => {
		const url =
			performance
				.getEntriesByType("resource")
				.map((entry) => entry.name)
				.find((name) => name.includes("/src/pair/host.ts")) ?? "/src/pair/host.ts";
		const host = (await import(/* @vite-ignore */ url)) as { startPairing: () => Promise<void> };
		void host.startPairing();
	});
	const qr = computer.locator(".pairwait .qr");
	await expect(qr).toHaveAttribute("data-link", /#pair=[0-9a-f]{32}$/);
	await expect(qr.locator("path")).toHaveAttribute("d", /^M/);
	const code = ((await computer.locator(".paircode").textContent()) ?? "").replace(/\s/g, "");
	expect(code).toMatch(/^\d{6}$/);
	return { link: (await qr.getAttribute("data-link")) ?? "", code };
}

const pairedPhone = (handset: Page) =>
	expect(handset.locator("#status")).toHaveText("The computer is not connected to the amp.", {
		timeout: 20_000,
	});

test("the phone that opens the QR link is in at once; it comes back after a reload, and unpairs", async ({
	page,
	browser,
}) => {
	const computer = page;
	const { link } = await startPairing(computer);
	const handset = await phone(browser, link);

	// no question anywhere: the code was the proof
	await pairedPhone(handset);
	await expect(handset.locator(".pairsheet")).toHaveCount(0);
	await expect(computer.locator("#pair")).toContainText("Android phone paired");
	expect(new URL(handset.url()).hash).toBe(""); // the code is used up

	// a reload of the phone reconnects on its own
	await handset.reload();
	await pairedPhone(handset);
	await expect(computer.locator("#pair")).toContainText("Android phone paired");

	// unpairing on the computer tells the phone, which offers no pointless "Try again"
	await computer.locator("#pair").click();
	await computer.getByRole("button", { name: "Unpair" }).click();
	await expect(handset.getByRole("dialog")).toContainText("The computer ended the pairing");
	await expect(handset.getByRole("button", { name: "Try again" })).toHaveCount(0);
	await expect(computer.locator("#pair")).toHaveCount(0); // without an amp here, there is nothing to pair

	// a used code does not work twice
	const late = await phone(browser, link);
	await expect(late.getByRole("dialog")).toContainText("expired or was already used");
});

test("a phone pairs by typing the six digits; a reload of the computer's tab keeps the pairing", async ({
	page,
	browser,
}) => {
	const computer = page;
	const { code } = await startPairing(computer);

	// a phone with no amp of its own offers to pair with a computer, on its start sheet
	const handset = await phone(browser);
	const start = handset.getByRole("dialog", { name: "How do you want to start?" });
	await expect(start.getByRole("region", { name: "Pair with a computer" })).toBeVisible();
	await start.getByLabel("Code from the computer").fill(code);
	await handset.getByRole("button", { name: "Pair", exact: true }).click();
	await pairedPhone(handset);
	await expect(computer.locator("#pair")).toContainText("Android phone paired");

	// the computer's tab reloads: the phone gets back in on its own
	await computer.reload();
	await expect(computer.locator("#pair")).toContainText("Android phone paired", { timeout: 20_000 });
	await expect(handset.locator(".pairsheet")).toHaveCount(0);
	await computer.getByRole("button", { name: "Look around first" }).click(); // the amp would be connected here

	// after unpairing, the phone pairs again with a new typed code
	await computer.locator("#pair").click();
	await computer.getByRole("button", { name: "Unpair" }).click();
	await expect(handset.getByRole("dialog")).toContainText("The computer ended the pairing");
	const { code: again } = await pairAgain(computer);
	await handset.getByLabel("Code from the computer").fill(again);
	await handset.getByRole("button", { name: "Pair", exact: true }).click();
	await pairedPhone(handset);
});

test("cancelling on the computer closes the code", async ({ page, browser }) => {
	const computer = page;
	const { link } = await startPairing(computer);
	await computer.getByRole("button", { name: "Cancel" }).click();
	await expect(computer.locator(".pairsheet")).toHaveCount(0);
	const handset = await phone(browser, link);
	await expect(handset.getByRole("dialog")).toContainText("expired or was already used");
});
