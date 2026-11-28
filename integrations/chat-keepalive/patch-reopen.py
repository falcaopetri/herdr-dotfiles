#!/usr/bin/env python3
"""cmd+shift+t on a closed Devin chat tab un-archives its session first (the x archived it): `devin-archive --undo <id>`, the id
read from the chat registry (data/herdr-chat/chats/<chat>.json sessionFile). The tab then comes back through reopen/patch-chat.py
(same chat id: it reattaches to the host if it still runs, else a new host resumes the session). Claude has nothing to un-archive.
Needs reopen/patch-chat.py applied first. Idempotent; exact anchor, nothing changes if it is gone.
Usage: patch-reopen.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/reopen-tab/main.js"
s = f.read_text()
if "chat-keepalive" in s:
    print("reopen-tab already un-archives Devin chats"); sys.exit(0)
OLD = "  const chat = chatOf(first);\n  if (chat) run(\"tab.new\""
NEW = ('  const chat = chatOf(first);\n'
       '  // chat-keepalive: the x of the sidebar archived a Devin chat; reopening it un-archives the session.\n'
       '  if (chat?.provider === "devin") exec("sh", ["-c", \'sid=$(jq -r ".sessionFile // empty" "$1/data/herdr-chat/chats/$2.json" 2>/dev/null); [ -n "$sid" ] && "$HOME/.local/bin/devin-archive" --undo "$sid"\', "sh", appHome(), chat.chat]);\n'
       '  if (chat) run("tab.new"')
if s.count(OLD) != 1:
    sys.exit("patch-reopen.py: anchor not found in %s (reopen/patch-chat.py first?); nothing changed (update the patch)" % f)
f.write_text(s.replace(OLD, NEW))
print("reopen-tab: a reopened Devin chat is un-archived")
