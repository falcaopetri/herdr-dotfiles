#!/usr/bin/env python3
"""The sidebar rows of the borrowed agent-sidebar mod say the session's folder (under its heading) but never the space it
lives in. This shows the space's name beside the title (dim), unless it is the title itself (it shares the row with the title, both truncating). The expanded
density puts it first on the second line, before the path.
Re-applied by install.sh; idempotent; exact anchors, and it changes nothing if one is gone (fix it after a pin bump).
Usage: patch-space-name.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar/main.js"
s = f.read_text()
MARK = "const spaceName ="

OLD_DETAIL = (
    "    const detail = !expanded && !(grouped && !row.inner) && folder && !row.title.toLowerCase().includes(folder.toLowerCase())\n"
    "      && row.title.length + folder.length + 2 <= room ? folder : \"\";\n")
NEW_DETAIL = (
    "    // The space's name, always: the heading says the folder, which is often not the space.\n"
    "    const spaceName = !row.inner && row.space && row.space !== row.title ? row.space : \"\";\n"
    "    const detail = !expanded && !(grouped && !row.inner) && folder && !row.title.toLowerCase().includes(folder.toLowerCase())\n"
    "      && row.title.length + folder.length + 2 <= room ? folder\n"
    "      : !expanded && spaceName ? spaceName : \"\";\n")
OLD_WHERE = "    const where = row.inner ? row.space : [shortPath(row.cwd), row.branch].filter(Boolean).join(\" · \");\n"
NEW_WHERE = "    const where = row.inner ? row.space : [spaceName, shortPath(row.cwd), row.branch].filter(Boolean).join(\" · \");\n"

if MARK in s:
    print("agent-sidebar: space name already shown"); sys.exit(0)
for old in (OLD_DETAIL, OLD_WHERE):
    if s.count(old) != 1:
        sys.exit("patch-space-name.py: anchor not found in %s: %r; nothing changed (update the patch)" % (f, old[:60]))
s = s.replace(OLD_DETAIL, NEW_DETAIL).replace(OLD_WHERE, NEW_WHERE)
f.write_text(s)
print("agent-sidebar: the space's name beside each session")
