# Hosting

This document tells you how to put Cata on a server. You do not need a server to use Cata on your own
computer: `pnpm dev` is sufficient. See the [quick start](../README.md#quick-start).

## Requirements

- **HTTPS.** Browsers give Web MIDI, the camera and app installation only to secure sites. `localhost`
  counts as secure. All other addresses need HTTPS.
- **Node 22** for the pairing server. The page itself is static files.
- **One server process.** The pairing server keeps the pairing rooms in memory. Do not run more than
  one process behind a load balancer.

## Build

In the top folder:

```sh
pnpm install --frozen-lockfile
pnpm build
```

The page goes to `web/dist/`.

## Serve

`web/server/serve.ts` is a small server with no packages. It serves `web/dist/` and the pairing
messages under `/pair`.

```sh
cd web
PORT=8080 pnpm serve
```

Put a reverse proxy with HTTPS in front of it, and send all requests to it. If the proxy sets the
`X-Forwarded-For` header, set `TRUST_PROXY=1`.

| Variable      | Default | Effect                                                                                                                                               |
| ------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`        | `8080`  | The port of the server                                                                                                                               |
| `TRUST_PROXY` | not set | Set to `1` behind a proxy. The limit on wrong pairing codes then uses the address of the phone from `X-Forwarded-For`, not the address of the proxy. |

> [!CAUTION]
> Do not set `TRUST_PROXY` without a proxy. A client can then send a false address and try an
> unlimited quantity of pairing codes.

The server sends the files in `assets/` with a cache time of one year, because their names contain a
hash. It sends all other files with `Cache-Control: no-cache`.

## Static hosting

You can also put `web/dist/` on a static host. Then send the requests to `/pair` to `serve.ts`, or to a
server that uses `web/server/signal.ts`. Without `/pair`, all functions of the page operate, but you
cannot pair a phone.

The page uses no external sites: no CDN, no fonts from other servers and no analytics.
