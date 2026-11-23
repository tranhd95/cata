import { defineConfig } from "@playwright/test";

// Two sets of tests:
//   panel  the page on its own; needs no amp and changes nothing
//   amp    the page against a real amp on this computer. It loads presets and SAVES to them (with the
//          contents they already have), so run it on purpose: `pnpm test:amp`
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
		{ name: "panel", testMatch: /.*\.panel\.spec\.ts/ },
		{ name: "amp", testMatch: /.*\.amp\.spec\.ts/, timeout: 240_000 },
	],
	webServer: {
		command: "pnpm dev --port 5173 --strictPort",
		url: "http://localhost:5173",
		reuseExistingServer: true,
	},
});
