// Pairing a phone with the computer that has the amp: the server only passes two messages between them,
// once, and forgets them. After that the two browsers talk to each other directly over the local network.
//
//   computer  POST /pair  [{id, key}]           -> { id, code, key }  a room, open for ten minutes
//   phone     POST /pair/<id|code>/offer {message}   -> 204           only the first phone gets in
//   computer  GET  /pair/<id>/offer?key=        -> { message }|204    waits up to 25 s for the phone
//   computer  POST /pair/<id>/answer {key, message}  -> 204
//   phone     GET  /pair/<id|code>/answer       -> { message }|204    waits up to 25 s for the computer
//   computer  DELETE /pair/<id>?key=            -> 204                closes the room
//
// A room has two names. The id is long and random: it is in the QR code, and whoever has it is in, as
// nobody can guess it. The six-digit code is for typing; it could be guessed, so each address gets only
// a few wrong codes. To let a paired phone back in after the connection drops, the computer opens a
// room under an id it chose and shared with the phone only (no code then). A room under that id that is
// still open is replaced only with its key: another phone that has the id cannot take the computer's place.
//
// Limits, so that one client cannot stop pairing for all: rooms in all, rooms from one address, and requests
// that wait in one room.
//
// The messages are opaque to the server. Plain Node; no packages. Used by the dev server
// (vite.config.ts) and by server/serve.ts. Behind a proxy, set TRUST_PROXY=1 so that the limits count the
// address of the client (X-Forwarded-For), not the proxy's. Other values than 1 do not trust the proxy.

import { randomBytes, randomInt } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

const ROOM_MS = 10 * 60_000;
const WAIT_MS = 25_000;
const MAX_BODY = 64 * 1024;
const MAX_ROOMS = 500;
const MAX_ROOMS_FROM_ONE = 20; // one computer needs one; a home or an office shares one address
const MAX_WAITING = 4; // the computer and the phone, and a request that is late to close
const ID = /^[0-9a-f]{32}$/;
const CODE = /^\d{6}$/;
const WRONG_CODES = 10;
const WRONG_CODES_MS = 10 * 60_000;

interface Room {
	key: string;
	from: string;
	code: string | null;
	offer: string | null;
	answer: string | null;
	until: number;
	waiting: Set<() => void>;
}

const rooms = new Map<string, Room>();
const codes = new Map<string, string>(); // six-digit code -> id
const wrong = new Map<string, { count: number; until: number }>(); // address -> wrong codes lately

function wakeAll(room: Room): void {
	for (const wake of [...room.waiting]) wake();
}

function close(id: string): void {
	const room = rooms.get(id);
	if (!room) return;
	rooms.delete(id);
	if (room.code) codes.delete(room.code);
	wakeAll(room);
}

function sweep(): void {
	const now = Date.now();
	for (const [id, room] of rooms) if (room.until < now) close(id);
	for (const [address, tally] of wrong) if (tally.until < now) wrong.delete(address);
}

function newCode(): string {
	for (;;) {
		const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
		if (!codes.has(code)) return code;
	}
}

const newId = () => randomBytes(16).toString("hex");

/**
 * Where a request comes from. Behind a proxy (TRUST_PROXY), the last address in X-Forwarded-For: the one the
 * proxy added. The addresses before it come from the client, which can write anything there.
 */
function address(req: IncomingMessage): string {
	const forwarded = process.env.TRUST_PROXY === "1" ? String(req.headers["x-forwarded-for"] ?? "") : "";
	return forwarded.split(",").pop()?.trim() || req.socket.remoteAddress || "?";
}

/** Answer, and report the request as handled. */
function reply(res: ServerResponse, status: number, body?: unknown): true {
	res.statusCode = status;
	res.setHeader("Cache-Control", "no-store");
	if (body === undefined) {
		res.end();
	} else {
		res.setHeader("Content-Type", "application/json");
		res.end(JSON.stringify(body));
	}
	return true;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown> | null> {
	let size = 0;
	const chunks: Buffer[] = [];
	for await (const chunk of req) {
		size += (chunk as Buffer).length;
		if (size > MAX_BODY) return null;
		chunks.push(chunk as Buffer);
	}
	if (size === 0) return {};
	try {
		const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
		return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

/**
 * Wait until `ready()` gives something, the room closes, or the wait runs out. Undefined when too many
 * requests wait in the room already.
 */
function waitFor(
	room: Room,
	req: IncomingMessage,
	ready: () => string | null,
): Promise<string | null | undefined> {
	const now = ready();
	if (now !== null) return Promise.resolve(now);
	if (room.waiting.size >= MAX_WAITING) return Promise.resolve(undefined);
	return new Promise((resolve) => {
		const done = () => {
			clearTimeout(timer);
			room.waiting.delete(done);
			req.off("close", done);
			resolve(ready());
		};
		const timer = setTimeout(done, WAIT_MS);
		room.waiting.add(done);
		req.on("close", done);
	});
}

/** Handle a request under /pair. Returns false for any other path, so that the caller can serve it. */
export async function handlePair(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
	const url = new URL(req.url ?? "/", "http://x");
	const [first, name = "", what, ...rest] = url.pathname.split("/").filter(Boolean);
	if (first !== "pair") return false;
	if (rest.length > 0) return reply(res, 404);
	sweep();
	const method = req.method ?? "GET";

	if (!name && method === "POST") {
		const body = await readJson(req);
		if (!body) return reply(res, 400);
		const chosen = typeof body.id === "string" && ID.test(body.id) ? body.id : null;
		const open = chosen ? rooms.get(chosen) : undefined;
		if (chosen && open) {
			if (body.key !== open.key) return reply(res, 409);
			close(chosen);
		}
		if (rooms.size >= MAX_ROOMS) return reply(res, 503);
		const from = address(req);
		let mine = 0;
		for (const room of rooms.values()) if (room.from === from) mine++;
		if (mine >= MAX_ROOMS_FROM_ONE) return reply(res, 429);
		const id = chosen ?? newId();
		const code = chosen ? null : newCode();
		const key = newId();
		const until = Date.now() + ROOM_MS;
		rooms.set(id, { key, from, code, offer: null, answer: null, until, waiting: new Set() });
		if (code) codes.set(code, id);
		return reply(res, 200, { id, code, key });
	}

	// The room, by its id or by its code. Wrong codes are counted, and too many are refused for a while.
	let id = name;
	if (CODE.test(name)) {
		const from = address(req);
		const tally = wrong.get(from);
		if (tally && tally.count >= WRONG_CODES) return reply(res, 429);
		const found = codes.get(name);
		if (!found) {
			wrong.set(from, { count: (tally?.count ?? 0) + 1, until: Date.now() + WRONG_CODES_MS });
			return reply(res, 404);
		}
		id = found;
	} else if (!ID.test(name)) {
		return reply(res, 404);
	}
	const room = rooms.get(id);
	if (!room) return reply(res, 404);
	const isComputer = (key: unknown) => key === room.key;

	if (!what && method === "DELETE") {
		if (!isComputer(url.searchParams.get("key"))) return reply(res, 403);
		close(id);
		return reply(res, 204);
	}
	if (what === "offer" && method === "POST") {
		const body = await readJson(req);
		if (typeof body?.message !== "string") return reply(res, 400);
		if (room.offer !== null) return reply(res, 409); // another phone is already in
		room.offer = body.message;
		wakeAll(room);
		return reply(res, 204);
	}
	if (what === "offer" && method === "GET") {
		if (!isComputer(url.searchParams.get("key"))) return reply(res, 403);
		const message = await waitFor(room, req, () => room.offer);
		if (message === undefined) return reply(res, 429);
		return message === null ? reply(res, rooms.has(id) ? 204 : 404) : reply(res, 200, { message });
	}
	if (what === "answer" && method === "POST") {
		const body = await readJson(req);
		if (!isComputer(body?.key)) return reply(res, 403);
		if (typeof body?.message !== "string") return reply(res, 400);
		room.answer = body.message;
		wakeAll(room);
		return reply(res, 204);
	}
	if (what === "answer" && method === "GET") {
		const message = await waitFor(room, req, () => room.answer);
		if (message === undefined) return reply(res, 429);
		if (message !== null) close(id); // both have what they need: the room is done
		return message === null ? reply(res, rooms.has(id) ? 204 : 404) : reply(res, 200, { message });
	}
	return reply(res, 405);
}
