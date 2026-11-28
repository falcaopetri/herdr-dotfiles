#!/usr/bin/env python3
"""A chat's host keeps running when its pane leaves the layout (cmd+w, closing the tab), for every provider (Claude, Devin, ...).
herdr-chat's host exits with its chat's pane (host/panewatch.ts), and the mod's sweepOrphans kills a host whose chat has no pane;
either one ends the agent and its row leaves the sidebar. Here:
 1. connection.js starts the host with NODE_OPTIONS=--import=<mods/chat/keepalive.mjs>, which registers a loader hook
    (keepalive-hooks.mjs) that edits panewatch.ts in memory: the host still closes its own hidden pane (and the tab), but does not
    exit; it re-arms when the chat is back in the layout. The clone in ~/src/herdr-chat is never edited.
 2. main.js sweepOrphans no longer ends "orphan hosts" (a host whose chat has no pane): that is what a parked session is.
    Duplicate hosts and restored shells are still swept.
 3. main.js healHost restarted a host labelled for another tab (killing it, then a new host resumes the session): a parked host
    keeps the label of the tab it left, so reopening the chat would kill the running session. A host with no pane yet is left
    alone for a few seconds (keepHostHidden gives it a hidden pane in the chat's tab), and keepHostHidden now corrects a stale
    herdr.tab label instead of only filling a missing one.
Only hosts started after the patch carry the hook; a running one exits with its pane as before until its chat is reopened.
Idempotent; exact anchors, nothing changes if one is gone (fix it after a pin bump).
Usage: patch-keepalive.py <app home>"""
import pathlib, shutil, sys

app = pathlib.Path(sys.argv[1])
mod = app / "mods/chat"
here = pathlib.Path(__file__).parent
conn, main = mod / "connection.js", mod / "main.js"
cs, ms = conn.read_text(), main.read_text()

C_OLD = "    const env = { ...agent.env, ...(this.o.hostEnv ?? {}) };\n"
C_NEW = ("    // herdr-dotfiles chat-keepalive: the host outlives its chat's pane (keepalive.mjs).\n"
         "    const env = { ...agent.env, ...(this.o.hostEnv ?? {}),\n"
         "      NODE_OPTIONS: `${agent.env?.NODE_OPTIONS ? agent.env.NODE_OPTIONS + \" \" : \"\"}--import=file://${encodeURI(appHome())}/mods/${MOD}/keepalive.mjs` };\n")
M_OLD = "        else if (!chats.has(chat)) why = `orphan host ${t.address} (chat ${chat} has no pane)`;\n"
M_NEW = "        // herdr-dotfiles chat-keepalive: a host whose chat has no pane is a parked session, not an orphan.\n        else if (false && !chats.has(chat)) why = `orphan host ${t.address} (chat ${chat} has no pane)`;\n"
H_OLD = "    const tab = label || docTab;\n    if (!term || !tab || this.placeFrom"
H_NEW = ("    // herdr-dotfiles chat-keepalive: a parked host (no pane) is reattached, not restarted; its stale tab label is corrected below.\n"
         "    if (term && !this.hostPane()) this.keptAt = Date.now();\n"
         "    const tab = (this.keptAt && Date.now() - this.keptAt < 8000 && !docTab ? null : label) || docTab;\n"
         "    if (!term || !tab || this.placeFrom")
L_OLD = '        if (!term.labels?.["herdr.tab"] && !h.labeling) {\n'
L_NEW = '        if (term.labels?.["herdr.tab"] !== this.place.tab && !h.labeling) { // chat-keepalive: also a stale label\n'
done_c, done_m = "chat-keepalive" in cs, "chat-keepalive" in ms
if not done_c and cs.count(C_OLD) != 1 or not done_m and any(ms.count(a) != 1 for a in (M_OLD, H_OLD, L_OLD)):
    sys.exit("patch-keepalive.py: anchor not found in mods/chat; nothing changed (update the patch)")
for f in ("keepalive.mjs", "keepalive-hooks.mjs"):
    shutil.copy(here / f, mod / f)
if done_c and done_m:
    print("chat keepalive: already patched")
    sys.exit(0)
if not done_c: conn.write_text(cs.replace(C_OLD, C_NEW))
if not done_m: main.write_text(ms.replace(M_OLD, M_NEW).replace(H_OLD, H_NEW).replace(L_OLD, L_NEW))
print("chat keepalive: the host keeps running when its pane leaves the layout")
