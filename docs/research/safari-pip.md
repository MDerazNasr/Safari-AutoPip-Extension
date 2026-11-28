# Safari Picture-in-Picture research

## Two PiP APIs, one decisive difference

| API | User gesture required? | Use for | Notes |
|---|---|---|---|
| `video.webkitSetPresentationMode('picture-in-picture')` | **No** (Safari-only) | Auto triggers (tab/app switch) | Legacy WebKit API; the only way to PiP without a click |
| `video.requestPictureInPicture()` | Yes (transient activation) | Manual trigger (⌥P) | W3C API; **landed in Safari ~2026** (BCD reports 3-of-3 engines). Uses the video's *intrinsic* size, avoiding the "tiny PiP window" bug |

State probes:

- `video.webkitSupportsPresentationMode` — can this element enter PiP?
- `video.webkitPresentationMode === 'picture-in-picture'` — is it active?
- `document.pictureInPictureElement` — standard active-element probe.

## The decisive constraint

Safari is the **only browser that allows PiP without user interaction**. This is the
author of AutoPiP's own finding when trying to port it:

> I wanted to add Chrome/Firefox support but Safari is the only browser that allows
> calling PiP without user-interaction.

`requestPictureInPicture()` requires transient user activation per spec, so
"auto-PiP on tab switch" is **Safari-only** — not a gap we can engineer around.

## Native PiP (free)

Safari ships native PiP: a PiP button on the video, right-click the tab's speaker
icon, long-press the address-bar speaker, and a built-in shortcut **⌘⇧P**
(Command+Shift+P, per consumer documentation).

## Trigger mechanics (proven pattern)

- **Tab switch** → `visibilitychange`; on `document.hidden === true` + playable video,
  `webkitSetPresentationMode('picture-in-picture')`. On return + focus, back to `'inline'`.
- **App/window switch** → `window.blur`/`focus` + ~100 ms delay + `document.hasFocus()`
  to reject internal focus changes (e.g. clicking chat).
- **⌥P** → `keydown`; match `altKey && code === 'KeyP'`, `preventDefault()`, then
  `requestPictureInPicture()` (a real gesture, so the W3C API is allowed here) with
  `webkitSetPresentationMode` fallback.

## Video detection

Prioritized selector list + cache invalidated by `MutationObserver`:

```
.html5-main-video                              (YouTube)
#hivePlayer                                    (Disney+)
.video-player__container video, video[data-a-player-state]   (Twitch)
video                                          (generic)
```

Playable guard before enabling: `!video.paused && video.currentTime > 0 && !video.ended`.

## Keyboard shortcut notes

- ⌥P via **content-script `keydown`** (not the manifest `commands` API): `Option+<letter>`
  composes characters on macOS (⌥P = π), and Safari's `commands` handling of
  `Alt+<letter>` is documented as unreliable/swallowed. `preventDefault()` in `keydown`
  suppresses the composed character.
- Safari `commands` API exists (`_execute_action` and named commands), but: no global
  shortcuts, no programmatic rebinding (`commands.update` unsupported), no `onChanged`,
  and `Alt+<letter>` is the least-reliable family. `Alt+Shift+<letter>` is the safe family.
- Safe fallback if ⌥P ever fights a site: `⌥⇧P`.

## Distribution constraint

Safari no longer installs bare extensions. A Safari Web Extension must ship **inside a
native macOS app** built with Xcode (App Store or notarized), or be manually
Gatekeeper-overridden + a Homebrew cask (AutoPiP's route).
