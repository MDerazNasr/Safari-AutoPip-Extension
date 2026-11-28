# Architecture

A Safari Web Extension bundled inside a native macOS host app (mandatory: Safari no
longer installs bare extensions).

```mermaid
flowchart LR
  subgraph Host["macOS host app (Xcode)"]
    App["AppDelegate.swift<br/>ViewController.swift"]
    Handler["SafariWebExtensionHandler.swift<br/>(native messaging, optional)"]
  end
  subgraph Ext["Safari Web Extension bundle"]
    Manifest["manifest.json<br/>content_scripts: &lt;all_urls&gt;<br/>permissions: activeTab, tabs, storage"]
    CS["content.js<br/>video detection + event wiring"]
    Popup["popup.html/js<br/>settings, blacklist/whitelist"]
  end
  subgraph Page["Video page (any site)"]
    Video["&lt;video&gt; element"]
    Player["Site player / DRM (FairPlay)"]
  end

  App --> Handler
  Ext -->|embedded in| App
  CS -->|visibilitychange / blur / focus / keydown| CS
  CS -->|querySelector + MutationObserver| Video
  CS -->|webkitSetPresentationMode (auto)<br/>requestPictureInPicture (manual)| Video
  Video -->|browser-composited PiP window| PiP["Floating PiP (Safari renders)"]
  Popup -->|browser.storage.local| CS
```

## File layout

```
Safari-AutoPip-Extension/
├── AutoPiP.xcodeproj/            # Xcode project
├── AutoPiP/                      # host app shell
│   ├── AppDelegate.swift
│   ├── ViewController.swift
│   ├── Main.storyboard
│   └── AutoPiP.entitlements      # app groups
└── AutoPiP Extension/
    ├── Resources/
    │   ├── manifest.json
    │   ├── content.js            # core logic (all triggers)
    │   ├── popup.html / popup.js / popup.css
    │   ├── _locales/…
    │   └── images/…
    ├── SafariWebExtensionHandler.swift
    └── AutoPiP_Extension.entitlements
```

## Content script responsibilities

1. **Detect the video** — prioritized selector list, cached, invalidated by `MutationObserver`.
2. **Wire triggers**
   - `visibilitychange` → tab switch (auto PiP on hidden, inline on visible+focus).
   - `window.blur`/`focus` → app switch (with focus-check delay).
   - `IntersectionObserver` → scroll-away PiP (YouTube comments).
   - `keydown` → ⌥P manual toggle.
3. **Control PiP**
   - Auto path → `webkitSetPresentationMode('picture-in-picture')` (no gesture needed).
   - Manual path → `requestPictureInPicture()` with webkit fallback (intrinsic-size fix).
   - Disable → `webkitSetPresentationMode('inline')`.
4. **Gate** — global on/off, blacklist/whitelist, playable-state check.

## Key decisions

- **Safari-only** for auto-tab-switch (only browser permitting gesture-less PiP).
- **⌥P via content-script `keydown`**, not `commands` API (Option+letter composes
  characters on macOS; `commands` is unreliable for `Alt+<letter>`).
- **`all_frames: true`** only if pursuing iframe-wrapped players (Prime-class sites) —
  and only with host permission for the iframe origin.
- **DRM is not the generic blocker**; custom/iframe players are. Prime/Apple TV+
  are out of scope for the generic path (see research docs).
