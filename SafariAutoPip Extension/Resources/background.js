"use strict";

// Background (event page): browser-level command handler.
//
// The primary ⌥P shortcut lives in the content script (`keydown`), which is the
// only path that reliably fires for Option+<letter> in Safari (Option+P would
// otherwise compose "π"). This background command is a *fallback* reachable via
// ⌥⇧P when the page's own handlers swallow the primary shortcut, or when the
// content script has not injected yet.

browser.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-pip") return;
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab || tab.id == null) return;
  try {
    await browser.tabs.sendMessage(tab.id, { command: "togglePiP" });
  } catch (e) {
    // No content script in this tab (e.g. a non-web page); ignore.
  }
});
