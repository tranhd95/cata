import { expect, test } from "@playwright/test";

// A phone browser without WebRTC cannot pair. It must say so, not wait forever.

test("a phone without WebRTC is told it cannot pair", async ({ page }) => {
	await page.addInitScript(() => {
		Reflect.deleteProperty(window, "RTCPeerConnection");
	});
	await page.goto("/#pair=00112233445566778899aabbccddeeff");
	await expect(page.getByRole("dialog")).toContainText("This browser cannot pair: it has no WebRTC.");
});
