import { type BrowserContextOptions, devices } from "@playwright/test";

/**
 * A phone in the engine under test: an iPhone in WebKit, an Android phone elsewhere. Firefox cannot
 * pretend to be a phone (no `isMobile`), so there it is a phone-sized touch screen.
 */
export function phoneOf(browserName: string): BrowserContextOptions {
	const { defaultBrowserType: _, ...phone } =
		browserName === "webkit" ? devices["iPhone 13"] : devices["Pixel 7"];
	if (browserName !== "firefox") return phone;
	const { isMobile: __, ...firefox } = phone;
	return firefox;
}
