---

version: 1
slug: "src-ui-app-tsx"
primary_target: "src/ui/App.tsx"
related_targets: ["src/ui/style.css","src/ui/Knob.tsx","src/ui/Chain.tsx","src/ui/Cards.tsx","src/ui/Rail.tsx","src/ui/Readout.tsx","src/ui/Start.tsx","src/ui/Welcome.tsx","src/ui/Presets.tsx","src/ui/PresetMenu.tsx","src/ui/Pair.tsx","src/ui/dialogs.tsx","src/ui/tooltip.ts"]
---

# Surface Brief — Cata Controls Manager (`web/src/ui/App.tsx`)

- **Scope**: Main Cata web application (`web/src/ui/*`, desktop `1440×900` & phone `390×844`, Light & Dark themes, plus Welcome, Start/Pair, Presets, and Dialogs).
- **Visitor mode**: **Operate**
- **Audience & job**: Line 6 Catalyst 60 players sculpting tones at home on desktop USB MIDI and tweaking live/rehearsing one-handed from a paired phone over WebRTC.
- **Constraints**: Preact only (zero extra runtime dependencies or external CDNs), clean modern UI with strictly no skeuomorphic hardware / VST3 / Winamp 2003 cosplay, preserve existing Web MIDI, WebRTC pairing, `.catl6p`/`.catl6a` file I/O, and Playwright e2e compatibility.

## Direction contract

**THESIS**: A calm, razor-clear studio track-sheet control console paired with a live node-and-connector signal chain ribbon — refusing both skeuomorphic VST3 hardware cosplay and warm-stone default SaaS cards so every tone decision scans in a glance on desktop or phone.

**OWN-WORLD**: Mineral-neutral cool planes (`#f6f7f9` / `#eceff4` tinted preset rail / `#ffffff` workspace in daylight; `#0e1116` / `#131720` / `#151922` in dim rehearsal rooms), zero nested cards (`1px` architectural hairlines separate every deck), surgical cobalt focus (`#1d4ed8` / `#60a5fa`), amber unsaved-diff indicators (`#b45309` / `#fbbf24`), WCAG AA Catalyst FX category tokens, crisp `tabular-nums` monospace readouts (`2A`, `BPM`, `dB`, `ms`, 6-digit pairing codes), flat calibrated vector rotary dials, and a cohesive flat effect-bypass toggle replacing the 3D stompbox.

**STORY**: A player opens Cata, connects by USB or pairs a phone first on mobile, immediately reads their live signal path (`Gate ─ Amp ─ FX1 ─ FX2  ∥ Direct Out`), dials any knob immediately without hidden hold traps or thumb obstruction, reads plain-English musical tips safely across mouse/touch/keyboard, and commits presets to hardware flash only after seeing clear parameter diffs.

**FIRST VIEWPORT**: Desktop pairs a resizable tinted preset rail (`M`, `1A–6B`, library, diff-backed Save All) on the left with a crisp utility header (brand, Undo, Tap Tempo, Theme toggle, Pair, Read, Connection), a single-row bordered node-and-connector signal-chain ribbon with `Direct Out` branched in parallel (`∥`), and a 2-column CSS Grid placing Amp full-width above FX1 and FX2 side-by-side. Phone (`390×844`) shows a compact preset header, 2-column Bank 1/2 amp roster, immediate vertical-drag knobs with an elevated thumb-safe value HUD pill and fine-adjust bar, and a fixed thumb-zone bottom bar uniting the `2A` readout/presets trigger with the 5 signal-chain stops.

**FORM**: Studio Track Sheet (position 1 of 7, IMPECCABLE'S PICK), blended with the structured node-and-connector signal-chain ribbon per user direction; seed:463e229cf21d3500.

**FINISH**: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
