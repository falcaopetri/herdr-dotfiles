# chat-keepalive: cmd+w on a chat only closes the tab (ticket 16)

The host side (`panewatch.ts`, `sweepOrphans`, `healHost`) is a commit of my herdr-chat fork's `mine` branch, not a patch any more. What is left here is applied by `integrations/apply-all.sh` (`patch-sidebar.py` after agent-sidebar's `patch-close.py`; `patch-reopen.py` after `reopen/patch-chat.py`), only while herdr-chat is installed. Check with `./check.sh`.

Flow:
- **cmd+w** on a chat (Claude or Devin): the chat pane closes; the host (herdr-chat's `herdr-chat-host`, which runs the agent) no longer exits. It has the app `terminal.park` its own terminal (the tab goes, the process runs on) and `hc keep` it again. The sidebar row stays, without a pane.
- **Click the row**: `patch-sidebar.py` opens a chat tab with the same chat id (`tab.new {mod: "chat", props}`), provider and folder read from the host's argv; the view reattaches to the live host, conversation intact. The watch re-arms, so cmd+w works again.
- **The row's x (second click)**: ends the session (`patch-close.py`: `terminal.kill`, tab closed). A Devin chat is archived by the session id in `data/herdr-chat/chats/<chat>.json` (`sessionFile`). A parked host has lost its `herdr.tab` label (the park), and reopen-tab lists only killed terminals that carry `herdr.tab` and `herdr.space`: so just before the kill `patch-sidebar.py` labels it with a fresh tab id (`tbkeep<time>`, same space), and cmd+shift+t can undo the x.
- **cmd+shift+t**: `reopen/patch-chat.py` reopens the chat with the same id (the host resumes the session if it was ended); `patch-reopen.py` first un-archives a Devin session (`devin-archive --undo`).

How: the fork's host parks its own terminal instead of exiting when its pane leaves, and the mod's sweep and heal leave a pane-less host alone (see the commit). The loader hook (`keepalive.mjs`) that did this without editing the clone is gone.
