# Cata

Cata is an unofficial editor for the Line 6 Catalyst 60 guitar amp. It runs in a web browser and
connects to the amp over USB with Web MIDI. You do not install a program, and you do not make an
account. A phone on the same Wi-Fi network can control the amp through the computer.

> [!IMPORTANT]
> Cata is not affiliated with, endorsed by or supported by Line 6 or Yamaha Guitar Group. Cata is
> tested only on a Catalyst 60 with firmware 2.02. Use it at your own risk.

## Features

- **All the controls of the amp**, with the advanced effect settings, in the units that Catalyst Edit
  shows. Each control has an explanation.
- **Changes on the amp show on the page.** When you turn a knob or select a preset on the amp, Cata
  shows it.
- **Drafts.** Cata keeps your changes to each preset until you save or discard them. Before Cata saves,
  it shows a list of the changes.
- **Preset manager.** Rename, copy, move and swap presets. Save or discard all changes in one step.
- **Library.** Keep presets in the browser that are not on the amp.
- **Catalyst Edit files.** Open and save one preset (`.catl6p`) or a set of twelve (`.catl6a`).
- **Phone remote.** Pair a phone with a QR code or a six-digit code. The phone gets the full page.
- **Installable.** Install Cata as an app from a site that uses HTTPS.

## Browser support

| Browser                                    | On the computer with the amp | On a paired phone |
| ------------------------------------------ | ---------------------------- | ----------------- |
| Chrome, Edge                               | Yes                          | Yes               |
| Chrome on Android                          | Not tested                   | Yes               |
| Firefox                                    | Not tested                   | Yes               |
| Safari, and all browsers on iPhone or iPad | No: no Web MIDI              | Yes               |

## Quick start

Cata has no public site at this time. Run it on your computer:

1. Install [Node.js 22](https://nodejs.org/) and [pnpm 10](https://pnpm.io/installation).
2. Get the code and start the editor:

   ```sh
   git clone https://github.com/tranhd95/cata.git
   cd cata
   pnpm install
   pnpm dev
   ```

3. Close Catalyst Edit.
4. Connect the amp to the computer with a USB cable.
5. Open <http://localhost:5173> in Chrome or Edge.
6. Click the amp on the start screen. Allow MIDI when the browser asks.

You have no amp? Open <http://localhost:5173/?sim> to use a simulated amp.

## Documentation

| Document                             | Contents                                                          |
| ------------------------------------ | ----------------------------------------------------------------- |
| [User guide](docs/user-guide.md)     | Connect, edit, presets, files, phone remote, limits, problems     |
| [Architecture](docs/architecture.md) | The packages, the transport, the amp's protocol, pairing          |
| [Testing](docs/testing.md)           | Unit tests, the simulated amp, browser tests, tests on a real amp |
| [Hosting](docs/hosting.md)           | Build Cata and serve it over HTTPS, with pairing                  |
| [`cata-core`](core/README.md)        | The protocol library, for other programs                          |
| [`cata-web`](web/README.md)          | The editor page: scripts and files                                |
| [Contributing](CONTRIBUTING.md)      | Report a problem, prepare a change, rules, how to write text      |
| [Security](SECURITY.md)              | Report a vulnerability                                            |
| [Changelog](CHANGELOG.md)            | The important changes                                             |

## Repository

| Folder  | Package     | Contents                                                         |
| ------- | ----------- | ---------------------------------------------------------------- |
| `core/` | `cata-core` | The amp's protocol and data. No browser, Node or MIDI port code. |
| `web/`  | `cata-web`  | The editor page over Web MIDI, and the pairing server.           |
| `docs/` |             | The documentation.                                               |

`DESIGN.md` and `PRODUCT.md` are inputs for the design tool that made the page. See
[docs/architecture.md](docs/architecture.md#design-files).

## License

Cata uses the [MIT License](LICENSE).

Line 6, Catalyst and Catalyst Edit are trademarks of Yamaha Guitar Group, Inc. Cata uses these names
only to identify the amp that it works with.
