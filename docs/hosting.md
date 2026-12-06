# Hosting

This document tells you why and how to put Cata on a server. You do not need a server to use Cata:
[usecata.app](https://usecata.app) is a hosted copy, and `pnpm dev` runs Cata on your own computer. See
the [quick start](../README.md#quick-start).

## Why host Cata

The browser communicates with the amp directly, over USB. The server never touches the amp, the presets
or the library. It does only two things:

- It sends the files of the page.
- When you pair a phone, it passes two messages between the phone and the computer. After that, the two
  devices communicate directly.

Host Cata if you want to:

- Use a copy that you control, for example a changed copy, or a fixed version.
- Let other people, for example your band, use your copy.

For all other uses, [usecata.app](https://usecata.app) is sufficient. You can pair a phone and install
Cata as an app from it.

## Requirements

- **HTTPS and a domain name.** Browsers allow Web MIDI and app installation only on HTTPS sites and on
  `localhost`. A domain name that points to the server lets the proxy get a trusted certificate.
- **Docker, or Node.js 22.**
- **One server process.** The server keeps the pairing messages in memory. Do not run more than one
  process.

> [!NOTE]
> A server that only your local network can reach cannot easily get a certificate that phones trust.
> Use a domain name, or use `pnpm dev` on the computer that is connected to the amp.

## The server

[`web/server/serve.ts`](../web/server/serve.ts) is a small Node.js server with no packages. It serves
the built page (`web/dist/`) and the pairing messages (`/pair`).

| Setting       | Default | Effect                                                                                 |
| ------------- | ------- | -------------------------------------------------------------------------------------- |
| `PORT`        | `8080`  | The port of the server                                                                 |
| `HOST`        | not set | The address that the server listens on. Not set: all addresses                         |
| `TRUST_PROXY` | not set | Set it to `1` behind a proxy. Do not set it without a proxy. Other values do not count |

**Why `TRUST_PROXY`?** The server accepts only ten wrong six-digit codes from one address in ten
minutes. Behind a proxy, all requests come from the address of the proxy. Thus one person who types
wrong codes would stop typed codes for all people. With `TRUST_PROXY=1`, the server reads the address of
the client from the `X-Forwarded-For` header that the proxy adds. Without a proxy, a client could write
a false address in that header, so the setting is off by default.

The server also limits the pairing rooms: 500 in all, 20 from one address, and four requests that wait
in one room. These limits also count the address of the client, so they also need `TRUST_PROXY=1`
behind a proxy.

> [!IMPORTANT]
> With `TRUST_PROXY=1`, clients must reach the server only through the proxy. A client that reaches the
> server directly can write any address in `X-Forwarded-For`, and the limits do not stop it.

## Recipe: Docker and Caddy

[Caddy](https://caddyserver.com/) is a web server that gets HTTPS certificates automatically. This
recipe runs Cata and Caddy with Docker Compose.

1. Point your domain name (for example `cata.example.com`) to the server.
2. Open the ports 80 and 443 on the server.
3. Make a folder on the server. Put these two files in it:

   `compose.yaml`:

   ```yaml
   services:
     cata:
       build: https://github.com/tranhd95/cata.git#main
       environment:
         TRUST_PROXY: "1"
       restart: unless-stopped
     caddy:
       image: caddy:2
       ports:
         - "80:80"
         - "443:443"
         - "443:443/udp"
       volumes:
         - ./Caddyfile:/etc/caddy/Caddyfile:ro
         - caddy-data:/data
       restart: unless-stopped
   volumes:
     caddy-data:
   ```

   `Caddyfile` (use your domain name):

   ```caddyfile
   cata.example.com {
   	reverse_proxy cata:8080
   }
   ```

4. In the folder, start the two services:

   ```sh
   docker compose up -d
   ```

5. Open `https://cata.example.com`. Caddy gets the certificate when the first request arrives.

To update Cata to the latest version on `main`:

```sh
docker compose build --pull cata
docker compose up -d
```

## A different proxy

You can use a different proxy, for example nginx or Traefik. The proxy must:

1. Serve HTTPS.
2. Send all paths to the server, also `/pair`.
3. Wait at least 30 seconds for a response. A pairing request can wait 25 seconds for the other device.
4. Add the address of the client to `X-Forwarded-For`. Most proxies do this. Then set `TRUST_PROXY=1`.

## Without Docker

In the top folder of the repository:

```sh
pnpm install --frozen-lockfile
pnpm build
cd web
HOST=127.0.0.1 TRUST_PROXY=1 PORT=8080 pnpm serve
```

`HOST=127.0.0.1` lets only programs on the same computer, such as the proxy, connect to the server.

Put a proxy with HTTPS in front of it. With Caddy, the `Caddyfile` contains
`reverse_proxy localhost:8080`.

## Static hosting

You can also put `web/dist/` on a static host. Then send the requests to `/pair` to `serve.ts`.
Without `/pair`, all functions of the page operate, but you cannot pair a phone.

The page uses no external sites: no CDN, no fonts from other servers and no analytics.
