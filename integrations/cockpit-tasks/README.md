# cockpit-tasks: the cockpit layout with Shepherdr's Tasks and Assistant

`apply.sh` (sourced by `install.sh`) runs `build.js`, which writes `layouts/cockpit-tasks.json` from the installed `cockpit.json` and `shepherdr.json`, and the `layout:cockpit-tasks` section of `keys.json` (cockpit's keys, Shepherdr's tab bar keys, then this repo's `layout:cockpit-tasks`). It changes no existing layout. Needs herdr-chat and both layouts; without them it says it skipped.

From cockpit: the sidebar, Home, bell, pane header, every dashboard screen, the side panel and its activity bar, the status bar.
From Shepherdr: the tab bar (`tabs-tasks`: the + menu with the Assistant, the Files / Changes / Tasks / Artifacts buttons), the Tasks panel with its thread, Artifacts, the sidebar footer (its "Shepherdr" row opens Shepherdr's settings), toasts and desktop notifications. The file editor is the one of `shepherdr-files`. Chats are herdr-chat's.

Where the two meet:

- The side panel sits beside every screen, not only Work, so the tab bar's Tasks button works on Home or Inbox too. A panel left open stays open there. Cockpit's panel keys (`cmd+alt+b`, `ctrl+cmd+1..6`) still go to Work first.
- On Home, what opens a tab (the + menu, a file in the Files panel) opens it on the Work screen without going there: cockpit keeps Home up when the tab changes.
- On Home, cockpit's prompt-queue drawer (shown only with prompts queued) can sit over the panel's right edge: cockpit only moves it aside for a panel on Work.

Left out, and why:

- Cockpit's project-wide Files and Changes: one Files button can show one of the two, and the brief keeps `shepherdr-files`' file editor. Changes is Herdr's, which the Changes button of the tab bar shows.
- Shepherdr's sidebar (`agent-sidebar`, with `cmd+n`, `cmd+1..9`, `cmd+w`), pane header (`pane-chat`) and status row with usage limits: cockpit's sidebar, pane header and status bar take those places (cockpit's sidebar shows the quotas).
- Voice calls: Shepherdr starts them from `spaces-chat`, which this layout (like `shepherdr-files`) does not mount. The Voice add-on is off here anyway.

A task's Terminal tab points the layout file's `tasks-thread-term` block at that task's agent; the next install puts it back.
