#!/usr/bin/env python3
"""Shepherdr's `new-menu-tasks` (the + at the right of the tab bar) starts an agent as a terminal tab (`tab.new {argv}`), which
the old pane-chat shows as a chat. With herdr-chat installed a pi, claude, codex or devin there starts as a herdr-chat chat tab
(`tab.new {mod: "chat", props: {chat, provider, cwd}}`), like the launcher of the sidebar (patch-launcher.py), in the folder of
the focused pane. Both the row and the 1-9 keys. Other agents keep `argv`.
Only applied while herdr-chat is installed (install.sh checks mods/new-chat). Re-applied on every install; idempotent; exact
anchors, and it changes nothing if one is gone (fix it after a Shepherdr update).
Usage: patch-agents.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/new-menu-tasks/main.js"
s = f.read_text()
if "startAgent" in s:
    print("new-menu-tasks: agents already start as chats"); sys.exit(0)

HELPER = '''
// herdr-chat: these agents run as a chat tab (the host runs the agent), not as a terminal with the agent in it.
const CHAT_AGENTS = ["pi", "claude", "codex", "devin"];
function startAgent(a, space) {
  if (!CHAT_AGENTS.includes(a.key)) return run("tab.new", { name: a.name, space: space?.id, argv: a.run });
  const chat = `c-${Math.random().toString(16).slice(2, 10).padEnd(8, "0")}`;
  const cwd = panes().find(p => p.focused)?.cwd;
  run("tab.new", { name: a.key, space: space?.id, mod: "chat", props: { chat, provider: a.key, ...(cwd ? { cwd } : {}) } });
}

function shortcut(name) {'''
EDITS = [
    ("\nfunction shortcut(name) {", HELPER),
    ('        run("tab.new", { name: agent.name, space: space?.id, argv: agent.run });\n',
     '        startAgent(agent, space);\n'),
    ('          () => run("tab.new", { name: a.name, space: space?.id, argv: a.run }), agentHint(a, i), a.installed)))',
     '          () => startAgent(a, space), agentHint(a, i), a.installed)))'),
]
for old, new in EDITS:
    if s.count(old) != 1:
        sys.exit("patch-agents.py: anchor not found in %s: %r; nothing changed (update the patch)" % (f, old[:60]))
    s = s.replace(old, new)
f.write_text(s)
print("new-menu-tasks: agents start as herdr-chat chats")
