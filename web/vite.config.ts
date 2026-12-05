import { networkInterfaces } from "node:os";
import type { Connect } from "vite";
import { defineConfig } from "vite";
import pkg from "./package.json" with { type: "json" };
import { handlePair } from "./server/signal.ts";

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
	define: { __PAIR_HOST__: JSON.stringify(lan), __APP_VERSION__: JSON.stringify(pkg.version) },
	plugins: [
		{
			name: "cata-pair",
			configureServer: (server) => void server.middlewares.use(pair),
			configurePreviewServer: (server) => void server.middlewares.use(pair),
		},
	],
});
