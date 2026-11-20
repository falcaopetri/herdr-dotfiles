#!/usr/bin/env python3
"""Shows the session's prompt cache in herdr-chat's footer row (next to the context meter): warm with a countdown ("4:32"),
or a muted "cold" once CACHE_TTL_MS has passed since the last finished assistant turn. No assistant turn yet: nothing.
The lifetime is ONE constant, CACHE_TTL_MS in chrome.js (5 min for Claude Code and Devin; a 1-hour cache is 3600000).
chrome.js gets the constant, a cacheLeft() helper and the chip; main.js tick() (400 ms) re-renders when the shown second
changes, ONLY while this chat's tab is the shown one (`shown`), so a hidden chat never re-renders for it.
The turn's end is item.ts + item.durationMs of the last non-streaming assistant item (the usage footer's data).
Anchored edits, all-or-nothing: if an anchor is missing or duplicated, nothing is changed and the patch must be updated.
Idempotent; re-applied by install.sh.
Usage: patch-cache.py <app home>"""
import pathlib, sys

home = pathlib.Path(sys.argv[1]) / "mods/chat"

HELPER = '''// Patched by herdr-dotfiles (chat-cache): the prompt cache's lifetime after the last assistant turn.
export const CACHE_TTL_MS = 5 * 60 * 1000; // Claude Code and Devin: 5 min (a 1-hour cache: 3600000)
// ms left of the cache (<= 0: cold), or null when there is no finished assistant turn yet.
export function cacheLeft(items, now = Date.now()) {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.kind !== "assistant" || it.streaming || it.ts == null) continue;
    return it.ts + (it.durationMs ?? 0) + CACHE_TTL_MS - now;
  }
  return null;
}

function chipEl('''

CHIP = '''  v.footerChips = drawn;
'''
CHIP_NEW = '''  {
    const leftMs = tier === "xs" || v.sub ? null : cacheLeft(v.store.items);
    if (leftMs != null) {
      const sec = Math.ceil(leftMs / 1000);
      const warm = sec > 0;
      const label = warm ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : "cold";
      left.push(chipEl("chip-cache", t, { tip: warm ? `Prompt cache warm: ${label} left (${CACHE_TTL_MS / 60000} min after the last reply)` : "Prompt cache cold: the next message re-reads the whole context" })
        .px(6).child(icon("clock", 12)).child(div().text_size(11.5).text_color(warm ? t.muted : t.dim).opacity(warm ? 1 : 0.7).child(label)));
      drawn.push("cache");
    }
  }
  v.footerChips = drawn;
'''

TICK = '''    if (this.flashText && Date.now() - this.flashText.at > 6000) { this.flashText = null; changed = true; }
'''
TICK_NEW = '''    // Prompt cache countdown (chrome.js, chat-cache patch): once a second, only while this tab is the shown one.
    if (shown) {
      const cacheMs = cacheLeft(this.store.items);
      const ck = cacheMs == null ? null : Math.max(0, Math.ceil(cacheMs / 1000));
      if (ck !== this.lastCacheSec) { this.lastCacheSec = ck; changed = true; }
    }
''' + TICK

IMP = 'import { branchChip, emptyState, footerControls, planStrip, queueChips, queueLabels, widgetTray } from "./chrome.js";'
IMP_NEW = 'import { branchChip, cacheLeft, emptyState, footerControls, planStrip, queueChips, queueLabels, widgetTray } from "./chrome.js";'

chrome, main = home / "chrome.js", home / "main.js"
cs, ms = chrome.read_text(), main.read_text()
if "cacheLeft" in cs and "cacheLeft" in ms:
    print("chat cache: already patched")
    sys.exit(0)
if "cacheLeft" in cs or "cacheLeft" in ms:
    sys.exit("patch-cache.py: only one of chrome.js / main.js is patched; nothing changed (fix by hand)")
for s, old, n in ((cs, CHIP, "chrome.js"), (cs, "function chipEl(", "chrome.js"), (ms, TICK, "main.js"), (ms, IMP, "main.js")):
    if s.count(old) != 1:
        sys.exit("patch-cache.py: anchor not found exactly once in %s (%r); nothing changed (update the patch)" % (n, old[:50]))
for old, new in ((CHIP, CHIP_NEW), ("function chipEl(", HELPER)):
    cs = cs.replace(old, new)
for old, new in ((TICK, TICK_NEW), (IMP, IMP_NEW)):
    ms = ms.replace(old, new)
chrome.write_text(cs)
main.write_text(ms)
print("chat cache: footer chip shows the prompt cache warm (countdown) or cold (%d min after the last assistant turn)" % 5)
