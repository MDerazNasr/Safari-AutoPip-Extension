# Prime Video player probe

Goal: determine why AutoPiP marks Prime Video "not supported" and whether the block is
surmountable by a generic PiP extension.

## Method

- Loaded `primevideo.com` and a detail page (`/detail/0N9BB22P2FZ8UD2BBLNX07RP22`, The Boys S5)
  in a real browser; inspected DOM for `<video>` / `<iframe>` / script bundles.
- Pulled the loaded JS bundles and grepped for PiP-related strings and iframe mounting.
- Attempted to fetch the player engine directly.

## Evidence

1. **Player is Amazon's own SDK, not the page's `<video>`.**

   The detail page loads exactly one player-related script:

   ```
   https://cloudfront.xp-assets.aiv-cdn.net/family/web/ATVWebPlayerSDKLoader-2.0/prod/WebPlayerSDK.js
   ```

   That loader bootstraps `ATVWebPlayerSDK-1.0/ATVWebPlayerSDK.js` from
   `cloudfront.xp-assets.aiv-cdn.net` / `fastly.xp-assets.aiv-cdn.net` /
   `d1yigek6pc1thn.cloudfront.net`.

2. **Prime implements its own PiP feature (not native browser PiP).**

   `WebPlayerSDK.js` defines a player feature enum containing:

   ```
   r.PictureInPicture = "PictureInPicture"
   ```
   alongside `Stream`, `VideoPreview`, `Volume`, etc. — i.e. PiP is a **player-level
   feature**, not the browser's `<video>` PiP.

3. **Prime's PiP is feature-flagged (weblab).**

   ```
   getActiveWeblabs = () => [ ..., e.HTML5_PICTUREINPICTURE ]
   e.HTML5_PICTUREINPICTURE = "AIV_HTML5_PICTUREINPICTURE"
   ```
   Prime's own PiP is gated behind the `AIV_HTML5_PICTUREINPICTURE` experiment flag.

4. **The player mounts in a cross-origin iframe.**

   The app bundle (`DVWebClient_app`) threads `iframeOrigin`, `iframeLoaded`,
   `iframeErrorCode`, `deviceConfigId`, `primeVideoCapability` through the player mount.
   The video element lives inside that iframe, on a different origin — invisible to a
   content script injected only into the `primevideo.com` top frame.

5. **The player engine is gated.**

   Direct fetch of `ATVWebPlayerSDK-1.0/ATVWebPlayerSDK.js` returns
   `AccessDenied` (S3/CloudFront). The engine only loads in an authenticated player
   runtime — not auditable without an active playback session.

6. **`disablePictureInPicture` is *not* the blocker here.**

   The string appears in the vendor bundle only as part of React's boolean-attribute
   whitelist (generic framework code), not as an attribute Prime sets on its video.
   So the "strip `disablePictureInPicture`" workaround (used by Chrome PiP extensions
   for other sites) is not the Prime blocker.

## Conclusion

Prime Video is **not surmountable** by a generic PiP extension, for stacked reasons:

1. Video is in a **cross-origin iframe** → the top-frame content script can't reach it
   (`all_frames: true` helps only if the iframe origin is granted host permission and
   isn't sandboxed/opaque).
2. Prime runs a **custom player** with its **own PiP feature**, gated by a weblab —
   it does not rely on native `<video>` presentation mode, so
   `webkitSetPresentationMode` has no useful target/effect even if reached.
3. Content is **FairPlay DRM** (EME); presentation is governed by the player + CDM,
   not the DOM.

Supporting Prime would require Prime-specific reverse-engineering of the player's
iframe origin, an injected script into that origin, and either triggering Prime's own
gated PiP feature or a native fallback the DRM layer allows — fragile, version-sensitive,
and against Prime's player design. Treat as a hard wall for the generic approach.

## Recommendation

- Ship the generic extension (YouTube, Twitch, Netflix, Disney+, Paramount+, Jellyfin,
  BiliBili, any plain HTML5 `<video>`).
- Do **not** block on Prime; document it as unsupported, same as AutoPiP.
- If Prime support is ever required, it must be a bespoke, site-specific effort
  (probe the player iframe origin at playback time in a logged-in Safari), not part of
  the core extension.
