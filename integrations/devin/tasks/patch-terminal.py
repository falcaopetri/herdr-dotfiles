#!/usr/bin/env python3
"""A Devin task opens on its Terminal, not its Chat (HD-32). Usage: patch-terminal.py <app home>

Shepherdr's Tasks list opens a task on its Chat tab (mods/tasks/main.js openThread). For a Devin worker that tab was
empty (its log helper path, HD-32: fixed in chat-panel/patch-panel.py). Until that fix is seen working in the window,
this is the fallback the ticket allows: the Terminal shows the session. If the Chat shows it after install, drop this
patch (its apply-all step and its AGENTS.md line). This patch makes openThread ask the Tasks panel header for the
worker's terminal (shared "tasks.thread.termreq"), the same request the chat's own "Open terminal" makes: the header
swaps the body to the Terminal block, pointed at this worker, so the drill-in never shows the previous task's terminal.

Only a Devin worker (program key "devin", or the Devin status report) is affected; Claude and Codex are untouched.
Not covered: the chat's "Open chat" link and the Needs-you "chat about" action (they still open Chat), and a worker that
has ended (the header's request needs a live terminal, so the view stays on Chat).
Re-applied by install.sh; idempotent (MARK). One exact anchor: if it is gone (Shepherdr changed openThread) the script
stops with an error and changes nothing, so a pin bump never half-patches the mod. Fix it then.
"""
import os, sys

app = sys.argv[1]
main = os.path.join(app, "mods", "tasks", "main.js")
MARK = "// devin-terminal-patch"

A = '  if (hasNode(layout(), "tasks-thread-body")) run("layout.select", { stack: "tasks-thread-body", child: "tasks-thread-chat" });\n}\n'
B = ('  if (hasNode(layout(), "tasks-thread-body")) run("layout.select", { stack: "tasks-thread-body", child: "tasks-thread-chat" });\n'
     '  ' + MARK + ': a Devin worker has no chat to show (HD-32): the header switches the body to its Terminal.\n'
     '  const k = terminal ? terminals().find((x) => x.address === terminal) : null;\n'
     '  if (k && hasNode(layout(), "tasks-thread-body") && (k.program?.key === "devin" || k.status?.app === "devin" || k.report?.app === "devin"))\n'
     '    setShared("tasks.thread.termreq", { terminal, at: Date.now() });\n'
     '}\n')

s = open(main, encoding="utf-8").read()
if MARK in s:
    print("tasks  Devin opens on its Terminal (already patched)")
    sys.exit(0)
if s.count(A) != 1:
    sys.exit("patch-terminal: anchor not found in %s (Shepherdr changed openThread): nothing changed" % main)
open(main, "w", encoding="utf-8").write(s.replace(A, B))
print("tasks  Devin opens on its Terminal")
