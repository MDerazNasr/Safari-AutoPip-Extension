"use strict";

// SafariAutoPip content script.
// Automatically enters Picture-in-Picture when the user switches tabs or apps
// away from a playing video, and toggles PiP on ⌥P.

(() => {
  // ---------------------------------------------------------------- config ---
  const DEFAULTS = {
    enabled: true,      // master switch
    tabSwitch: true,    // auto-PiP on tab switch
    windowSwitch: true, // auto-PiP on app/window switch
    shortcut: true,     // ⌥P manual toggle
    shortcutMod: "alt", // alt | ctrl | meta
    shortcutKey: "KeyP",
    listMode: "blacklist", // blacklist | whitelist
    sites: [],          // hostnames (full or root domain)
  };
  let cfg = { ...DEFAULTS };

  // --------------------------------------------------- site selector hints ---
  // Short-circuit selectors for players whose markup confuses the heuristic.
  // Each must resolve to an HTMLVideoElement, else the heuristic is used.
  const SITE_SELECTORS = [
    { host: /(^|\.)youtube\.com$/,  selector: ".html5-main-video" },
    { host: /(^|\.)twitch\.tv$/,    selector: ".video-player__container video, video[data-a-player-state]" },
    { host: /(^|\.)disneyplus\.com$/, selector: "#hivePlayer video" },
    { host: /(^|\.)max\.com$/,      selector: "video" },
  ];

  // ------------------------------------------------------- video detection ---
  let cachedVideo = null;
  let cacheAt = 0;
  const CACHE_MS = 1000;

  function querySiteVideo() {
    const hint = SITE_SELECTORS.find((s) => s.host.test(location.hostname));
    if (!hint) return null;
    try {
      const el = document.querySelector(hint.selector);
      return el instanceof HTMLVideoElement ? el : null;
    } catch {
      return null;
    }
  }

  function videoScore(v) {
    if (v.readyState < 2) return -Infinity; // no data yet
    const r = v.getBoundingClientRect();
    const area = r.width * r.height;
    const onScreen =
      r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    let score = Math.min(area, 1e6);
    if (onScreen && area > 0) score += 10000;
    if (!v.paused && v.currentTime > 0 && !v.ended) score += 100000;
    return score;
  }

  function rankVideos() {
    let best = null;
    let bestScore = -Infinity;
    for (const v of document.querySelectorAll("video")) {
      const s = videoScore(v);
      if (s > bestScore) {
        best = v;
        bestScore = s;
      }
    }
    return best;
  }

  function getVideo() {
    const now = Date.now();
    if (cachedVideo && now - cacheAt < CACHE_MS && document.contains(cachedVideo)) {
      return cachedVideo;
    }
    cachedVideo = querySiteVideo() || rankVideos();
    cacheAt = now;
    return cachedVideo;
  }

  function invalidateCache() {
    cachedVideo = null;
    cacheAt = 0;
  }

  new MutationObserver(invalidateCache).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["src", "class"],
  });
  document.addEventListener("play", invalidateCache, true);
  document.addEventListener("pause", invalidateCache, true);
  document.addEventListener("loadeddata", invalidateCache, true);

  // ------------------------------------------------------- playable guard ---
  function isPlayable(v) {
    return !!v && !v.paused && v.currentTime > 0 && !v.ended;
  }

  // ------------------------------------------------------------ PiP control ---
  // Authoritative "which video is in PiP" state, maintained by events.
  // `webkitPresentationMode` can stay stale ("picture-in-picture") after a
  // video ends in PiP, which would block re-entry for the next episode — so we
  // track state via events instead of polling that property.
  let pipVideo = null;

  function wirePipTracking() {
    document.addEventListener("enterpictureinpicture", (e) => {
      if (e.target instanceof HTMLVideoElement) pipVideo = e.target;
    }, true);
    document.addEventListener("leavepictureinpicture", (e) => {
      if (e.target instanceof HTMLVideoElement && pipVideo === e.target) pipVideo = null;
    }, true);
    // Safari-specific: fires whenever the presentation mode changes.
    document.addEventListener("webkitpresentationmodechanged", (e) => {
      const v = e.target;
      if (v instanceof HTMLVideoElement) {
        pipVideo = v.webkitPresentationMode === "picture-in-picture" ? v : null;
      }
    }, true);
    // When a video ends or is torn down, its PiP is over. Reset state and force
    // the element back to inline so a stale presentation mode can't block the
    // next episode from re-entering PiP.
    const onGone = (e) => {
      const v = e.target;
      if (!(v instanceof HTMLVideoElement)) return;
      if (pipVideo === v) pipVideo = null;
      try {
        if (
          v.webkitSupportsPresentationMode &&
          v.webkitPresentationMode === "picture-in-picture"
        ) {
          v.webkitSetPresentationMode("inline");
        }
      } catch {
        // ignore
      }
      invalidateCache();
    };
    document.addEventListener("ended", onGone, true);
    document.addEventListener("emptied", onGone, true);
  }

  function pipActive(v) {
    return pipVideo === v || document.pictureInPictureElement === v;
  }

  function setWebkitMode(v, mode) {
    if (
      v &&
      v.webkitSupportsPresentationMode &&
      typeof v.webkitSetPresentationMode === "function"
    ) {
      v.webkitSetPresentationMode(mode);
      return true;
    }
    return false;
  }

  function enable() {
    const v = getVideo();
    if (!v || !isPlayable(v) || pipActive(v)) return false;
    try {
      return setWebkitMode(v, "picture-in-picture");
    } catch {
      return false;
    }
  }

  function disable() {
    const v = getVideo();
    if (!v || !pipActive(v)) return false;
    try {
      return setWebkitMode(v, "inline");
    } catch {
      return false;
    }
  }

  function toggle() {
    const v = getVideo();
    if (!v) return;
    if (pipActive(v)) {
      disable();
      return;
    }
    // Manual path prefers the W3C API: it uses the video's intrinsic size,
    // avoiding a "small PiP window" when the element is rendered small
    // (e.g. YouTube mini-player). Falls back to the WebKit API.
    if (typeof v.requestPictureInPicture === "function") {
      v.requestPictureInPicture().catch(() => setWebkitMode(v, "picture-in-picture"));
    } else {
      setWebkitMode(v, "picture-in-picture");
    }
  }

  // --------------------------------------------------------------- gating ---
  function siteBlocked() {
    const host = location.hostname;
    const parts = host.split(".");
    const root = parts.length >= 2 ? parts.slice(-2).join(".") : host;
    const match = cfg.sites.some((s) => s === host || s === root);
    return cfg.listMode === "whitelist" ? !match : match;
  }

  function canAuto() {
    return cfg.enabled && !siteBlocked();
  }

  // -------------------------------------------------------------- triggers ---
  // Tab switch: the page becomes hidden. Window/app switch: window loses focus
  // while the page stays visible.
  document.addEventListener("visibilitychange", () => {
    if (!cfg.tabSwitch) return;
    if (document.hidden) {
      if (canAuto()) enable();
    } else if (document.hasFocus()) {
      disable();
    }
  });

  let blurTimer = null;
  window.addEventListener("blur", () => {
    if (!cfg.windowSwitch || document.hidden) return;
    // Delay to reject internal focus moves (e.g. clicking chat) that don't
    // actually leave the document.
    blurTimer = setTimeout(() => {
      if (!document.hasFocus()) {
        if (canAuto()) enable();
      }
    }, 100);
  });
  window.addEventListener("focus", () => {
    if (blurTimer) {
      clearTimeout(blurTimer);
      blurTimer = null;
    }
    if (!cfg.windowSwitch || document.hidden) return;
    if (document.hasFocus()) disable();
  });

  // ⌥P manual toggle.
  document.addEventListener("keydown", (event) => {
    if (!cfg.shortcut) return;
    const mod =
      cfg.shortcutMod === "alt" && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey ||
      cfg.shortcutMod === "ctrl" && event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey ||
      cfg.shortcutMod === "meta" && event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey;
    if (!mod || event.code !== cfg.shortcutKey) return;
    event.preventDefault();
    toggle();
  });

  // ------------------------------------------------- settings + messaging ---
  function loadSettings() {
    try {
      browser.storage.local.get(Object.keys(DEFAULTS)).then((v) => {
        cfg = { ...DEFAULTS, ...v };
      });
    } catch {
      // storage unavailable; keep defaults
    }
  }

  browser.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.command) return;
    switch (msg.command) {
      case "togglePiP":
        toggle();
        sendResponse({ ok: true });
        break;
      case "getState":
        sendResponse({ ...cfg, active: pipActive(getVideo()) });
        break;
      case "set":
        cfg[msg.key] = msg.value;
        try {
          browser.storage.local.set({ [msg.key]: msg.value });
        } catch {
          // ignore
        }
        sendResponse({ ok: true });
        break;
      default:
        sendResponse({ ok: false });
    }
    return true;
  });

  // Live-sync settings across tabs: any tab (or the popup) that changes a
  // stored setting propagates to every open content script.
  try {
    browser.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      for (const [key, change] of Object.entries(changes)) {
        if (key in DEFAULTS) cfg[key] = change.newValue;
      }
    });
  } catch {
    // storage.onChanged unavailable; fall back to per-tab reload
  }

  wirePipTracking();
  loadSettings();
})();
