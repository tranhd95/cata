/** In development with `pnpm dev:pair`: this computer's address on the local network, for the pairing link. */
declare const __PAIR_HOST__: string;

/** The version of Cata, from package.json. One version for the whole repository. */
declare const __APP_VERSION__: string;

/** The browser's own barcode reader (Chrome on Android, among others); not in TypeScript's DOM types yet. */
declare class BarcodeDetector {
	constructor(options?: { formats?: string[] });
	detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
