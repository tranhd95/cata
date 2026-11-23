# Cata

An unofficial editor for the Line 6 Catalyst 60 guitar amp that runs in the browser, and the protocol
library under it. Not affiliated with, endorsed by or supported by Line 6 or Yamaha Guitar Group.

| Folder  | Package     | What it is                                                         |
| ------- | ----------- | ------------------------------------------------------------------ |
| `core/` | `cata-core` | The amp's protocol and facts; no browser, Node or MIDI-port code   |
| `web/`  | `cata-web`  | The editor page, over Web MIDI; depends on `cata-core`             |

One pnpm workspace: the web app uses the core from this repository (`workspace:*`), so a change to the
core is tested against the web app in the same run.

## Working on it

Needs Node 22 and pnpm 10.

```sh
pnpm install     # all packages, and the git hooks
pnpm dev         # build the core, then the editor at http://localhost:5173
pnpm check       # lint, typecheck and unit tests of every package
pnpm build       # the core to core/dist, the editor to web/dist
pnpm test:e2e    # the page in a real browser; needs no amp
pnpm test:amp    # against a real amp on this computer; see web/README.md
```

**Only one editor at a time.** The amp serves one editor connection. Close Catalyst Edit, other tabs
of this editor, and any other program that talks to the amp before connecting
or running `pnpm test:amp`. Two at once scrambles what is read.
