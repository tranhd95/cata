import { expect, test } from "@playwright/test";

test("the panel loads and waits for an amp", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.goto("/");
	await expect(page).toHaveTitle("Cata");
	await expect(page.locator("#status")).toHaveText("Not connected");
	await expect(page.locator("#read")).toContainText("Connect to the amp");
	for (const name of [
		"Save to slot…",
		"Export to file",
		"Export all",
		"Import all…",
		"Add from file",
		"Export library",
	]) {
		await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
	}
	expect(errors).toEqual([]);
});

test("nothing that needs the amp takes clicks before it is connected", async ({ page }) => {
	await page.goto("/");
	for (const part of ["#chain", "#cards", "#side .plist:not(.lib)", "#side .ampbtns"]) {
		await expect(page.locator(part)).toHaveAttribute("inert", "");
	}
	// the library and its files do not need the amp
	await expect(page.getByRole("button", { name: "Export library", exact: true })).toBeEnabled();
	await expect(page.locator("#read")).toBeEnabled();
});
