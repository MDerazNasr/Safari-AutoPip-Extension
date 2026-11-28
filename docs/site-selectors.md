# Site selector plan

How the content script finds the video to PiP. Two layers:

1. **Site-specific hints** — short-circuit for players that wrap the `<video>` unusually.
2. **Ranked heuristic** — the generic fallback that works on any plain HTML5 `<video>`.

## Detection algorithm

```
1. Try the site hint (if host matches) → return the element if it's a real <video>.
2. Else score every <video> in the document:
   score = min(area, 1e6)          # rendered area (px²)
         + 10000 if on-screen
         + 100000 if playing (!paused && currentTime > 0 && !ended)
   Reject videos with readyState < 2 (not enough data).
3. Return the highest scorer.
```

The playing bonus dominates, so the actively-playing video always wins when several
`<video>` exist (ads, hover previews, background players). Otherwise the largest
on-screen video wins. Cache the result for 1 s; invalidate on DOM mutation, `play`,
and `pause`.

## Site hints (to verify per site at runtime)

| Site | Host pattern | Selector | Confidence |
|---|---|---|---|
| YouTube | `(^|\.)youtube\.com$` | `.html5-main-video` | ✅ shipped by AutoPiP |
| Twitch | `(^|\.)twitch\.tv$` | `.video-player__container video, video[data-a-player-state]` | ✅ shipped by AutoPiP |
| Disney+ | `(^|\.)disneyplus\.com$` | `#hivePlayer video` | ⚠️ inferred (AutoPiP used `#hivePlayer`, which is a container, not a `<video>` — likely why issue #33 "Doesn't work on Disney+" is open) |
| MAX | `(^|\.)max\.com$` | `video` | ⚠️ unverified |

Sites **not** hinted (generic `video` + heuristic only, verified by AutoPiP's matrix):
Netflix, Paramount+, Jellyfin, BiliBili, plus any plain HTML5 `<video>` site.

Sites **unsupported** (out of scope): Amazon Prime Video (cross-origin iframe +
own gated PiP + FairPlay — see `research/prime-video-probe.md`), Apple TV+
(native app), Crunchyroll, Hianime.

## Edge cases

| Case | Handling |
|---|---|
| Multiple `<video>` (ads vs content) | playing-bonus + largest wins |
| `<video>` swapped mid-session (SPA navigation) | cache invalidation on `play`/`pause`/DOM mutation |
| Video hidden when trigger fires | `isPlayable` guard + area>0 scoring |
| `webkitSupportsPresentationMode === false` (site disabled PiP) | `enable()` returns false, no-op |
| DRM (EME/FairPlay) | not a blocker for browser-composited PiP on Safari; PiP still works |
| Video in cross-origin iframe | unreachable from top-frame content script — requires `all_frames: true` + host permission (Prime-class, unsupported) |

## Why heuristic-first

Hardcoded selectors rot (sites refactor player markup). The ranking heuristic
survives most refactors and needs no per-site knowledge. Hints exist only for
players whose markup would otherwise confuse the heuristic (e.g. YouTube's
mini-player `<video>` rendered at small size while the main video is elsewhere).

## Manual vs auto path

- **Auto** (tab/app switch) → `webkitSetPresentationMode('picture-in-picture')`
  — the only no-gesture PiP path (Safari-only).
- **Manual** (⌥P) → `requestPictureInPicture()` first (intrinsic-size, avoids the
  "tiny window" bug), falling back to `webkitSetPresentationMode`.

## Verification plan

Each hinted selector is `⚠️`/`✅` only until confirmed against the live site with
Safari's Web Inspector (the extension's content script is debuggable from
Develop → your device → the extension's tab). To add a site, add a `SITE_SELECTORS`
entry; no other code changes.
