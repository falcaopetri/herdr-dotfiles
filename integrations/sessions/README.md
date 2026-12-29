# Session search (`cmd+shift+h`)

[cunderw/herdr-sessions](https://github.com/cunderw/herdr-sessions) (MIT, pinned in `sources.tsv` as `mods/sessions`), changed by
`patch.py` (ticket 58, phase 1): a popup over every Claude Code, Devin, Codex and pi session, newest first, filtered by title,
first prompt, folder or branch. Needs herdr-chat (`apply.sh`).

- **Recently closed** on top (8 with nothing typed): chat tabs, latest closed first. The chat mod notes the chats on screen in the app's
  shared state (`sessions.open`) and, when a tab goes, the chat in `sessions.closed` (200 at most; taken out when it opens
  again). `close()` isn't called for a tab not on screen, so the other chat views and the popup look for gone tabs (`track.js`). Only chats closed after the install;
  agents in plain terminal tabs are not noted.
- **Enter** opens a chat tab (Shift+Enter a split). A chat already on screen is selected; a session that had a chat gets the same
  chat id back (its cards stay). Opening an archived Devin session un-archives it (`devin-archive --undo`). Sessions running in a
  terminal are focused, as upstream does; omp and omo still open in a terminal; Fork too.
- **Devin** (`local.js`): its CLI's `sessions.db`, read-only. Devin's internal schema: a release can break it (the popup then says so).
- **Headless runs are hidden** (`closed.js`, `headless`): an SDK run (`claude -p`) that is no chat's session and ran in a temporary
  folder or never got a reply; a Devin session in a temporary folder that is no chat's. `entrypoint: sdk-cli` alone is not enough:
  herdr-chat's own chats say it too.
- Upstream's one indexing pass is interrupted by Herdr on a thousand transcripts; the patch yields between sessions.

## Phase 2 (content search), not done

- `/text` (Tab) is upstream's transcript search and covers Claude, Codex and pi only.
- Devin needs its own search: `message_search` (FTS5 over user input and assistant text, `content=''`), joined to `message_nodes`
  for the matched line. It matches whole words and `word*` prefixes, not substrings.
- Upstream runs `rg` per query (about 1 s for common words on 1,100 sessions, measured in
  `.scratch/herdr-backlog/research/search-old-recent-sessions.md`); an FTS5 index is the fix if that feels slow, and
  lucasmen9527/herdr-session-search the alternative.
- A hit should respect the same hidden rules, and the list's order.
