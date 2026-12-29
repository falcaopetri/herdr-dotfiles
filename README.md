# herdr-dotfiles

My setup for the [Herdr](https://herdr.dev) desktop app: the
[Shepherdr](https://github.com/eliasstravik/shepherdr) layout, a shortcuts window, reopen-closed-tab and
Devin status reporting. Nothing else: no hand-made layouts, no other mods.
Only *my* files live here; other people's code is fetched, pinned, from their own repos.

## Install

```sh
git clone https://github.com/falcaopetri/herdr-dotfiles ~/herdr-dotfiles
~/herdr-dotfiles/install.sh              # needs jq, git, rsync, python3; the Herdr app opened once
```

Re-run after `git pull` to update. Whatever it replaces is saved in `~/.config/herdr-app/backup-<time>/`.
`keys.json`, `programs.json` and `settings.json` are merged (this repo wins per key), so keys from other sources survive. `settings.json` here carries only what I set (`font_family`, a monospace font that ships with macOS, so code and ASCII blocks in the chat align; `ui_font` Helvetica Neue, because the bundled Geist has no Bold face and `**bold**` drew as regular text, herdr-app#1069). A key dropped from `keys.json` is listed in `keys.removed` so `install.sh` deletes it from the app.
`./install.sh --no-shepherdr` skips Shepherdr, `--no-herdr-chat` skips herdr-chat. `./install.sh --fetch` only downloads (the one step that needs the internet: one tarball per mod repo, one `git fetch` for Shepherdr, cached in `~/.cache/herdr-dotfiles`, override with `HERDR_DOTFILES_CACHE`); a plain `./install.sh` afterwards works offline, so on a restricted network run `--fetch` there and install anywhere. `HERDR_APP_HOME`, `DEVIN_CONFIG_HOME` and `SHEPHERDR_SRC`
(default `~/src/shepherdr`) override locations.
Then `shepherdr doctor`, and `ctrl+shift+l` to pick the Shepherdr layout.

## What it installs

| Piece | What | From | License |
|---|---|---|---|
| Shepherdr | layout + 28 mods + helpers (`herdr-task`, ...) + agent hooks; from my fork (branch `mine`), pinned in `shepherdr.pin`, cloned to `~/src/shepherdr`, installed with `--no-build` (no web service). With herdr-chat installed, its installer is not run: `install.sh` copies the pinned `mods/chat` over `mods/chat.orig`, which the Tasks panel draws | [falcaopetri/shepherdr](https://github.com/falcaopetri/shepherdr), fork of [eliasstravik/shepherdr](https://github.com/eliasstravik/shepherdr) | see its repo |
| `submit` | bug/feature request dialog (`cmd+e` then `b`): appends `- [ ] date · bug\|feature · text` to `requests.md` in this repo, which the agent working here reads as the backlog and ticks (like Plate's Submit); "Attach image…" (or dropping image files on the dialog) copies images to the gitignored `requests-assets/` and adds `![](requests-assets/…)` to the entry; `install.sh` writes the repo path to `~/.config/herdr-app/dotfiles-path` | this repo; based on Herdr's `prompt` | Apache-2.0 |
| `sessions` | session search popup (`cmd+shift+h`), patched by `integrations/sessions/` (Devin, Recently closed, opens chats, hides headless runs). Reads `~/.claude`, `~/.codex`, `~/.pi` and friends and Devin's `sessions.db` (read-only); runs `find`, `stat`, `rg`/`grep`, `tail`, `sqlite3`, `jq`, `ps`, `hc`; keeps an index with first prompts in `data/sessions/`; no network | [cunderw/herdr-sessions](https://github.com/cunderw/herdr-sessions) | MIT |
| `keys-help` | all shortcuts window (`cmd+/`) | this repo; based on Herdr's `help` | Apache-2.0 |
| `tmux-prefix` | prefix menu (`cmd+e`): tmux-style keys + my commands + a live Keep awake toggle (`caffeinate -dis -w <Herdr pid>`: quitting Herdr ends it; pid in `keep-awake.pid`); patched by `integrations/tmux-prefix/patch-bindings.py` (step 4e2, one anchored edit set, re-applied on install; runs `hc` to forward keys, `exec` for caffeinate) | [herdrdev/herdr-layout-examples](https://github.com/herdrdev/herdr-layout-examples) | none stated |
| `reopen-tab` | reopen closed tabs (`cmd+shift+t`) | [mustafaTokmak/herdr-reopen-tab](https://github.com/mustafaTokmak/herdr-reopen-tab) | MIT |
| `file-editor` | tabbed editor beside the terminals: Markdown rendered in the pane, PDF, CSV, SVG, HTML, images; find, replace, drafts kept on close (`shepherdr-files` layout; elsewhere `herdr-app do pane.split --direction right --mod file-editor`) | [stefanoginella/herdr-powertools](https://github.com/stefanoginella/herdr-powertools) (`packages/file-editor/mods/file-editor`, pinned in `sources.tsv`) | Apache-2.0 |
| `editor-links` | cmd-click a file path in a terminal: opens in the tab's editor (`file-editor.open`); the root `link_handlers` of `shepherdr-files`; passes folders and binaries on to Herdr's opener | the same repo, `packages/file-editor/mods/editor-links` | Apache-2.0 |
| `file-explorer` | the Files panel of `shepherdr-files` (a tree; opens files in `file-editor`) | the same repo, `packages/file-explorer/mods/file-explorer` | Apache-2.0 |
| `preview-plus` | **optional** (`./install.sh preview-plus`): edit and preview Markdown (with Mermaid: flowchart, sequence, state, class, ER; no Node or browser), JSON, CSV, images, PDF; to try instead of `file-editor` | [linziyanleo/herdr-mods](https://github.com/linziyanleo/herdr-mods/tree/main/preview-plus) | MIT (bundle includes elkjs, EPL-2.0) |
| `better-search` | **optional** (`./install.sh better-search`, then bind a key in `keys.json`, e.g. `cmd-alt-p`; `cmd-p` is the Picker): one popup for tabs, agents, spaces, commands, PRs, issues and files (`/`, git repos only; asked upstream to work elsewhere: munza/herdr-mods#79); runs `git` and `hc`, no network | [munza/herdr-mods](https://github.com/munza/herdr-mods/tree/main/better-search) | Apache-2.0 |
| `markdown-pele` | a Markdown file rendered with every ```` ```mermaid ```` block drawn as a diagram of any Mermaid type (read-only; use `file-editor` to edit): `herdr-app do tab.new '{"mod":"markdown-pele","props":{"file":"/abs/path.md"}}'`. Reads the file it shows and its own `pele.js`; writes only its own `.cache/` (SVG per hash of source + theme colors, so a second open is instant). Re-renders when the file or the theme changes. A broken diagram shows its error and source. `install.sh` step 3b copies `dist/pele.js` from the npm tarball pinned in `pele.pin` (version + SHA-256, checked; never committed) | this repo; renderer [obsidianmd/pele](https://github.com/obsidianmd/pele) 1.13.0 (Mermaid 12.1 syntax) | MIT |
| `omnisearch` | popup that finds a file by its **name** in the folder of the focused session (`cmd+shift+o`), newest modified first; Enter opens it in `file-editor` (`tab.new` with props `folder`, `file`). File names only, not contents; local folders only; skips hidden folders, `node_modules` and a top-level `Library`. Refuses home (and folders above it), the root and remote spaces. Runs `sh` (`find`, `stat`, `sort`) in that folder, no network | this repo; layout modelled on Shepherdr's `jump` popup, no code copied | none (own code) |
| `session-peek` | bar (name, status, Keep, ✕) over the chat-view preview of a session that has no pane; opened by the patched `agent-sidebar` | this repo; based on Herdr's `peek` | Apache-2.0 |
| `huddle` | "Espera você": one docked panel with the open `decision` cards of all chats; answering there reaches the chat and closes the card. Docked in `shepherdr-files` and `cockpit` by `integrations/cards-panel/`; needs a herdr-chat pin that writes its inbox. Reads and writes `data/huddle/`; runs `hc send`; no network (changes listed in `mods/huddle/README.md`) | this repo; vendored from [jotafurtado/herdr-huddle](https://github.com/jotafurtado/herdr-huddle) `2afde5d` (Jota Furtado) | MIT (icons: Lucide, ISC) |
| Agents in chat view | **disabled** (the loop made tabs flap); `integrations/auto-chat/patch-auto-chat.py` is kept but `install.sh` step 4g is commented out | `integrations/auto-chat/` | |
| `agent-sidebar` | sessions sidebar for `shepherdr-files` (see below); patched by `integrations/agent-sidebar/patch-sidebar.py`, `patch-close.py` (the row's ✕ ends the session, see below) | [jeffarese/herdr-agents-sidebar](https://github.com/jeffarese/herdr-agents-sidebar) | MIT |
| `desktop-notifications` | "needs you" / "finished" agent alerts in the macOS Notification Center (docked as a 0px block in `shepherdr-files`; `brew install terminal-notifier` for click-to-focus) | [benjaminsicard/herdr-mods](https://github.com/benjaminsicard/herdr-mods/tree/main/desktop-notifications) | none stated |
| `auto-tabs` | tabs name themselves: a Claude Code or Devin tab takes the conversation's title, a terminal tab its program or folder; a tab you rename yourself is left alone. Runs inside Shepherdr's tab bar (`tabs-tasks`) via `integrations/auto-tabs/patch-tabs.py` (install.sh step 4d), not as its own tab bar or layout | [longwave/herdr-auto-tabs](https://github.com/longwave/herdr-auto-tabs) | none stated |
| `drag-split` | drag a tab from the tab bar down onto the panes to split it with the shown tab: the nearest edge picks the side; programs keep running. A patch to Shepherdr's `tabs-tasks` (`integrations/drag-split/`); it writes the core's layout document through `hc connect` | this repo | none (own code) |
| Devin hooks | Devin's status in Herdr, and its icon (`programs.json`) | `integrations/devin/` | |
| Devin in the chat | Shepherdr's chat view follows Devin: a small patch to its `chat` mod, applied by `install.sh` | `integrations/devin/chat/` | |
| Conversation as cards | The Assistant's chats get a `post_card` tool and a rule (`"cards": true` in the chat mod config, set by `install.sh`); a Claude Stop hook blocks a question asked without a card. Devin: `cards` server in `~/.config/devin/config.json` (ACP and `--agent-config` also sent, Devin does not connect them yet) + rule, no hook | `integrations/cards/` | |

Shepherdr runs programs (`herdr-task`, `git`, `gh`, `hc`, ...), reads files outside its mod folders and reaches
GitHub (and ElevenLabs, if you turn on voice). `reopen-tab` runs `hc` and `git` and keeps a ledger in `data/reopen-tab/`.
`file-editor` reads and writes files (and runs `git`, plus `herdr-core exec` over SSH; for PDF, image metadata and HTML snapshots it runs Poppler, `sips`, Python and a headless Chromium, and serves saved HTML on a loopback address). `file-explorer` moves files to the Trash without asking and launches external apps. `preview-plus` reads and writes files and keeps unsaved drafts in its own `localStorage`; it runs no programs. `desktop-notifications` runs `terminal-notifier`/`osascript` and `herdr-app`; it reads no files and uses no network.
Not installed: Shepherdr's web app/service and voice (they need bun, and tailscale for the web app).
Run `~/src/shepherdr/install.sh` without `--no-build` to add them.

`install.sh` also writes the layout `shepherdr-files` (not versioned): Shepherdr's layout with its Files panel replaced by
`file-explorer` (its tree; the editor is split in beside the terminals). It is generated from the live `layouts/shepherdr.json` on every install, so Shepherdr updates carry over, and
Shepherdr's `layout:shepherdr` keys plus mine are copied to `layout:shepherdr-files`. It also docks `desktop-notifications` there as a 0px block; other layouts need it added by hand. Pick it with `ctrl+shift+l`. The Files button in the tab bar only shows if the app's shared `workspace.panels` includes `files`
(it is `[]` after the welcome screen skips it); it lives in `shared.json`, which the app overwrites, so it can't be set from here.

## Keys (`keys.json`)

| Keys | Action |
|---|---|
| `cmd+/`, `cmd+shift+/` | all shortcuts |
| `cmd+shift+t` | reopen the last closed tab (file tabs too) |
| in the file editor (`file-editor`, its keys in `keys.json` `mod:file-editor`, only while it has the keyboard): `cmd+s` save, `cmd+f` find, `cmd+alt+f` replace, `cmd+g` / `cmd+shift+g` next / previous match, `cmd+shift+v` (`ctrl+shift+v`) source / preview, `cmd+\` split right, `cmd+alt+\` other side, `cmd+w` / `ctrl+w` close the file tab, `cmd+k` link, `cmd+shift+x` strike, `cmd+shift+7/8/9` lists and tasks, `alt+f3` / `alt+shift+f3` next / previous change. Global keys stay: `cmd+e`, `cmd+/`, `cmd+b`, `cmd+i`, `cmd+d`, `alt+up/down` |
| `cmd+e` | prefix menu (`tmux-prefix`, borrowed and patched): tmux-style tab/pane/space keys plus mine (`a` Keep awake, live ON/off, `b` submit, `e` Devin sessions, `s` keep, `r` reopen, `i` chat input, `/` shortcuts); `?` lists all |
| `cmd+shift+h` | session search: every Claude Code, Devin, Codex and pi session, "Recently closed" on top; type to filter by title, folder or branch, Enter opens it as a chat (Shift+Enter a split), `/text` searches what was said (not Devin yet). `integrations/sessions/`. In the popup: `ctrl+j`/`ctrl+k` move, `ctrl+o` fork, `ctrl+s` send the last exchange to the focused terminal |
| `cmd+shift+e` | Devin sessions: list, archive or restore with Enter (`devin-sessions`, uses `devin-archive`) |
| `cmd+shift+o` | find a file by name in the focused session's folder, newest first; ↑/↓ and Enter open it in `file-editor` (`omnisearch`). `cmd+p` stays Herdr's picker |
| `cmd+shift+c` | with text selected in a chat message: copy its Markdown source as plain text (`chat.copyraw`, a commit of my herdr-chat fork's `mine` branch); no selection, nothing copied; `cmd+c` is unchanged |
| `cmd+1..9` | open the Nth session as the sidebar lists it now (`agent-sidebar.N`), each row shows its ⌘N, in `shepherdr-files` only; replaces `cmd+1..9` = tabs there (the order follows the list, so it moves with status). With the sidebar closed the key shows Herdr's "unknown command" toast: Herdr sends a mod's commands only to a shown copy, and the sidebar is hidden then. Kept on purpose: the toast is harmless, and a fix would mean routing `cmd+N` elsewhere |
| `cmd+n` | new session: the sidebar's launcher (`agent-sidebar.new`), in `shepherdr-files` |
| `cmd+shift+k` | Keep the session being previewed in chat view: gives it a pane (`session-peek.keep`) |
| `option+1..9` | in the `cmd+n` launcher: start the Nth program (Shell is 1, then the installed agents, then the Assistant when there is one, as the ⌥N hints show) in the highlighted folder, like Enter; `mod:agent-sidebar` hands the key to the mod instead of `tab.select`, the launcher reads the digit from the keystroke, as upstream does since jeffarese/herdr-agents-sidebar#1 (32b27ea, in the pin: on macOS Option types another character). Elsewhere it still selects tabs |
| `cmd+w` | in `shepherdr-files`: put the focused agent away without ending it (its chat pane closes, or its terminal is parked; it keeps running and stays in the sidebar, and a click on the row brings the chat back: `integrations/chat-keepalive/`), even as the last pane of a space; shells and other panes close their tab as before (`agent-sidebar.close`); the ✕ on a sidebar row (second click) ends the session instead |
| `cmd+shift+g` | in `shepherdr-files`: edit the goal of the focused session in the sidebar's rename field (`agent-sidebar.goal`); empty clears it |

My day-to-day layout is `shepherdr-files`, and what I add goes into it. `cockpit-tasks` is a second one, generated too (`integrations/cockpit-tasks/`).

Shepherdr merges its own keys (`ctrl+k` jump, `ctrl+shift+?`, `alt+1..9`, ...) at install.

## Privacy

`install.sh` (step 2b) sets `telemetry: false` in the app's `settings.json` (no anonymous usage data) and `everywhere.agents.feedback: false` in `~/.config/shepherdr/settings.json` (agents never offer to file Shepherdr problems as GitHub issues). Ideas and bugs go to `requests.md` through the `submit` mod and stay on this machine.


More herdr-chat patches live in `integrations/<name>/`, each with its own `README.md` and an `apply.sh` that `install.sh` sources in name order (step 4e5): `chat-panel` (the Tasks panel), `cockpit-tasks` (writes the layout `cockpit-tasks`: cockpit with Shepherdr's tab bar, Tasks panel, Assistant and file editor), `integrations/cockpit-sidebar/` (cockpit marks the session on screen and lists closed agent sessions to reopen). File links, quote replies, copy raw, the cache chip, cmd+w keeping a chat alive and Devin are no longer patches: they are commits of my herdr-chat fork's `mine` branch (`herdr-chat.pin`). `./check.sh` validates them all.

With herdr-chat installed, `install.sh` also copies Shepherdr's `session-note.sh` (from `mods/chat.orig`) into herdr-chat's `mods/chat`, because the SessionStart hook in Claude's and Codex's config still points there.

## Reopen a closed tab with its Devin session

`reopen-tab` (`cmd+shift+t`) resumes Claude and Codex but started a blank Devin. `install.sh` step 4e runs `integrations/reopen/patch-plan.py`: one exact edit to its `plan.js` that reopens Devin with `devin -r <session>`, choosing the folder's most recent session that no live Devin process holds (locks in `~/.local/share/devin/cli/session_locks`), so with several Devins in one folder the closed one comes back. No session found: a fresh Devin. Re-applied on every install; if a pin bump moves the anchor the patch stops and changes nothing.

Step 4e also runs `integrations/reopen/patch-files.py`: a tab whose only pane is a file viewer has no terminal, so `reopen-tab` never saw it. `file-editor` (powertools' editor: its shown file is recorded when the pane closes, and a tab reopened opens it) and `mods/markdown-pele` leave a record in shared state when closed, and `reopen-tab` reads it beside the terminals. A file tab never shown since the install is not remembered.

With herdr-chat installed (its `new-chat` mod in the app home), step 4e also runs `integrations/reopen/patch-chat.py`: a closed chat tab's only terminal is its host (`herdr-chat-host serve --chat <id> …`), which the borrowed mod reopened as a plain terminal (the host's text under the Chat/Terminal toggle, no chat view). The patch reopens such a tab as `tab.new {mod: "chat", props: {chat, provider, cwd}}` with the same chat id, so the host resumes the session its registry records. A whole space reopened at once, and a chat split beside other panes, still come back the old way.

## Devin approvals in the chat

Devin's `PermissionRequest` hook also runs `integrations/devin/herdr-ask.sh` (copied to `~/.config/devin/`, 30-minute timeout, after the status hook): it passes Devin's hook input to the chat's own `ask-hook.sh` and turns the card's Allow/Deny into Devin's `{"decision":"approve"|"block"}`. No answer or no chat: Devin asks in the terminal as before. The translation was tested with a stub; a real Devin approval end to end was not. Restart running Devin sessions after `install.sh`.

## Space tree (sidebar)

`space-tree` (my own mod) replaces Shepherdr's Spaces list in the generated `shepherdr-files` layout (install.sh step 4b): each space with its agents and terminals under it, one row per terminal pane; a tab with only a mod pane (the Assistant chat) is one row with the tab's name. Click shows that space and tab and focuses the pane. Status glyphs (spinner, dot, "!") come from `agents()`, `panes()` and `terminals()`; agents hosted by Shepherdr's chat report no status to the app, so their rows show no glyph yet. The top tab bar (`tabs-tasks`) stays, because it also holds the Files, Tasks and Artifacts buttons. The `spaces-chat` features (chat badges, the + button) are not in the tree.

## Trying jeffarese's agents sidebar

`./install.sh` fetches [jeffarese/herdr-agents-sidebar](https://github.com/jeffarese/herdr-agents-sidebar) (MIT, pinned in `sources.tsv`; it reads Claude's session logs and `ps`, runs no network calls) and step 4b puts it in the generated layout instead of `space-tree`. It lists agents, shells and programs grouped by what they need (Needs you / Working / Done / Idle) with search and filters, not nested under each space. To go back to `space-tree`: mark it `optional` in `sources.tsv`, delete `~/.config/herdr-app/mods/agent-sidebar` and re-run `./install.sh --no-shepherdr`. Several changes by patch (step 4f): opening a session (click or `cmd+1..9`) whose agent sits in a terminal pane switches it to chat (`pane-chat.toggle`, at once on the tab on screen, after 2.3 s on another); a session with no pane (claude, codex, devin) is previewed (turn that off with `herdr-app do agent-sidebar.preview`: it is then kept at once, as chat) in chat view instead of the terminal peek; the row's ✕ (first click: red Close, second click: do it) ends the session on purpose (`patch-close.py`): a Devin session is archived first with `devin-archive`, then every session's process is killed and its tab closed (just the pane if the tab has others), with no extra dialog; Claude Code has nothing to archive; `cmd+w` still only parks (a chat's host keeps running: `integrations/chat-keepalive/`, so its row can be clicked to bring the chat back, and `cmd+shift+t` continues it, un-archiving a Devin session; the row stays listed meanwhile, `patch-putaway.py`); a folder heading is drawn for every session and folds its sessions on click, and a session with sub-agents folds them too (chevron) (upstream: only for 2 or more in one folder), and `agent-sidebar.<n>` jumps to the nth session as listed, and `herdr-app do agent-sidebar.end` (or `agent-sidebar.end3`) runs the same code as the ✕'s second click on the focused or nth row, for scripts and tests (no key). Shepherdr task sessions (terminals labelled `herdr.task`) are hidden by the sidebar's own setting "Hide terminals with these labels" (upstream, jeffarese/herdr-agents-sidebar#2): Set `herdr.task` there once per machine: the sidebar's settings, "Hide terminals with these labels" (the app keeps it in its own shared state, and `install.sh` does not write that file: the open app overwrites it). They live in the Tasks panel, and the counts and `cmd+1..9` numbers skip them. No patch does it any more, so a fresh machine needs this step too. Herdr-jump (`spaces-jump`, `agents-jump`) and my `space-jump` are gone.

Session goal (`integrations/session-goal/`, tickets 06 and 19, ADR 0001): a session's goal is its title on the tab and in the sidebar, cut to 40 characters, through one resolver (`goal.js`); a name typed by hand wins; the agent's own title becomes a subtitle; without a goal the title is as before. `cmd+n` asks for the goal after an agent is picked (Enter starts, Esc goes back, a shell skips it; nothing is sent to the agent). A small "sem goal" on a row opens the edit; `cmd+shift+g` edits the focused session's. Stored in shared state `session-goal.set`. A herdr-chat chat opened with a `goal` tab prop (as Plate does, with `model` for the model it starts on) shows it on the tab and in the sidebar, and an edit or a cleared goal sticks.

Shepherdr's Assistant is in the same launcher: its last program (after the shell and the agents, so their ⌥N numbers stay) shows the Assistant of the space the launcher is for, or opens one there. `integrations/agent-sidebar/patch-assistant.py` (step 4f, only with tabs-tasks installed) adds it; hidden on another machine.

With [herdr-chat](https://github.com/ChmaraX/herdr-chat) installed in the app home (its `new-chat` mod is there), step 4f also applies `integrations/agent-sidebar/patch-launcher.py`: a pi, claude, codex or devin session started from the launcher (`cmd+n`, the +) in a space that is already open becomes a herdr-chat chat tab (`tab.new {mod: "chat", props: {chat, provider, cwd}}`) instead of a terminal running the agent. With no space open for the folder (e.g. right after the app starts) it does `space.new`, adds the chat tab to it (`space.new` takes no mod) and closes the shell tab the space started with. Shells and other machines work as before. The same goes for the + at the right of the tab bar (Shepherdr's `new-menu-tasks`): `integrations/new-menu/patch-agents.py` makes its agent rows (and the 1-9 keys) start pi, claude, codex and devin as chats, in the folder of the focused pane. herdr-chat's `chat` mod has the same name as Shepherdr's, so Shepherdr's is moved to `mods/chat.orig`.

**herdr-chat as the chat view (the official setup).** `./install.sh` installs it itself (step 0b, before Shepherdr): `herdr-chat.pin` pins my fork [falcaopetri/herdr-chat](https://github.com/falcaopetri/herdr-chat), branch `mine` (ChmaraX's herdr-chat plus my topic branches: Devin as a provider, the prompt cache chip, an attach button in the composer and other chat fixes listed in `docs/ux.md`; each is also offered upstream as a PR), cloned to `~/src/herdr-chat` (override with `HERDR_CHAT_SRC`; `--fetch` downloads it too). Step 0b moves Shepherdr's `mods/chat` to `mods/chat.orig` (herdr-chat's installer refuses a `mods/chat` that is not its own), then runs the clone's `install.sh --no-subagents` with `HERDR_APP_HOME` set. It needs node >= 24, `hc` and one agent on PATH; if the installer fails, Shepherdr's chat is put back and the install goes on without herdr-chat. `--no-herdr-chat` skips it. With herdr-chat's `new-chat` in the app home the install skips Shepherdr's installer (which would put its `chat` back) and the patches for Shepherdr's chat (step 4c), and applies the herdr-chat patches above. `./upstream.sh` also reports the fork's branch and how far ChmaraX's `main` is ahead of it. What stops working, because herdr-chat's `chat` takes `{chat, cwd, provider}` and not Shepherdr's `{terminal, thread}`: the Chat view of `pane-chat` over a terminal agent, and the sidebar's chat preview of a session without a pane (`session-peek`; turn it off with `herdr-app do agent-sidebar.preview`). **Back to Shepherdr's chat:** `./install.sh --uninstall` in `~/src/herdr-chat`, then `rm -rf mods/chat && mv mods/chat.orig mods/chat`, then `./install.sh --no-herdr-chat` here (it reinstalls Shepherdr and its patches).

**Assistant tab:** Shepherdr's Assistant opens `chat` with `{role, slot, folder, settings}`; `integrations/assistant/patch-assistant.py` (install.sh step 4e4) makes herdr-chat derive the chat id from `slot`, the folder from `folder` and the agent from `settings.agent`. Its Chat/Terminal toggle (from `pane-chat`) still does nothing there.

## Archiving Devin sessions

The `devin-sessions` mod (`cmd+shift+e`) is its window: recent sessions with the archived ones dimmed, ↑↓ and Enter (or a click) to archive or restore, `a` to show the archived. `devin-archive` (installed to `~/.local/bin` by `install.sh`) archives Devin sessions the way Devin Desktop does, so they leave its list and Plate's Needs you. Archiving is not in the CLI's `sessions.db`: it is the JSON list `windsurf.acp.session/archivedSessions` in Desktop's `state.vscdb`. No argument: the latest session of the current folder that no live Devin holds; or give ids. `--undo <id>` restores, `--list` shows. Quit Devin Desktop first: it keeps the list in memory and may write its own copy back. Tested on a copy of the database.

## Updating pins

`./upstream.sh` (needs `gh`) says which pins (`shepherdr.pin`, `sources.tsv`) have news. To move one, edit the
commit and re-run `./install.sh`.

## Layout of this repo

| Path | What |
|---|---|
| `keys.json`, `programs.json`, `settings.json`, `my-icons/` | merged into the app home |
| `mods/keys-help/`, `mods/submit/`, `mods/markdown-pele/`, `mods/omnisearch/` | my mods |
| `mods/huddle/` | vendored and trimmed cards panel (its `README.md` lists the changes) |
| `requests.md` | backlog written by `submit` (created on first use) |
| `sources.tsv` | borrowed mods: repo, path, commit, license, default/optional |
| `shepherdr.pin` | Shepherdr's fork and commit (branch `mine`; `docs/agents/shepherdr-fork.md`) |
| `pele.pin` | pele's npm version and SHA-256 (the Mermaid renderer of `markdown-pele`) |
| `install.sh`, `upstream.sh`, `check.sh` | install; newer commits upstream, with titles; validate scripts, JSON, my mods and every patch (replayed twice on a temp copy of the live mods; `--against-pins` replays them all on the mods as the pins have them, before a pin moves) |
| `integrations/apply-all.sh` | the patches to Shepherdr's and borrowed mods, in order (steps 4c-4f2), sourced by `install.sh` and `check.sh` |
| `integrations/<name>/` | patches and hooks; the chat ones carry `apply.sh` + `README.md` and need no edit to `install.sh` |
| `integrations/devin/` | hooks reporting Devin's status to Herdr (OSC 7501) |
| `integrations/out-of-rounds-news/` | Shepherdr's task news keeps an "out of review rounds" line until it is sent (HD-25, a stopgap until Shepherdr keeps such a line itself; issue draft in `.scratch/upstream/`) |
| `integrations/needs-card/` | a question a worker asks shows on its Needs-you card in the Tasks panel, wrapped under the row's first line (HD-43, ticket 36; no approve button yet) |

## Devin

| Devin hook | Herdr status |
|---|---|
| SessionStart | idle |
| UserPromptSubmit, PreToolUse, PostToolUse | working |
| PermissionRequest | blocked |
| Stop | done |

The script writes to `/dev/tty`, falling back to the parent's tty, since Devin runs hooks without a controlling terminal.
Verify with `hc ls --json`.

The script also sets the terminal title to the session's title (newest session of the current folder in `sessions.db`, which is
roughly the first message, cut to 80 characters; Devin itself only sets `devin: <folder>`), and `auto-tabs` shows it as the tab
name. Two Devin sessions in one folder can get each other's title. Running sessions need a restart to pick the hook up.

### Devin in Shepherdr's chat

`patch-chat.py` also makes a question card's "Other" box hold the keyboard while focused (`keyholder.js`); without it the chat's own box took focus back after about 2 s.

Shepherdr's `chat` mod only follows Claude Code and Codex (it reads their JSONL session logs). Devin keeps its live
conversation in `~/.local/share/devin/cli/sessions.db` (sqlite, `message_nodes`) and only writes
`transcripts/*.json` at the end, so `install.sh` step 4c:

- copies `integrations/devin/chat/devin-chat.py` into `mods/chat/`. It turns a Devin session into a Claude-style JSONL at
  `~/.config/herdr-app/data/devin-chat/<session>.jsonl` (Devin tools are renamed to Claude's, e.g. `exec` → `Bash`), so the
  chat's own parser does the rest;
- runs `patch-chat.py`, six exact-string edits to `mods/chat` and `mods/pane-chat` (`devin` in `KINDS` and `NAMES`, and in pane-chat's `chatty`, which shows the Chat | Terminal switch in the pane header; `FIND` maps the Devin pid to
  its session through `session_locks/*.lock`; `LOG` refreshes the JSONL before each read). If Shepherdr changes one of those
  spots the patch stops without touching anything: look at the anchor and adjust.

Why a patch and not a clone: `pane-chat`, `spaces-chat` and `coordinator` look for panes whose mod is `chat`.
`shepherdr update` replaces them; run `./install.sh --no-shepherdr` again afterwards.
Limits: local machine only; branches/rewinds in Devin's message tree are flattened (first copy of each message wins);
Devin's tool argument names are guessed from Claude's (unknown ones show as "Used <tool>"); no steering, background jobs or model picker.

**TODO:** stop and think about an upstream request to Shepherdr for a pluggable agent log reader (so Devin needs no
patch), instead of carrying this one.
