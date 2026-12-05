// What the simulated amp (src/dev/simAmp.ts) assumes about the real one, checked on the real one.
// Nothing is saved to a preset: changes are live only and are discarded. The test plays preset 1A on the
// way, and at the end goes back to the preset (or Manual sound) that was playing before.

import { expect, type Page, test } from "@playwright/test";
import { catalyst60, type Sound } from "cata-core";
import type { DeviceApi } from "../src/device.ts";

test.describe.configure({ mode: "serial" });

let page: Page;
let start: { index: number | null; sound: Sound } | null = null;
let before: unknown = null;

declare global {
	interface Window {
		cataDevice: DeviceApi;
	}
}

/** The current sound as the amp has it, read again from the amp. */
const readFromAmp = () =>
	page.evaluate(async () => {
		await window.cataDevice.read();
		return window.cataDevice.snapshot().state;
	});

test.beforeAll(async ({ browser }) => {
	const context = await browser.newContext({ permissions: ["midi", "midi-sysex"] });
	await context.addInitScript(() => localStorage.setItem("cata.welcome.seen", "1"));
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
});

test.afterAll(async () => {
	if (!page) return;
	// Whatever happened, drop any change still shown, then play again what was playing before.
	const undo = page.locator(".pundo").first();
	if (await undo.isVisible().catch(() => false)) {
		await undo.click();
		await page.locator("#modal button.apply").click();
		await expect(page.locator(".pmain.edited")).toHaveCount(0);
	}
	if (start) {
		const restored = await page.evaluate(async ({ index, sound }) => {
			const device = window.cataDevice;
			await device.recall(index ?? 0);
			if (!index) await device.loadSound(sound); // Manual: send the knobs back as they were
			await device.read();
			return device.currentSound();
		}, start);
		expect(restored.tone).toEqual(start.sound.tone);
	}
});

test("the amp is found and says what it is, as the simulated one does", async () => {
	const sheet = page.getByRole("dialog", { name: "How do you want to start?" });
	await expect(sheet).toContainText("Catalyst 60", { timeout: 10_000 });
	await expect(sheet).toContainText("2.02");
	await sheet.getByRole("button", { name: /^Connect to / }).click();
	await expect(page.locator("#status")).toHaveText("Connected", { timeout: 30_000 });
	// the device the page itself uses (its module URL can carry a version), not a second copy
	await page.evaluate(async () => {
		const url =
			performance
				.getEntriesByType("resource")
				.map((entry) => entry.name)
				.find((name) => new URL(name).pathname === "/src/device.ts") ?? "/src/device.ts";
		window.cataDevice = ((await import(/* @vite-ignore */ url)) as { device: DeviceApi }).device;
	});
	start = await page.evaluate(async () => {
		await window.cataDevice.read();
		return { index: window.cataDevice.snapshot().presetIndex, sound: window.cataDevice.currentSound() };
	});
	// Edits are tracked against a preset, so play 1A (loading it saves nothing).
	await page.locator("#side .pmain", { hasText: /^1A/ }).click();
	await expect(page.locator('[aria-label^="On the amp: Bank 1, channel A"]')).toBeVisible({
		timeout: 15_000,
	});
	before = await readFromAmp();
});

test("a knob sent as MIDI CC reaches the amp and marks the preset as not saved", async () => {
	const gain = page.locator(".knob[data-key=gain]");
	const was = Number.parseInt((await gain.getAttribute("aria-valuetext")) ?? "", 10);
	const steps = was <= 90 ? 5 : -5;
	await gain.focus();
	for (let i = 0; i < Math.abs(steps); i++) await page.keyboard.press(steps > 0 ? "ArrowUp" : "ArrowDown");
	await expect(page.locator(".pmain.edited")).toHaveCount(1, { timeout: 10_000 });
	await expect(gain.locator(".was")).toHaveText(`was ${was} %`);
	const onAmp = (await readFromAmp()) as { tone: { gain?: number } };
	expect(Math.abs((onAmp.tone.gain ?? 0) - (was + steps))).toBeLessThanOrEqual(1);
});

test("a new effect model loads with its own settings, and the preset counts as changed", async () => {
	// The simulated amp announces every setting of a model loaded by CC; the panel waits for them.
	const state = (await readFromAmp()) as { tone: { fx2Model?: string } };
	const now = catalyst60.effects.find((effect) => effect.name === state.tone.fx2Model);
	expect(now, "Effect 2 holds a known model").toBeTruthy();
	const other = catalyst60.effects.find((e) => e.category === now?.category && e.name !== now?.name);
	if (!other) throw new Error(`No other model in ${now?.category}`);
	await page.locator("#cards").getByRole("button", { name: other.name, exact: true }).last().click();
	await expect
		.poll(async () => ((await readFromAmp()) as { tone: { fx2Model?: string } }).tone.fx2Model, {
			timeout: 10_000,
		})
		.toBe(other.name);
	const after = (await readFromAmp()) as { fx2: Record<string, unknown> };
	expect(Object.keys(after.fx2).sort()).toEqual(other.settings.map((s) => s.name).sort());
	await expect(page.locator(".pmain.edited")).toHaveCount(1, { timeout: 10_000 });
});

test("discarding puts the amp back exactly as it was", async () => {
	await page.locator(".pundo").first().click();
	await page.locator("#modal button.apply").click();
	await expect(page.locator(".pmain.edited")).toHaveCount(0, { timeout: 15_000 });
	expect(await readFromAmp()).toEqual(before);
});
