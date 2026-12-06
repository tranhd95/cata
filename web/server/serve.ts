// The production server: the built page (dist/) and the pairing messages (signal.ts). Plain Node, no packages.
//   pnpm build && node --experimental-strip-types server/serve.ts      (PORT, default 8080)
// HOST: the address to listen on. Not set: all addresses of the computer (as Docker needs).

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handlePair } from "./signal.ts";

const ROOT = fileURLToPath(new URL("../dist/", import.meta.url));
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST || undefined;

const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".ico": "image/x-icon",
	".json": "application/json",
	".webmanifest": "application/manifest+json",
	".woff2": "font/woff2",
	".txt": "text/plain; charset=utf-8",
	".xml": "application/xml; charset=utf-8",
};

async function file(path: string): Promise<string | null> {
	const full = normalize(join(ROOT, path));
	if (!full.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) return null;
	try {
		return (await stat(full)).isFile() ? full : null;
	} catch {
		return null;
	}
}

createServer(async (req, res) => {
	res.setHeader("X-Content-Type-Options", "nosniff");
	res.setHeader("Referrer-Policy", "no-referrer");
	try {
		if (await handlePair(req, res)) return;
		if (req.method !== "GET" && req.method !== "HEAD") {
			res.statusCode = 405;
			res.end();
			return;
		}
		const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
		// The page has one address, "/" (the state is in ?demo and #pair=). Thus a path that is not a file
		// gets 404, not the page: else each address, also /robots.txt, looks like the start page.
		const found = await file(path === "/" ? "index.html" : path);
		if (!found) {
			res.statusCode = 404;
			res.end();
			return;
		}
		res.setHeader("Content-Type", TYPES[extname(found)] ?? "application/octet-stream");
		// Built files carry a hash in their name and never change; the page itself is always fetched again.
		res.setHeader(
			"Cache-Control",
			found.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
		);
		if (req.method === "HEAD") {
			res.end();
			return;
		}
		createReadStream(found).pipe(res);
	} catch {
		if (!res.headersSent) res.statusCode = 500;
		res.end();
	}
}).listen(PORT, HOST, () => console.log(`Cata on http://${HOST ?? "localhost"}:${PORT}`));
