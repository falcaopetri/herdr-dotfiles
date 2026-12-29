# UX I want, and how Herdr delivers it today

One row per behavior, written as I would say it. This is the answer to "what is still missing": `grep falta docs/ux.md`.
Update it in the same commit that touches a patch, a pin or a ticket (see AGENTS.md).

Status:
- **upstream**: the mod does it by itself, no patch of mine.
- **patch**: delivered by a patch here; the last column says which, and when it can go.
- **falta**: not there yet; points to a ticket in `.scratch/herdr-backlog/issues/`.
- **fork**: a branch of my herdr-chat fork (`mine` merges them); topic branches are also offered upstream as PRs.
- **PR?**: a patch that is generic enough to offer upstream.
- **mine**: my own mod or a key in `keys.json`, nothing upstream to track.

Last reviewed against: herdr-chat 0.7.0+ (fork branch `mine` at `d568835`, on ChmaraX `c9dda7d`), agent-sidebar `22406a8`, file-editor and editor-links (powertools `5550605e`, Apache-2.0, `sources.tsv`), file-explorer (same), herdr-sessions `4a7e8c0`, preview-plus `06f1555`, better-search `35425e6`, Shepherdr `68be781` (2026-11-28), pele 1.13.0 (`pele.pin`).

HD-29 (2026-12-11): the agent-sidebar pin 22406a8 has upstream's ⌥1–9 and hidden-label fixes (#1, #2), so the `herdr.task` patch and the `patch-launcher-keys.py` reference are gone. Drafts for the rest: `.scratch/upstream/drafts.md` (not posted).

## Sessions sidebar (agent-sidebar)

| I want | Status | Delivered by | Goes away when |
|---|---|---|---|
| Sessions grouped by status, or by space, or by project | upstream | the mod's own grouping | |
| A folder heading over every session, not only over 2+ | patch | `agent-sidebar/patch-sidebar.py` | upstream stops hiding a lone session's heading (or I stop caring) |
| Folding a folder heading, and a session's sub-agents, by click | patch | `patch-sidebar.py` | upstream folds them (it folds sections and hosts only; issue draft: `.scratch/upstream/agent-sidebar-fold.md`, not posted) |
| `cmd+1..9` opens the Nth session as listed, and each row shows its `⌘N` | patch | `patch-sidebar.py` + `keys.json` | upstream numbers its rows (issue draft: `.scratch/upstream/agent-sidebar-row-numbers.md`, not posted) |
| Opening a session whose agent sits in a terminal pane turns it into the chat view | patch | `patch-sidebar.py` | never: the chat view is herdr-chat, upstream knows nothing of it |
| A session with no pane is previewed as a chat, with a Keep button | patch | `patch-sidebar.py` + `mods/session-peek` | same |
| `agent-sidebar.close` (`cmd+w`) parks the session without ending it | patch | `patch-sidebar.py` | |
| A scriptable ✕: `herdr-app do agent-sidebar.end[<n>]` ends a session like the row's ✕ | patch | `agent-sidebar/patch-close.py`, ticket 26 | not yet run on a live Devin/parked chat |
| The row's ✕ (two clicks) ends the session on purpose, archives a Devin one, closes its tab | patch | `agent-sidebar/patch-close.py`, ticket 03 | checked 2026-11-27: upstream's ✕ is only `pane.close` (or `terminal.kill` with no pane), so the agent keeps running behind a closed chat and Devin is never archived. Still needed |
| `cmd+n` launcher: `option+1..9` starts the Nth program | upstream | the mod reads the digit from the keystroke (jeffarese/herdr-agents-sidebar#1, 32b27ea, in our pin 22406a8); `keys.json` `mod:agent-sidebar` alt-1..9 still hands the key to the mod | |
| Launcher starts agents as herdr-chat chats | patch | `patch-launcher.py` | never (herdr-chat-specific) |
| The scheduler's own session (`herdr-automations`) is not listed | upstream | the mod skips `herdr.hidden` terminals; checked live 2026-11-27: it is not an agent and not listed. `patch-sidebar.py` item 10 also filters it: drop that item once a live check shows upstream alone hides it | |
| The space name shown beside a session in status grouping | falta | dropped: `patch-space-name.py` did not survive the layout change; "group by space" covers most of it | decide if I miss it |
| Rename a session in place | upstream | the mod (F2, row action) | |
| Tasks must not appear in the left sidebar | upstream + one setting | the sidebar's "Hide terminals with these labels" (jeffarese/herdr-agents-sidebar#2, 22406a8), set to `herdr.task` once per machine in the sidebar's settings (HD-29 removed the old patch; `install.sh` does not write the app's `shared.json`, the open app overwrites it) | a fresh machine: set it again, or a mod sets it from inside the app |
| One title for a session on the tab and in the sidebar | patch | `session-goal/` (`goal.js` `resolveTitle`; tickets 06 and 19, ADR 0001) | never (Herdr has no goal) |
| Every session starts with a goal that becomes its title | patch + fork | `session-goal/` (launcher Goal step, "sem goal" marker, `cmd+shift+g`); Plate opens a chat with `goal` and `model` tab props (branch `feat/goal-model` of the fork, cherry-picked into `mine`; not yet checked in the window); click-to-edit on the tab stays `falta` | never |
| Optional name when starting an agent from the launcher | falta | ticket 07 | |
| `cmd+w` on a chat (Claude, Devin) only closes the tab: the session keeps running, its row stays and a click brings it back; the row's x ends it (archives Devin); `cmd+shift+t` continues it (un-archives Devin) | fork + patch | a commit of `mine` (the host parks instead of exiting, `host/panewatch.ts`; `main.js`), plus `chat-keepalive/patch-sidebar.py` and `patch-reopen.py` for agent-sidebar and reopen-tab (ticket 16). Verified with the old loader hook; the commit itself is not yet run in the window | upstream keeps the host alive when its pane leaves (a setting), and `terminal.park` is how it closes the tab; asked upstream: ChmaraX/herdr-chat#82 |
| `cmd+w` keeps the session's row in the sidebar, with no blink of a few seconds | patch | `agent-sidebar/patch-putaway.py` + `put-away.js` (after `patch-sidebar.py`) | upstream does not hold back a session that was just parked |

## Finding old sessions (`cmd+shift+h`, ticket 58)

| I want | Status | Delivered by | Goes away when |
|---|---|---|---|
| Find any past session by title, folder or branch | patch | `sessions` (cunderw/herdr-sessions, `sources.tsv`) + `sessions/patch.py` | |
| Devin sessions in the same list, opened the same way | patch | `sessions/patch.py`, `local.js` | upstream reads Devin (**PR?** a Devin source) |
| "Recently closed" chats on top, latest closed first | patch | `sessions/patch.py` (also notes the close in herdr-chat's `chat`) | never (needs herdr-chat) |
| Enter opens a chat tab, not a terminal | patch | `sessions/patch.py` | never |
| Scripted and test runs stay out of the list | patch | `sessions/closed.js` | |
| Search what was said (content), Devin included | falta | ticket 58 phase 2; upstream's `/text` covers Claude, Codex, pi | |

## Chat (herdr-chat, my fork, branch `mine`)

| I want | Status | Delivered by | Goes away when |
|---|---|---|---|
| Devin as a chat provider (its `<ref_file>` tags drawn as links) | fork | branch `feat/devin-provider` of the fork, merged into `mine`; PR ChmaraX/herdr-chat#80 | upstream merges it (it already took Antigravity's the same way) |
| The chat scrolls evenly at any zoom | upstream | #42 (0.6.0); my `chat-scroll` patch was dropped 2026-11-27; checked at another zoom, ok | |
| The timeline does not jump between two steps of a streaming run (HD-9) | fork | branch `feat/stream-jump`, in `mine` (ed6904a); not yet checked in the window | upstream fixes it (draft `herdr-chat-stream-jump.md`; needs a fresh branch from upstream/main first) |
| Prompt cache warm/cold chip in the footer | fork | branch `feat/cache-chip` of the fork, merged into `mine` (ticket 13), draft PR ChmaraX/herdr-chat#81; Devin's 5 min is a commit only in `mine`. The countdown starts at the last request: tool time is not added, thinking before the reply counts; not yet checked with a real Devin | upstream merges the PR (then the branch vanishes at the next rebase). Its countdown fix 4b95702 is not on PR #81's branch yet |
| A long message from an extension (a subagent's hand-back) folds into a card, and scrolls without flicker when open | fork | branch `feat/long-user-text`, cherry-picked into `mine`; draft PR ChmaraX/herdr-chat#90 | upstream merges the PR |
| A card that grows with its top off screen ("Show all") grows downward | fork | branch `feat/grow-down`, cherry-picked into `mine`; draft PR ChmaraX/herdr-chat#91 | upstream merges the PR |
| A file path in chat bubbles (user, skill, report) opens in a viewer | fork | branch `feat/file-links`, cherry-picked into `mine` (ticket 09); not yet checked in the window; opens in powertools' editor (HD-19, `mine` commits on `task/hd-19-powertools-editor`) | upstream links files |
| Attach a file to the composer (images as chips, other files as `@path`) | fork | branch `feat/attach-file`, cherry-picked into `mine`; not yet checked in the window; the `@` menu still inserts unquoted paths with spaces | upstream has an attach button (draft `.scratch/upstream/herdr-chat-attach-button.md`, not posted) |
| Fold a long report at its foot, without the view jumping | fork | branch `feat/report-fold` + `fix/fold-foot-scroll` (a `mine` commit), cherry-picked into `mine`; not yet checked in the window | upstream folds at the foot (draft `herdr-chat-report-fold.md`, not posted) |
| `/chat-debug` turns the chat's debug dump on, with a `debug` badge | fork | branch `feat/debug-toggle`, cherry-picked into `mine`; not yet checked in the window | upstream has a debug toggle (draft `herdr-chat-chat-debug.md`, not posted) |
| The model picker lists the models I pick most often first | fork | branch `feat/model-usage`, cherry-picked into `mine`; not yet checked in the window | upstream sorts them (draft `herdr-chat-model-picker-usage.md`, not posted) |
| The end of a compaction shows as a new row; the bottom pill says "New messages" when something arrived while scrolled up | fork | branch `feat/new-below-compact-end`, cherry-picked into `mine`; not yet checked in the window | upstream does both (draft `herdr-chat-compaction-end-row.md`, not posted) |
| File paths in messages open in the file viewer; Devin's `<ref_file>` tags too | fork | a commit of `mine` (the tags: `feat/devin-provider`) (tickets 08, 09) | upstream links files, or the viewer has an API |
| A task's Chat opens on its newest 50 messages (not 200: ~0.1 s instead of ~1.3 s on a 14.7 MB log), older ones on scroll to the top (HD-28, ticket 40) | fork | `mine` 68d9540 (`mods/chat/main.js`, `mods/chat/core/chat-reader.js`); the upstream PR is `feat/chat-first-page` 2a2b782 on eliasstravik/shepherdr, not opened yet (waits for the person's ok) | upstream, when eliasstravik merges it; then the pin moves and this row says `upstream` |
| When a worker's reviewer is done or has ended, the worker is told once, with how to read its findings (HD-33, ticket 34) | fork | `mine` 34135217, 6eb17d45, 97c9e0fb (`mods/tasks/bin/herdr_task/reviewers.py`, `tick.py`), pin 97c9e0fb; the upstream PR is `feat/reviewer-done-notice` 2073e1fa on eliasstravik/shepherdr, not opened yet (waits for Antonio's ok) | upstream, when eliasstravik merges it; then the pin moves |
| `herdr-task switch` takes `--model` and `--effort`, as `add` does: the agent it starts runs on them, and later starts keep them (HD-32, ticket 33) | fork | `mine` af11216 (`mods/tasks/bin/herdr_task/cli.py`, `commands.py`); the upstream PR is `feat/switch-model` f997909 on eliasstravik/shepherdr (its tree differs: `shepherdr-task`), not opened yet (waits for the person's ok) | upstream, when eliasstravik merges it; then the pin moves and this row says `upstream` |
| Shepherdr's Tasks panel and Assistant work with herdr-chat's `chat` | patch | `chat-panel/`, `assistant/` (ticket 15) | never, while I use both |
| A worker that asks a real question shows the question on its Needs-you card in the Tasks panel (first version: the question text, no approve button) | patch | `needs-card/` (HD-43, ticket 36) | upstream, when Shepherdr's Tasks panel cards questions itself |
| Shepherdr's Assistant counts as the space's Assistant: its host is labeled `herdr.role=coordinator` (news and `herdr-task assistants` find it), and its agent, model and folder come from its settings (HD-14) | fork | a commit of `mine` (d3082d0, d568835): `assistant.js`, `keepHostHidden`, the registry's `role`/`space`/`slot`; `assistant/patch-assistant.py` keeps only the slot chat id | never, while I use Shepherdr's Assistant; not yet checked in the window |
| Select text in a message and reply with it; accumulate replies, each with its own comment, sent numbered | fork | a commit of `mine` (tickets 11, 12; built on `TextView.on_selection_change`, not the clipboard of `d8b7aee`); not yet checked in the window | **PR?** upstream request |
| A Devin worker that needs an approval shows Devin's own prompt at once, and the Assistant gets one "blocked" news line (HD-30) | patch | `chat-panel/ask-hook.sh` exits at once when `DEVIN_PROJECT_DIR` is set (no 30-min wait); the news comes from Devin's status hook | never, while Devin can't show a Shepherdr card |
| A closed chat tab comes back as a chat | patch | `reopen/patch-chat.py` (+ `chat-keepalive/patch-reopen.py`: un-archives Devin) | never |
| Agents start as chats from the `+` of the tab bar | patch | `new-menu/` | |
| "Assistant" in the `cmd+n` menu: the last program of the launcher, shows the space's Assistant (selects its tab, or opens one through `coordinator.openreq`) and closes it; hidden on another machine and without tabs-tasks (HD-23) | patch | `agent-sidebar/patch-assistant.py` (step 4f, after `patch-launcher.py`; it adds the entry after the agents, so their ⌥N numbers do not move) | upstream lists a space's Assistant in its launcher |

## Files

Decided 2026-11-28 (research in `.scratch/herdr-backlog/research/community-setups.md`, sections 6-10): `file-editor` stays for editing; Mermaid is a must for Markdown preview. HD-19 (2026-12-10) swapped werlang's file-editor for powertools' (Markdown in the pane, PDF/CSV/SVG/HTML); its Mermaid fences show as source, so `markdown-pele` still draws the diagrams.

| I want | Status | Delivered by | Goes away when |
|---|---|---|---|
| Copy a chat selection as raw Markdown (`cmd+shift+c`) | falta | ticket 24 | |
| Copy a chat selection as rich text (`cmd+c`) for Teams | falta | waits on herdr-app#1585 (`write_to_clipboard` with HTML) | upstream |
| One popup to find tabs, agents, files, commands | falta | `better-search` (optional pin); files only in git repos: munza/herdr-mods#79; ticket 20 | the request is answered |

| I want | Status | Delivered by | Goes away when |
|---|---|---|---|
| A Markdown file rendered with every ```` ```mermaid ```` block drawn as a diagram of any type (flowchart, sequence, pie, gantt, ...), in the Herdr theme, read-only | mine | `mods/markdown-pele` (ticket 25) + pele (MIT, `pele.pin`, fetched by `install.sh` with a SHA-256) | file-editor or Herdr draws Mermaid fully by itself. Opening it from a click on a path in chat is a separate ticket; for now `herdr-app do tab.new '{"mod":"markdown-pele","props":{"file":"/path.md"}}'` |

## Tabs, spaces, keys

| I want | Status | Delivered by | Goes away when |
|---|---|---|---|
| `cmd+shift+t` also reopens a closed file tab (`file-editor`, `markdown-pele`), a file split beside a terminal, or a space that only had files | patch + mine | `reopen/patch-files.py` (powertools' file-editor: the shown file, re-anchored on its `close()`, HD-19) + `closed-tabs.js`, `mods/markdown-pele` | **PR?** reopen-tab records mod tabs by itself (draft `.scratch/upstream/reopen-tab-closed-mod-tabs.md`, after PR #2) |
| Tabs name themselves from the conversation title (Claude Code, Devin) | patch | `auto-tabs/` | upstream `tabs-tasks` names tabs |
| A tab named after the session goal | patch | `session-goal/patch-tabs.py` (needs the `auto-tabs` patch first) | upstream `tabs-tasks` names tabs |
| `cmd+shift+t` reopens a closed tab; Devin resumes its session | patch | `reopen-tab` + `reopen/patch-plan.py` | **PR?** a Devin entry in `RESUME` (draft `.scratch/upstream/reopen-tab-devin-resume.md`, after PR #2) |
| `cmd+e` prefix menu with my commands and a Keep awake toggle | patch | `tmux-prefix/` | |
| Bug/feature requests from the app (`cmd+e` then `b`), with images attached (button or drop; saved under gitignored `requests-assets/`; pasting is not possible: the text field is text-only, ticket 14) | mine | `mods/submit` | Herdr lets a mod read a pasted image |
| All shortcuts window (`cmd+/`) | mine | `mods/keys-help` | |
| Devin status and icon in Herdr | mine | `integrations/devin/` (OSC 7501 hooks) | Herdr reads Devin natively |
| Alerts when an agent needs me or finishes | upstream | `desktop-notifications` (borrowed) | |

## Not wanted anymore

- Agents opening in chat view automatically: the loop made tabs flap (`integrations/auto-chat`, disabled).
- Chat-quote Reply, first attempt: buggy, back to `falta`.
