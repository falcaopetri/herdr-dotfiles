#!/usr/bin/env python3
"""cmd+w on a session no longer makes its row blink out of the agent-sidebar list. agent-sidebar.close (patch-sidebar.py's
putAway) takes the pane away and leaves the session running, but the mod holds back a session that lost its pane for
LEAVE_MS (2.5 s), thinking it is ending. putAway now says which sessions it is putting away (a chat: its host, parked a
moment later; a terminal: itself), and those stay listed (put-away.js, copied into the mod).
Needs patch-sidebar.py first. Idempotent; exact anchors, and it changes nothing if one is gone (fix it after a pin bump).
Usage: patch-putaway.py <app home>"""
import sys, pathlib

mod = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar"
f = mod / "main.js"
helper = mod / "put-away.js"
HELPER = (pathlib.Path(__file__).resolve().parent / "put-away.js").read_text()
s = f.read_text()
if "herdr-dotfiles put-away" in s:
    helper.write_text(HELPER)
    print("agent-sidebar: already patched (cmd+w keeps the row)"); sys.exit(0)

EDITS = [
    # the import: after the model's
    ('const ART = "mods/agent-sidebar/";\n',
     'import { stayingAway } from "./put-away.js"; // herdr-dotfiles put-away\nconst ART = "mods/agent-sidebar/";\n'),
    ('    if (p?.mod === "chat") run("pane.close", { pane: p.pane });\n'
     '    else if (p?.terminal && terminals().find(x => x.address === p.terminal)?.program?.agent) run("terminal.park", { terminal: p.terminal });\n'
     '    else run("tab.close");\n',
     '    if (p?.mod === "chat") {\n'
     '      for (const x of panes()) if (x.tab === p.tab && x.terminal && terminals().find(y => y.address === x.terminal)?.labels?.["herdr-chat.role"] === "host") this.keepRow(x.terminal);\n'
     '      run("pane.close", { pane: p.pane });\n'
     '    } else if (p?.terminal && terminals().find(x => x.address === p.terminal)?.program?.agent) {\n'
     '      this.keepRow(p.terminal);\n'
     '      run("terminal.park", { terminal: p.terminal });\n'
     '    } else run("tab.close");\n'),
    ("  putAway() {\n",
     "  keepRow(address) {\n    (this.keptRows ??= new Map()).set(address, Date.now());\n  }\n\n  putAway() {\n"),
    ("    const staying = new Set([...this.pending.map(move => move.address), ...this.parked]);\n",
     "    const staying = new Set([...this.pending.map(move => move.address), ...this.parked, ...stayingAway(this.keptRows ??= new Map(), placed, now)]);\n"),
]
for old, new in EDITS:
    if s.count(old) != 1:
        sys.exit("patch-putaway.py: anchor not found in %s (patch-sidebar.py first?): %r; nothing changed (update the patch)" % (f, old[:70]))
    s = s.replace(old, new)
helper.write_text(HELPER)
f.write_text(s)
print("agent-sidebar: cmd+w keeps the session's row")
