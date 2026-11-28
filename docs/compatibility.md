# Site compatibility

Baseline: AutoPiP's shipped matrix + its open/closed issue history.

| Site | Status | Selector / note |
|---|---|---|
| YouTube | ✅ | `.html5-main-video` |
| Twitch | ✅ | `.video-player__container video, video[data-a-player-state]` |
| Netflix | ✅ | generic `video`; DRM, but Safari PiP is browser-composited so it works |
| Disney+ | ⚠️ | `#hivePlayer`; issue #33 open ("doesn't work") |
| Paramount+ | ⚠️ | generic `video`; issue #34 (user later confirmed working) |
| Jellyfin | ✅ | generic `video` |
| BiliBili | ✅ | generic `video` |
| **Amazon Prime Video** | ❌ | custom `ATVWebPlayerSDK` in cross-origin iframe + own gated PiP + FairPlay (probed) |
| Apple TV+ | ❌ | opens the native TV app, not Safari |
| MAX | ⁉️ | untested |
| Crunchyroll | ❌ | issue #17, player not loadable by author |
| Hianime | ❌ | issue #16, redirects under dev tools |

## Block categories (why a site fails)

1. **Cross-origin iframe player** — content script can't see the `<video>`.
   Fix: `all_frames: true` + host permission for the iframe origin; fails if sandboxed.
2. **Custom player with its own PiP** (Prime) — no reliance on native `<video>` PiP.
3. **No `<video>` element** — canvas/WebGL players.
4. **Site suppresses presentation mode** — `webkitSupportsPresentationMode === false`
   or the player exits PiP on `enterpictureinpicture`.
5. **Non-standard playable state** — paused/muted/`currentTime === 0` trips the guard.
6. **DRM** — usually *not* a blocker (PiP is browser-composited); only blocks screen
   capture, not PiP. Becomes a hard wall only when combined with #1/#2.

## Generic path

Any site exposing a plain HTML5 `<video>` in the top frame with normal playback state
should work via the generic `video` selector. The matrix above only lists sites that
deviate from that.
