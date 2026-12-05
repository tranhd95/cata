import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { WELCOMED } from "../playwright.config.ts";
import { phoneOf } from "./devices.ts";

// Pairing two tabs on this computer: one plays the computer, the other a phone. No amp is needed.

/** The phones a test opened, closed after it so that their connections do not run on. */
const phones: BrowserContext[] = [];
test.afterEach(async () => {
	for (const context of phones.splice(0)) await context.close();
});

async function phone(browser: Browser, url = "/"): Promise<Page> {
	const name = browser.browserType().name();
	const context = await browser.newContext({
		...phoneOf(name),
		baseURL: "http://localhost:5173",
		storageState: WELCOMED,
	});
	phones.push(context);
	const page = await context.newPage();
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

// Pairing needs two WebRTC peers on this computer that can reach each other. Where the browser build
// cannot (on Windows, Playwright's WebKit has no WebRTC and its Firefox finds no address on a localhost
// page; on Linux, WebKit hides its address behind a .local name that nothing there resolves), the tests
// are skipped, not failed. Real phones and computers on one Wi-Fi resolve those names.
test.beforeEach(async ({ page }, testInfo) => {
	await page.goto("/");
	// A test that never connects the two needs only WebRTC itself.
	const connects = !testInfo.title.startsWith("cancelling");
	const usable = await page.evaluate(async (connects) => {
		if (typeof RTCPeerConnection === "undefined") return false;
		if (!connects) return true;
		const a = new RTCPeerConnection({ iceServers: [] });
		const b = new RTCPeerConnection({ iceServers: [] });
		const gathered = (pc: RTCPeerConnection) =>
			new Promise<void>((resolve) => {
				if (pc.iceGatheringState === "complete") resolve();
				setTimeout(resolve, 3000);
				pc.addEventListener("icegatheringstatechange", () => {
					if (pc.iceGatheringState === "complete") resolve();
				});
			});
		try {
			const channel = a.createDataChannel("probe");
			const open = new Promise<boolean>((resolve) => {
				setTimeout(() => resolve(false), 5000);
				channel.onopen = () => resolve(true);
			});
			await a.setLocalDescription();
			await gathered(a);
			await b.setRemoteDescription(a.localDescription as RTCSessionDescription);
			await b.setLocalDescription();
			await gathered(b);
			await a.setRemoteDescription(b.localDescription as RTCSessionDescription);
			return await open;
		} catch {
			return false;
		} finally {
			a.close();
			b.close();
		}
	}, connects);
	test.skip(!usable, "Two WebRTC peers on this computer cannot reach each other in this browser build.");
});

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
