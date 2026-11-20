#!/usr/bin/env python3
"""agent-sidebar's launcher: option+1..9 starts the Nth program (Shell first, then the installed agents, as the hints
show). Upstream matches the typed character (e.key), but with Option held macOS types another one (option+1 is "¡"), so
the digit never matched; this matches the keystroke name ("alt-1") too. (keys.json's mod:agent-sidebar section hands the
key to the mod instead of Herdr's global tab.select; see README.)
Idempotent; exact anchor, and it changes nothing if it is gone (fix it after a pin bump).
Usage: patch-launcher-keys.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar/launcher.js"
s = f.read_text()
if "/^alt-([1-9])$/" in s:
    print("agent-sidebar launcher: option+digit already matches the keystroke")
    sys.exit(0)
OLD = '/^[1-9]$/.exec(e.key ?? "");'
NEW = '/^[1-9]$/.exec(e.key ?? "") || /^alt-([1-9])$/.exec(e.keystroke ?? "")?.slice(1);'
if s.count(OLD) != 1:
    sys.exit("patch-launcher-keys.py: anchor not found in %s; nothing changed (update the patch)" % f)
f.write_text(s.replace(OLD, NEW))
print("agent-sidebar launcher: option+1..9 matches the keystroke")
