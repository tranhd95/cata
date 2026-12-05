// The only platform functions this library needs. Browsers and Node both have them.
declare function setTimeout(handler: () => void, ms: number): unknown;
declare function clearTimeout(handle: unknown): void;
declare function setInterval(handler: () => void, ms: number): unknown;
declare function clearInterval(handle: unknown): void;

// Text and compression, also built into browsers and Node (18 and later).
declare class TextEncoder {
	encode(text: string): Uint8Array;
}
declare class TextDecoder {
	decode(bytes: Uint8Array): string;
}
interface ByteStream {
	readonly writable: {
		getWriter(): { write(chunk: Uint8Array): Promise<void>; close(): Promise<void> };
	};
	readonly readable: {
		getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }>; cancel(): Promise<void> };
	};
}
declare const CompressionStream: new (format: "deflate") => ByteStream;
declare const DecompressionStream: new (format: "deflate") => ByteStream;
