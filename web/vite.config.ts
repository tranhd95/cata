import { execFileSync } from "node:child_process";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import type { Connect } from "vite";
import { defineConfig } from "vite";
import root from "../package.json" with { type: "json" };
import { handlePair } from "./server/signal.ts";

// The version of this build, decided one time: the page shows it, and the build writes it to
// dist/version.json. The first of these that is available:
// 1. APP_VERSION, for a build without git, for example in Docker (`--build-arg APP_VERSION=...`).
// 2. `git describe`: 0.1.1 at the tag v0.1.1, 0.1.1-3-gf10fb01 three commits after it, and -dirty at the
//    end with uncommitted changes. Without tags (a shallow clone) it is only the commit, f10fb01.
// 3. The version in the root package.json.
function buildVersion(): string {
	const given = process.env.APP_VERSION?.trim();
	if (given) return given.replace(/^v/, "");
	try {
		const described = execFileSync("git", ["describe", "--tags", "--always", "--dirty"], {
			cwd: fileURLToPath(new URL(".", import.meta.url)),
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		}).trim();
		if (described) return described.replace(/^v/, "");
	} catch {
		// No git, or not in a repository: use the package version.
	}
	return root.version;
}

const version = buildVersion();

// The dev server also passes the pairing messages, the way server/serve.ts does in production.
const pair: Connect.NextHandleFunction = (req, res, next) => {
	handlePair(req, res).then((handled) => {
		if (!handled) next();
	}, next);
};

// With `pnpm dev:pair` (vite --host) a phone on the same Wi-Fi can open the dev server: the pairing link
// then names this computer's address on the network instead of localhost.
// A VPN, WSL or a virtual machine also add addresses, which a phone cannot reach: prefer Wi-Fi and
// Ethernet, then private home ranges. PAIR_HOST=192.168.1.20 picks one by hand.
function lanAddress(): string {
	if (process.env.PAIR_HOST) return process.env.PAIR_HOST;
	const virtual =
		/vpn|vethernet|wsl|hyper-v|virtual|vmware|vbox|docker|tailscale|zerotier|tun|tap|utun|bridge/i;
	const candidates = Object.entries(networkInterfaces()).flatMap(([name, nets]) =>
		(nets ?? [])
			.filter((net) => net.family === "IPv4" && !net.internal && !net.address.startsWith("169.254."))
			.map((net) => ({ name, address: net.address })),
	);
	const score = ({ name, address }: { name: string; address: string }) =>
		(virtual.test(name) ? 0 : 4) +
		(/wi-?fi|wlan|wireless|ethernet|^en|^eth/i.test(name) ? 2 : 0) +
		(address.startsWith("192.168.") ? 1 : 0);
	return candidates.sort((a, b) => score(b) - score(a))[0]?.address ?? "";
}

const lan = process.argv.includes("--host") ? lanAddress() : "";

export default defineConfig({
	define: { __PAIR_HOST__: JSON.stringify(lan), __APP_VERSION__: JSON.stringify(version) },
	plugins: [
		{
			name: "cata-pair",
			configureServer: (server) => void server.middlewares.use(pair),
			configurePreviewServer: (server) => void server.middlewares.use(pair),
		},
		{
			// GET /version.json tells which build a server has: { "version": "0.1.1-3-gf10fb01" }.
			// Deployment scripts use this file and its shape.
			name: "cata-version",
			apply: "build",
			generateBundle() {
				this.emitFile({
					type: "asset",
					fileName: "version.json",
					source: `${JSON.stringify({ version })}\n`,
				});
			},
		},
	],
});
