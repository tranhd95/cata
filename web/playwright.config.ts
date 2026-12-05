import { defineConfig, devices } from "@playwright/test";

// Two sets of tests:
//   panel  the page on its own; needs no amp and changes nothing. `panel` runs it in Chromium (quick, for
//          every day), `panel-firefox` and `panel-webkit` in the other two engines: `pnpm test:browsers`
//   amp    the page against a real amp on this computer. It loads presets and SAVES to them (with the
//          contents they already have), so run it on purpose: `pnpm test:amp`. Chromium only.
/** A browser that has seen the welcome dialog already, so that it does not cover the page in tests. */
export const WELCOMED = {
	cookies: [],
	origins: [{ origin: "http://localhost:5173", localStorage: [{ name: "cata.welcome.seen", value: "1" }] }],
};

export default defineConfig({
	testDir: "e2e",
	outputDir: "e2e/.results",
	fullyParallel: false,
	workers: 1, // there is one amp
	reporter: [["list"]],
	use: {
		baseURL: "http://localhost:5173",
		viewport: { width: 1280, height: 900 },
		permissions: ["midi", "midi-sysex"],
		trace: "retain-on-failure",
	},
	projects: [
		{
			name: "panel",
			testMatch: /.*\.panel\.spec\.ts/,
			// Without MIDI permission: the page must not depend on whether an amp is plugged in here.
			use: { permissions: [], storageState: WELCOMED },
		},
		{
			name: "panel-firefox",
			testMatch: /.*\.panel\.spec\.ts/,
			use: {
				...devices["Desktop Firefox"],
				viewport: { width: 1280, height: 900 },
				permissions: [],
				storageState: WELCOMED,
			},
		},
		{
			// The engine of Safari and of every browser on an iPhone. Close to Safari, not Safari itself.
			name: "panel-webkit",
			testMatch: /.*\.panel\.spec\.ts/,
			use: {
				...devices["Desktop Safari"],
				viewport: { width: 1280, height: 900 },
				permissions: [],
				storageState: WELCOMED,
			},
		},
		{ name: "amp", testMatch: /.*\.amp\.spec\.ts/, timeout: 240_000, use: { storageState: WELCOMED } },
	],
	webServer: {
		command: "pnpm dev --port 5173 --strictPort",
		url: "http://localhost:5173",
		reuseExistingServer: true,
	},
});
