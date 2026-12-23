# cockpit-sidebar: the session on screen, and closed sessions (HD-53)

cockpit's sidebar is someone else's mod (cockpit installs and updates it), so this is an anchored patch (`patch.py`, run by `apply.sh`); it needs `reopen-tab`. A cockpit update or a `reopen-tab` pin bump undoes it until the next `install.sh`.

- **Marked.** The row of the session on screen is highlighted also when it is a herdr-chat tab (a mod pane, where `focused().terminal` is null; found by the tab label of the chat's host), and a "Needs you" card gets a ring.
- **Closed.** Closing a tab (cmd+w, the ×) still ends the program, as before (a chat the fork parks instead, its pane closed, is listed too, as "running", and a click opens its chat again); the session stays under "Closed" (the newest 6 agent tabs, shells are not listed). A click asks `reopen-tab` for that tab (its `request.json`), so it comes back where it was; `cmd+shift+t` shares the list.
- **The login shell.** Herdr 0.1.21 starts agents as `zsh -lic '"$@"; exec "$0" -li'`, which `reopen-tab` did not recognise: it reran the whole line, first message included. One edit to its `plan.js` fixes that (also for `cmd+shift+t` in every layout).
- **Its own conversation.** `reopen-tab` resumed the folder's newest conversation (`claude --continue`). While it runs, cockpit's hub notes each agent's session id (`~/.cache/cockpit/resume/agents.json`) and drops it on close, so the sidebar copies the ids of running agents to `data/cockpit-sidebar/sessions.json` (from `~/.claude/sessions/<pid>.json` or the app's `herdr.resume` terminal label, at once; else from the hub, up to a minute later); `reopen-tab` then runs `claude --resume <id>` (codex `resume <id>`, devin `-r <id>`). A tab closed before its id was noted (an agent with no label: within a minute of starting), or while no cockpit sidebar was shown, resumes as before.

Pure logic is in `closed.js` (`closed.test.js`).
