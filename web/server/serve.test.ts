// The production server (serve.ts) with the built page. Run `pnpm build` first, then `pnpm test:server`.
// Node's own test runner, no packages. The page tests use the Vite dev server, which answers differently.

import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const ASSETS = fileURLToPath(new URL("../dist/assets/", import.meta.url));
let server: ChildProcess;
let base = "";

function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const probe = createServer();
		probe.once("error", reject);
		probe.listen(0, "127.0.0.1", () => {
			const address = probe.address();
			const port = typeof address === "object" && address !== null ? address.port : 0;
			probe.close(() => resolve(port));
		});
	});
}

before(async () => {
	const port = await freePort();
	base = `http://127.0.0.1:${port}`;
	server = spawn(
		process.execPath,
		["--experimental-strip-types", fileURLToPath(new URL("serve.ts", import.meta.url))],
		{ env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" }, stdio: ["ignore", "pipe", "inherit"] },
	);
	// serve.ts writes one line when it listens.
	await new Promise<void>((resolve, reject) => {
		server.once("exit", (code) => reject(new Error(`serve.ts stopped with code ${code}.`)));
		server.stdout?.once("data", () => resolve());
	});
});

after(() => {
	server.kill();
});

test("the page is at / and at /?demo", async () => {
	for (const path of ["/", "/?demo"]) {
		const res = await fetch(base + path);
		assert.equal(res.status, 200, path);
		assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8", path);
		assert.equal(res.headers.get("cache-control"), "no-cache", path);
		assert.match(await res.text(), /<title>Cata<\/title>/, path);
	}
});

test("a built file is served, and kept in the cache", async () => {
	const script = readdirSync(ASSETS).find((name) => name.endsWith(".js"));
	assert.ok(script, "dist/assets has no script. Run pnpm build first.");
	const res = await fetch(`${base}/assets/${script}`);
	assert.equal(res.status, 200);
	assert.equal(res.headers.get("content-type"), "text/javascript; charset=utf-8");
	assert.equal(res.headers.get("cache-control"), "public, max-age=31536000, immutable");
});

test("a path that is not a file gets 404, not the page", async () => {
	for (const path of ["/does-not-exist", "/robots.txt", "/.well-known/security.txt", "/assets/missing.js"]) {
		const res = await fetch(base + path);
		assert.equal(res.status, 404, path);
		assert.equal(await res.text(), "", path);
	}
});

test("a path out of dist/ gets 404", async () => {
	const res = await fetch(`${base}/%2e%2e/package.json`);
	assert.equal(res.status, 404);
});

test("text and version files have their types", async () => {
	const text = await fetch(`${base}/third-party-notices.txt`);
	assert.equal(text.status, 200);
	assert.equal(text.headers.get("content-type"), "text/plain; charset=utf-8");
	const version = await fetch(`${base}/version.json`);
	assert.equal(version.headers.get("content-type"), "application/json");
	assert.equal(typeof ((await version.json()) as { version: unknown }).version, "string");
});
