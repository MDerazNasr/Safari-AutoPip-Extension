"use strict";

// Popup: reflects and edits content-script settings via storage + messages to
// the active tab.

const DEFAULTS = {
  enabled: true,
  tabSwitch: true,
  windowSwitch: true,
  shortcut: true,
  shortcutMod: "alt",
  shortcutKey: "KeyP",
  listMode: "blacklist",
  sites: [],
};

const $ = (id) => document.getElementById(id);

function normalizeKey(value) {
  const s = String(value || "").trim();
  if (!s) return "KeyP";
  const ch = s.slice(0, 1).toUpperCase();
  return /^[A-Z]$/.test(ch) ? `Key${ch}` : "KeyP";
}

async function load() {
  const stored = await browser.storage.local.get(Object.keys(DEFAULTS));
  const cfg = { ...DEFAULTS, ...stored };

  $("enabled").checked = cfg.enabled;
  $("tabSwitch").checked = cfg.tabSwitch;
  $("windowSwitch").checked = cfg.windowSwitch;
  $("shortcut").checked = cfg.shortcut;
  $("shortcutMod").value = cfg.shortcutMod;
  $("shortcutKey").value = (cfg.shortcutKey || "KeyP").replace(/^Key/, "");
  $("listMode").value = cfg.listMode;
  $("sites").value = (cfg.sites || []).join("\n");
}

async function persist(overrides) {
  const key = $("shortcutKey").value;
  const next = {
    enabled: $("enabled").checked,
    tabSwitch: $("tabSwitch").checked,
    windowSwitch: $("windowSwitch").checked,
    shortcut: $("shortcut").checked,
    shortcutMod: $("shortcutMod").value,
    shortcutKey: normalizeKey(key),
    listMode: $("listMode").value,
    sites: $("sites").value.split(/\n/).map((s) => s.trim()).filter(Boolean),
    ...overrides,
  };
  // Persist + notify the active tab's content script so changes are live.
  await browser.storage.local.set(next);
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id != null) {
    for (const [k, v] of Object.entries(next)) {
      browser.tabs.sendMessage(tab.id, { command: "set", key: k, value: v })
        .catch(() => {});
    }
  }
}

async function setStatus(text) {
  $("status").textContent = text;
  setTimeout(() => { $("status").textContent = ""; }, 1500);
}

async function toggleNow() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id != null) {
    browser.tabs.sendMessage(tab.id, { command: "togglePiP" })
      .then(() => setStatus("Toggled PiP"))
      .catch(() => setStatus("No playable video in this tab"));
  }
}

document.querySelectorAll("input, select").forEach((el) => {
  el.addEventListener("change", () => persist({}));
});
$("sites").addEventListener("change", () => persist({}));
$("toggleNow").addEventListener("click", toggleNow);

load();
