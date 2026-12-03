#!/usr/bin/env python3
"""A tab with a session goal is named after the goal (cut to 40 characters), through the same resolveTitle as the sidebar.
The goal is the one set in the window, else the one its herdr-chat chat was opened on (the host terminal's label, goal.js).
Anchored patch to tabs-tasks/names.js (the auto-tabs copy, made by integrations/auto-tabs/patch-tabs.py, which must run first):
1. copies goal.js next to it; 2. syncNames() asks resolveTitle for the name (goal first, else what nameFor gives today);
3. the names the launcher gives a new tab (claude, codex, devin, pi) count as unnamed, so the goal may replace them, and so does
   a name that is the goal the chat was opened on (Plate names the tab with it): editing the goal renames that tab.
A tab you renamed by hand is still never touched (the guard in names.js is unchanged).
Idempotent; exact anchors, and it changes nothing if one is gone.
Usage: patch-tabs.py <app home>"""
import sys, pathlib

home = pathlib.Path(sys.argv[1])
mod = home / "mods/tabs-tasks"
f = mod / "names.js"
s = f.read_text()
if "// session-goal" in s:
    print("tabs-tasks names.js: already patched (session goal)")
    sys.exit(0)
EDITS = [
    ('import { spaces, panes, shared, setShared, run } from "herdr";\n',
     'import { spaces, panes, shared, setShared, run, terminals } from "herdr";\nimport { GOAL_KEY, goalOfTab, namedByGoal, resolveTitle } from "./goal.js";  // session-goal\n'),
    ("const DEFAULTS = new Set([", 'const DEFAULTS = new Set(["claude", "codex", "devin", "pi", '),
    ("    const name = nameFor(p);\n",
     "    const name = resolveTitle({ goal: goalOfTab(panes(), shared(GOAL_KEY), id, terminals()), auto: nameFor(p) }).title;  // session-goal\n"),
    ("    if (tab.named && !DEFAULTS.has(tab.name) && ours[tab.id] !== tab.name) continue;\n",
     "    if (tab.named && !DEFAULTS.has(tab.name) && ours[tab.id] !== tab.name && !namedByGoal(tab.name, panes(), terminals(), id)) continue;  // session-goal\n"),
]
for old, new in EDITS:
    if s.count(old) != 1:
        sys.exit("patch-tabs.py: anchor %r not found in %s; nothing changed (update the patch)" % (old[:60], f))
for old, new in EDITS:
    s = s.replace(old, new)
(mod / "goal.js").write_text((pathlib.Path(__file__).parent / "goal.js").read_text())
f.write_text(s)
print("tabs-tasks: a tab with a goal is named after it")
