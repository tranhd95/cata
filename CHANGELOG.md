# Changelog

This file records the important changes to Cata. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The version numbers follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Cata connects to a Catalyst 100 or 200 as that model. These models have the same MIDI table as the
  Catalyst 60 with firmware 2, so Cata should work with them. They are not tested, so the page shows
  **Not tested** and a warning.
- Preset and set files that you save from a Catalyst 100 or 200 are for that model.

### Changed

- The welcome dialog and the documents tell which amps Cata supports: firmware 2.02, tested on the
  Catalyst 60.

## [0.1.1] - 2026-12-05

### Changed

- In the demo, the button in the header leaves the demo. The start screen then tells you that you left
  the demo, and the Back button of the browser does not go into the demo again.

## [0.1.0] - 2026-12-05

The first public version.

### Added

- An editor in the browser for the Line 6 Catalyst 60 (firmware 2.02), over Web MIDI.
- All the controls of the amp, with the advanced effect settings, in the units of Catalyst Edit.
- Changes on the amp show on the page: knobs that you turn and presets that you select.
- Drafts for each preset, and a list of the changes before Cata saves.
- A preset manager: rename, copy, move, swap, save all and discard all.
- A library of presets in the browser.
- Catalyst Edit files: one preset (`.catl6p`) and a set of twelve (`.catl6a`).
- A phone remote: pair a phone with a QR code or a six-digit code, over WebRTC on the local network.
- An installable app (PWA).
- A demo amp: try Cata without an amp, in all browsers (`?demo`).
- `cata-core`: a protocol library without platform code, for other programs.
- Tests in Chromium, Firefox and WebKit, and tests on a real amp.

[Unreleased]: https://github.com/tranhd95/cata/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/tranhd95/cata/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/tranhd95/cata/releases/tag/v0.1.0
