# Safari-AutoPip-Extension

Automatically enable Picture-in-Picture (PiP) in Safari when switching tabs or apps,
plus a manual toggle on **⌥P** (alt-P). Targets any HTML5 `<video>` site; DRM / iframe
players are the hard cases.

## Status

- [x] Research — Safari PiP API surface, gesture rules, extension constraints
- [x] Probe — Prime Video player architecture (why it's blocked)
- [ ] Build — Xcode host app + Safari Web Extension bundle
- [ ] Support matrix — per-site selectors + fallbacks

## Key findings (TL;DR)

- Safari is the **only** browser that allows programmatic PiP **without** a user
  gesture, via `HTMLVideoElement.webkitSetPresentationMode('picture-in-picture')`.
  This is what makes auto-on-tab-switch possible at all; Chrome/Firefox require
  transient user activation for `requestPictureInPicture()`.
- Reference implementation: [`vordenken/AutoPiP`](https://github.com/vordenken/AutoPiP) (GPLv3).
- Prime Video is **not generically supportable**: the video lives in a cross-origin
  iframe behind Amazon's own `ATVWebPlayerSDK`, with its own feature-flagged PiP and
  FairPlay DRM. See the probe notes.

## Docs

- [`docs/research/safari-pip.md`](docs/research/safari-pip.md) — how Safari PiP works, APIs, gesture rules
- [`docs/research/prime-video-probe.md`](docs/research/prime-video-probe.md) — Prime Video player probe (evidence)
- [`docs/compatibility.md`](docs/compatibility.md) — per-site support matrix
- [`docs/architecture.md`](docs/architecture.md) — proposed architecture
- [`docs/site-selectors.md`](docs/site-selectors.md) — video-detection plan (hints + ranking heuristic)

## Build

See [`BUILDING.md`](BUILDING.md). Scaffold layout:

```
SafariAutoPip.xcodeproj/          # Xcode project (app + extension targets)
SafariAutoPip/                    # host app (Swift, programmatic UI)
SafariAutoPip Extension/
  Resources/                      # manifest, content.js, popup, i18n, icons
```

## License note

Architecture is informed by AutoPiP's approach (GPLv3). This project is implemented
clean-room; if AutoPiP source is reused, this repo must stay GPLv3.
