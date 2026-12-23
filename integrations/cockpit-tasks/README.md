# cockpit-tasks: the cockpit layout with Shepherdr's Tasks and Assistant

`apply.sh` (sourced by `install.sh`) runs `build.js`, which writes `layouts/cockpit-tasks.json` from the installed `cockpit.json` and `shepherdr.json`, and the `layout:cockpit-tasks` section of `keys.json` (cockpit's keys, Shepherdr's tab bar keys, then this repo's `layout:cockpit-tasks`). It changes no existing layout. Needs herdr-chat and both layouts; without them it says it skipped.

From cockpit: the sidebar, Home, bell, pane header, every dashboard screen, the side panel and its activity bar, the status bar.
From Shepherdr: the tab bar (`tabs-tasks`: the + menu with the Assistant, the Files / Changes / Tasks / Artifacts buttons), the Tasks panel with its thread, Artifacts, voice calls, toasts and desktop notifications. The file editor is the one of `shepherdr-files`. Chats are herdr-chat's.

Differences from both:

- The side panel sits beside every screen, not only Work, so Tasks opens from Home or Inbox too. A panel left open stays open there.
- Files and Changes are the file editor and Herdr's Changes: cockpit's project-wide ones are left out.
- Not here: Shepherdr's sidebar (`agent-sidebar` and its `cmd+n`, `cmd+1..9`, `cmd+w` keys), its pane header (`pane-chat`), and its status row with the usage limits (cockpit's sidebar shows quotas).

`tasks-thread-term` is added to the layout file by the Tasks panel when a task's terminal is first opened; the next install drops it and the panel adds it again.
