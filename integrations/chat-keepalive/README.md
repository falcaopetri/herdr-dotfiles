# chat-keepalive: cmd+w on a chat only closes the tab (ticket 16)

Applied by `apply.sh` (chat mod, sourced by `install.sh` in name order) and by `integrations/apply-all.sh` (`patch-sidebar.py` after agent-sidebar's `patch-close.py`; `patch-reopen.py` after `reopen/patch-chat.py`), only while herdr-chat is installed. Check with `./check.sh`.

Flow:
- **cmd+w** on a chat (Claude or Devin): the chat pane closes; the host (herdr-chat's `herdr-chat-host`, which runs the agent) no longer exits. It has the app `terminal.park` its own terminal (the tab goes, the process runs on) and `hc keep` it again. The sidebar row stays, without a pane.
- **Click the row**: `patch-sidebar.py` opens a chat tab with the same chat id (`tab.new {mod: "chat", props}`), provider and folder read from the host's argv; the view reattaches to the live host, conversation intact. The watch re-arms, so cmd+w works again.
- **The row's x (second click)**: ends the session (`patch-close.py`: `terminal.kill`, tab closed). A Devin chat is archived by the session id in `data/herdr-chat/chats/<chat>.json` (`sessionFile`). A parked host has lost its `herdr.tab` label (the park), and reopen-tab lists only killed terminals that carry `herdr.tab` and `herdr.space`: so just before the kill `patch-sidebar.py` labels it with a fresh tab id (`tbkeep<time>`, same space), and cmd+shift+t can undo the x.
- **cmd+shift+t**: `reopen/patch-chat.py` reopens the chat with the same id (the host resumes the session if it was ended); `patch-reopen.py` first un-archives a Devin session (`devin-archive --undo`).

How, without editing `~/src/herdr-chat`:
1. `patch-keepalive.py` makes the mod start every host with `NODE_OPTIONS=--import=<mods/chat/keepalive.mjs>`; that registers a Node loader hook (`keepalive-hooks.mjs`) which rewrites `host/panewatch.ts` in memory (three exact anchors; if one is gone the host is left as upstream and says so on stderr). Upstream closed the tab (`tab.close`), which ends the terminal, then exited.
2. The same patch edits the mod's `main.js`: `sweepOrphans` no longer kills a host whose chat has no pane; `healHost` no longer restarts (kills) a pane-less host labelled for the tab it left, and `keepHostHidden` corrects the stale `herdr.tab` label.

Only hosts started after the install carry the hook; one already running exits with its pane until its chat is reopened. A long-parked host is also killed by any Herdr window that still runs an unpatched `chat` mod (the sweep): only relevant while testing in a second window.

Verified with Devin in a playground (2026-11-28, driven by `herdr-app do`, `herdr-chat-host send` and `hc`): cmd+w parks (host and `devin acp` stay), a row click reattaches the same host and session, a parked host lived 2.5 min, the x's archive script and kill end the process and archive the session, `reopen --tab` brings it back unarchived with the conversation. Not clickable from a script: the x itself (its two clicks) and the label step added for cmd+shift+t. cmd+shift+t right after cmd+w (no x) lists nothing: the host still runs, use the row.

Could not verify: the host's `--provider`/`--cwd` argv assumption for rows of a release build (`host/main.js`: the hook only matches `.ts`/`.js` panewatch with the same text).
