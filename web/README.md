# cata-web

Unofficial browser editor for the Line 6 Catalyst 60. It talks to the amp straight from the browser tab
over Web MIDI: no install, no account. Not affiliated with, endorsed by or supported by Line 6 or Yamaha
Guitar Group. Tested only on a Catalyst 60 with firmware 2.02.

## What it does

- **Every control of the amp**, in the units Catalyst Edit shows, with explanations on hover. Knobs
  turned on the amp, and presets picked with its buttons, show up here.
- **Changes are marked:** a control that differs from the saved preset is highlighted with the saved
  value; click that, or double-click the dial, to go back.
- **Preset manager:** edit a preset, go to another, come back; the changes are kept as a draft until
  you save. Rename, copy, swap by dragging, Save all, Discard all.
- **Library in the browser** for presets that are not on the amp, kept across reloads. The browser can
  clear it, so export it for a copy of your own.
- **Catalyst Edit files:** one preset (`.catl6p`) or all twelve (`.catl6a`), both ways.
- **Readout** of the bank and channel the amp is on, and a warning on an amp it was not tested on.
- **A phone as a remote:** pair a phone on the same Wi-Fi with the computer that has the amp, and use the
  whole page from the phone. See below.
- **Installable:** Chrome on Android (and on a computer) offers to install it as an app, from the
  site over HTTPS. It then opens full screen from the home screen.

Use it in Chrome or Edge on a computer (Android should work too; untested). Safari, and every browser
on iPhone and iPad, have no Web MIDI.

## Running it

From the repository's top folder:

```sh
pnpm install
pnpm dev         # builds the core, then http://localhost:5173
```

Allow MIDI when the browser asks. **Only one editor at a time:** close Catalyst Edit, other tabs of
this editor and any other program that talks to the amp first, and use **Disconnect** here before you
open Catalyst Edit.

**No amp at hand?** Open http://localhost:5173/?sim on the dev server. A simulated Catalyst 60
(`src/dev/simAmp.ts`) shows up as a found amp and answers like the real one, with twelve presets. In
the console, `simAmp.turn("gain", 80)` turns a knob on the "amp", `simAmp.unplug()` pulls the cable,
and `simAmp.reset()` brings back its factory presets. It is not in the production build.

## Pairing a phone

The computer keeps the amp; the phone becomes a remote for it. On the computer, choose **Pair a phone**.
On the phone, scan the code with the camera, or open Cata and choose **Pair** (scan it in the page, or
type the six digits). The phone is in at once and can do everything the page can.

- The code is the proof: the QR code holds a long random link nobody can guess, and the six digits work
  only for a few wrong tries per network address (set `TRUST_PROXY=1` behind a proxy). Show the code
  only to your own phone; the computer shows which device is paired, and **Unpair** ends it.- The server only passes one message each way to start the connection (`server/signal.ts`). Everything
  after that goes straight between the two browsers over WebRTC, with no relay and no STUN server, so
  the phone and the computer **must be on the same Wi-Fi network, with any VPN off** (or the browser
  excluded from it: with a VPN on, the browser only offers the VPN's address).
- One phone at a time. A code works once, for ten minutes. **Unpair** on either side ends it.
- If the connection drops, or either tab reloads, the phone gets back in on its own while the computer's tab
  stays open. Scanning inside the page needs HTTPS (the camera) and Chrome's barcode reader.

To try it in development, the phone must reach the dev server: run `pnpm dev:pair` (Vite on the local
network; the pairing link then names this computer's address instead of localhost).

## Working on it

In this folder:

```sh
pnpm check       # lint and typecheck
pnpm build       # production build in dist/
pnpm serve       # dist/ and the pairing messages: node server/serve.ts, port $PORT or 8080
pnpm test:e2e       # the page in a real browser (Chromium); needs no amp and changes nothing
pnpm test:browsers  # the same in Chromium, Firefox and WebKit
pnpm test:amp       # the page against a real amp on this computer (see below)
```

Run `pnpm exec playwright install chromium firefox webkit` once before the first browser test. CI runs
the page tests in all three engines on every push and pull request; the amp tests run only here.

WebKit is the engine of Safari and of every browser on an iPhone, but Playwright's WebKit is not Safari
itself. On Windows, its WebKit has no WebRTC and its Firefox finds no network address on a localhost
page, so the pairing tests skip themselves in those two there; on Linux (CI) and macOS they run.

On some Windows builds Playwright's Firefox does not start from its usual folder under `AppData\Local`
("side-by-side configuration is incorrect"). Install the browsers elsewhere and point Playwright there:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$HOME\.cache\ms-playwright"
pnpm exec playwright install chromium firefox webkit
pnpm test:browsers
```

Set `PLAYWRIGHT_BROWSERS_PATH` as a user environment variable to keep it.

### Before a release, on real phones

Emulated phones miss some things, iPhone Safari most of all. A few minutes on a real iPhone and a real
Android phone, on the same Wi-Fi as the computer with the amp:

1. Pair by scanning the QR code, then again by typing the six digits. Once with Cata open in Chrome
   or Edge on the computer, once in Firefox.
2. Turn a knob on the phone: the amp follows. Turn one on the amp: the phone follows.
3. Load another preset, change something, save it; discard a change.
4. Turn the phone sideways and back; lock it for a minute and unlock: it reconnects, or says how to.
5. Nothing sticks out past the screen edge, and every button is easy to hit with a thumb.

To host it, serve `dist/` over HTTPS and pass `/pair` requests to `server/serve.ts` (or run that
server behind the HTTPS proxy for everything). Without `/pair` the page works, except pairing.

**`pnpm test:amp` loads, renames, swaps and saves presets on the amp.** To leave it as it was, it first
reads all twelve presets twice and goes on only if both reads agree. At the end it compares the amp
with that copy and writes the copy back if anything differs, whether the tests passed or not. A sound
that was not saved to a preset is lost. The sets it reads are kept in `e2e/.from-amp/`, which git
ignores.

## Dependencies

One package ships to users: Preact, which has no dependencies of its own. Everything else is
development tooling. Keep it that way: prefer what the browser already has.

## Layout

| File                 | What it does                                                                    |
| -------------------- | ------------------------------------------------------------------------------- |
| `src/webmidi.ts`     | The `Transport` for `cata-core`: the amp's Web MIDI ports                       |
| `src/device.ts`      | The amp as the page sees it: connect, set, save, files                          |
| `src/pair/`          | Pairing: the WebRTC link, the computer's side, the phone's remote amp           |
| `src/qr.ts`          | QR codes for the pairing link                                                   |
| `server/`            | The pairing messages (`signal.ts`) and a small production server (`serve.ts`)   |
| `src/ui/store.ts`    | The page's state, and the actions that change it                                |
| `src/ui/manager.ts`  | The preset manager: drafts, the library, what is read and written when          |
| `src/ui/storage.ts`  | The library and drafts in the browser's database                                |
| `src/ui/describe.ts` | Labels, ranges, units and explanations of each control                          |
| `src/ui/files.ts`    | Preset, set and library files                                                   |
| `src/ui/*.tsx`       | Components: knob, cards, signal chain, readout, presets sidebar, dialogs        |
| `e2e/`               | Playwright tests, without (`*.panel.spec.ts`) and with (`*.amp.spec.ts`) an amp |
