# Research: file viewer with find, and "open this path" from chat

Ticket: `.scratch/herdr-backlog/issues/08-research-file-viewer.md` (2026-11-20). Nothing was implemented or posted.

## Answer in short

1. The pinned `file-editor` has **no find** and **no line argument**, but it **can open a given path** from outside, with `tab.new` / `pane.split` and mod props `{folder, file}`.
2. **Upstream already has ⌘F find** (and replace, workspace search) since 2026-11-13, 3 commits after our pin (2026-11-10). Request "⌘F in the viewer" is solved by **moving the pin** in `sources.tsv`, not by cloning.
3. Opening a path from chat needs no new mechanism: the chat mod calls `run("tab.new", {mod:"file-editor", props:{folder, file}})` (mods) or `herdr-app do tab.new ...` (shell).
4. Open points: upstream has **no license** (cloning/redistributing is legally unclear; our pin-and-fetch model avoids copying it); there is no "open at line N" prop.

## Sources and pinned commit

- Pin: `sources.tsv` line `file-editor werlang/herdr-file-editor mods/file-editor ab5bceb4d53f876637451de83a8469994c5fd8b0 none stated`. Commit date 2026-11-10 ("fix(file-editor): expand markdown height buffer and handle delta_lines scrolling"). Installed copy: `~/.config/herdr-app/mods/file-editor` (mod.json version 0.1.1, `main.js` 3599 lines).
- Upstream HEAD checked: `9f861474e5f04bb9b215a81d143cd47e0b02a013` (2026-11-16), mod.json version 0.3.0, `main.js` 6249 lines. Source: https://github.com/werlang/herdr-file-editor (README.md, `mods/file-editor/main.js`, `mods/file-editor/mod.json`).
- Herdr's own guide `~/.config/herdr-app/AGENTS.md` (`pane.split {direction, mod, props: { file }}`, `tab.new {name?, space?, mod, props?, focus?}`, `herdr-app do`, `run`, `shared`/`setShared`).

## Q1. Pinned file-editor: open a path, and find

Open a path (pinned copy, `main.js`):
- It reads props `{folder, file}` in `init` (`tabMode = typeof p.file === "string"`), and opens files itself via `run("tab.new", {name, mod:"file-editor", props:{folder, file}})` or `run("pane.split", {... mod:"file-editor", props})` (`openFileTab`, about lines 2531-2700). So any caller can do the same; no private channel is needed.
- It also publishes `setShared("file-editor.activeFile", {root, file})` and `file-editor.openTabs` (dedupe of already-open files). Those are state it writes, not an inbox: writing to them from outside does not open anything.
- No `line`/`column` prop was found (grep of pinned and upstream `main.js`). Line jumping exists only internally for search results in upstream.
- Rendering by type: Markdown preview (`markdown-view.js`), SVG, images, syntax-highlighted code in the pinned copy; upstream adds CSV/XLSX.

Find in the pinned copy: none. `grep` for find/search handlers in `main.js` and `file-logic.js` returns nothing; only `cmd-s`, `cmd-\`, `alt-z` are handled (lines ~1003-1040). Note that `keys.json` global `cmd-f` is `terminal.search`, which is for terminals only.

## Q2. Community mods

- Same mod, newer: werlang/herdr-file-editor at HEAD (see above). README: "Find in File: Cmd+F / Ctrl+F (or F3 / Shift+F3 or toolbar button) opens a VS Code-style find bar ... Aa, whole word, regex, N of M, previous/next, close". Every match highlighted, current scrolled into view; Markdown/SVG preview switches to Code view while find is open (the find view is a read-only virtualised text view because `EditorState` has no selection/decoration API). Also replace, and Cmd+Shift+F workspace search where clicking a result opens the file and jumps to the line. Caveat from the README: on current Herdr the native editor eats the Cmd+F press, so find opens on key release; F3 is the immediate path.
- **License: none** (GitHub API `license: null`; our README says "none stated"). Without a license, default copyright applies: use as-is via pin is what we do today; copying it into this repo or publishing a clone is not clearly allowed. Asking the author to add a license is cheap.
- Other file viewers found by `gh search repos herdr "file viewer"`: smarzban/herdr-file-viewer, ismaelosuna7824/herdr-file-viewer, thuanlm215/advanced-herdr-file-viewer (all MIT, Go/Bubble Tea TUIs in a terminal pane, so not GPUI mods and no ⌘F in the app sense; they would not be rendered by Herdr's own viewer); jomarmontuya/herdr-file-viewer (MIT, "clickable links", file tree plugin); dwarvesf/herdr-quicklook (MIT, "pop the clipboard's path in an overlay, escalate to the file-viewer"); u7chan/herdr-file-viewer (no license). I only read their GitHub descriptions, not their code. Not evaluated further because the file-editor already satisfies both needs.

## Q3. How a chat message hands a path to the viewer

Options, in order of fit:
1. **From the chat mod (JS)**: on click of a path `run("tab.new", {name: basename, mod: "file-editor", props: {folder, file}})`. `folder` should be the space's folder (or the path's repo root), `file` relative to it; absolute `file` handling is unverified (the pinned code builds `toFileKey(root, path)`), so test it. Reuse of an already open tab is only done by `openFileTab` inside file-editor, so a direct `tab.new` may open a duplicate tab; a second call is cheap to guard by reading `shared("file-editor.openTabs")` and `run("tab.select", {id})` when the key exists.
2. From a shell or hook: `herdr-app do tab.new --name README.md --mod file-editor --props '{"folder":"...","file":"README.md"}'` (documented in upstream README).
3. Shared value: not supported; `file-editor.*` shared keys are outputs.
Open questions for the implementer: the exact string format of `fileKey`, whether `pane.split` (beside the chat) is nicer than a new tab, and remote spaces (file-editor takes an `on` prop for the SSH machine).

## Q4. Options ranked

| # | Option | Find | Open path | Trade-off |
|---|---|---|---|---|
| 1 | **Bump the `file-editor` pin** to `9f86147` (or newer) in `sources.tsv`; chat calls `tab.new` with props | yes, upstream | yes | Smallest change, no copy, borrowed mod untouched. Pulls 3 days of upstream changes (about 2,600 more lines; read the diff first, per AGENTS.md: it runs `git`, `rg`/`grep`, and `herdr-core exec`; writes files). Find opens on key release on current Herdr. No line prop. |
| 2 | Use the pin as is | no | yes | Fulfils only ticket 09. |
| 3 | Clone under a new name into `mods/` | yes (own code) | yes, plus a `line` prop we add | Full control (open at line, find tweaks), but we copy unlicensed code into a versioned repo and carry the maintenance; only worth it if upstream refuses a `line` prop or breaks find. |
| 4 | Ask upstream | n/a | `line`/`column` prop | A feature request for a `line` prop and a license. Do after option 1, if at all; needs a drafted text approved first (memory: draft before posting). |

## Recommendation (smallest change for both requests)

Option 1. Move the `file-editor` pin to `9f861474e5f04bb9b215a81d143cd47e0b02a013`, run `./install.sh`, and check that ⌘F works in a file tab. Then ticket 09 is a small patch in herdr-chat: a path link in a message runs `tab.new` with `mod: "file-editor"`. Follow-ups, only if wanted: open-at-line (ask upstream, or clone), and asking upstream for a license.

## Tickets 09 and 10 (suggested edits; I did not touch `.scratch`)

- 10: "Route (08): no clone. Bump `file-editor` in `sources.tsv` to `9f86147`, read the upstream diff, `./install.sh`, verify Cmd+F (opens on key release; F3 immediate), Esc closes, Enter/Shift+Enter navigate. Done when verified."
- 09: "Route (08): in the chat mod, a clicked path runs `run('tab.new', {name, mod:'file-editor', props:{folder, file}})`, preferably selecting an already open tab via `shared('file-editor.openTabs')`. Depends on 10 for the new pin. No line number support."

## Not verified

I did not run the upstream version in the app, so find behavior on this Herdr build, absolute `file` paths and duplicate-tab behavior are unconfirmed.
