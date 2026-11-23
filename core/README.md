# cata-core

Unofficial protocol library for the Line 6 Catalyst 60 guitar amp: what the amp understands, and the
facts about it. No MIDI port, no UI, no Node or browser APIs; the program using it supplies the
connection.

Not affiliated with, endorsed by or supported by Line 6 or Yamaha Guitar Group. Tested only on a
Catalyst 60 with firmware 2.02; another firmware may behave differently.

## Using it

The program supplies a `Transport`: a way to send one complete MIDI message, and to hear the amp's.

```ts
import { Amp, type Transport } from "cata-core";

const transport: Transport = {
	send: (message) => output.send(message),
	onMessage: (listener) => {
		input.onmidimessage = (event) => listener(event.data);
		return () => {
			input.onmidimessage = null;
		};
	},
};

const amp = new Amp(transport, { onChange: (a) => render(a.state) });
await amp.connect(); // identity, model and firmware check, full read; then it follows the amp
amp.info; // { model: true, firmware: "2.02", tested: true }

await amp.setTone({ amp: "Chime", gain: 40, fx2Model: "Hall" }); // main controls, 0-100 %
await amp.setEffect("fx2", "Decay", 70); // advanced settings, in the units Catalyst Edit shows
await amp.recall(4); // 0 = Manual, 1-12 = 1A ... 6B
const set = await amp.exportSet("My presets"); // all twelve, as a Catalyst Edit .catl6a
```

`Amp` is the usual entry point. Under it, `Session` is one conversation with the amp (one command at a
time, each with its reply). Everything else is pure functions.

## What is in it

| File                     | What it does                                                                   |
| ------------------------ | ------------------------------------------------------------------------------ |
| `src/data/catalyst60.ts` | The facts: models, control change numbers, editor ids, scales of steps         |
| `src/amp.ts`             | The amp as an object: connect, follow, set, recall, save, preset and set files |
| `src/session.ts`         | One conversation with the amp over a `Transport`                               |
| `src/codec.ts`           | Editor protocol frames and their 7-bit packing                                 |
| `src/commands.ts`        | Editor protocol commands as data, and readers for the replies                  |
| `src/cc.ts`              | Main controls as MIDI control changes, in the order the amp needs              |
| `src/settings.ts`        | Advanced settings: names, units, ranges, stored value to shown value and back  |
| `src/state.ts`           | The amp's state from the values it reports                                     |
| `src/preset.ts`          | Catalyst Edit preset files (`.catl6p`)                                         |
| `src/set.ts`             | Catalyst Edit sets of twelve (`.catl6a`), with the platform's own zlib         |
| `src/bank.ts`            | Presets with drafts: saved and changed versions, rename, move, swap, copy      |

## Working on it

From the repository's top folder, `pnpm install` once. Then, in this folder:

```sh
pnpm check       # lint, typecheck, tests
pnpm format      # fix formatting and lint findings
pnpm build       # emit dist/, which the web editor uses
pnpm test:watch  # run the tests again on every change
```

TypeScript (strict), Biome, Vitest. No runtime dependencies; keep it that way.

## Tests

- **Expected values:** `test/golden.json` holds the expected bytes and values: frames, control
  changes, state, settings, and preset and set files byte for byte.
- **Units:** the advanced settings are checked value by value against how they are shown to a player
  (dB, ms, Hz, semitones, note lengths).
- **A simulated amp** (`test/amp.test.ts`) runs the `Amp` class end to end: connecting after idle,
  following, saving, preset and set files, and a keep-alive running during a full read.

## Known issues

- **The amp serves one editor at a time.** While a program holds a session (after `Amp.connect()`),
  Catalyst Edit cannot start, and a session opened here cuts Catalyst Edit off. Two programs talking to
  the amp at once (another tab, another tool) scramble what is read. Disconnect one before starting the
  other.
- **A preset can only be read by loading it.** `Amp.exportSet` makes each preset the current sound in
  turn and reads it, about 1.4 s each, and you hear it.
- **Some readouts differ from Catalyst Edit:** delay time is in ms where it shows seconds, and a few
  settings stay in percent.
