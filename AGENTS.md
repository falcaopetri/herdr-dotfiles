# herdr-dotfiles

This repo is the source of truth for my customizations of the [Herdr](https://herdr.dev) desktop app. A space opens
here whenever I want to change how my Herdr works: keys, mods, icons, agent hooks, Shepherdr. The README is the user-facing
description; this file is for the agent working here.

## Two folders, one direction

| Folder | Role |
|---|---|
| `~/herdr-dotfiles` (this repo) | what I own and version. Edit here. |
| `~/.config/herdr-app` (`$HERDR_APP_HOME`) | the Herdr app's live home, written by the app, Shepherdr and `install.sh`. Not versioned. |

(It is `herdr-app`, not `herdr`: there is no `~/.config/herdr`.)

Flow: edit the repo, then run `./install.sh` (safe to re-run; add `--no-shepherdr` to skip the Shepherdr step when only
my own files changed). It copies or merges into the app home and saves whatever it replaces in
`~/.config/herdr-app/backup-<time>/`. The app watches its folder and redraws within about a second.

Prototyping directly in the app home is fine, since changes apply live. But anything worth keeping must be ported back
into this repo, or the next `install.sh` will overwrite or lose it (`mods/<name>` is replaced with `rsync --delete`).

## What lives where

| Path here | Goes to (in the app home) | How |
|---|---|---|
| `keys.json`, `programs.json`, `settings.json` | same names | **merged** with jq (`app * repo`): this repo wins per key, other keys survive |
| `my-icons/` | `my-icons/` | copied |
| `mods/keys-help/`, `mods/submit/`, `mods/markdown-pele/` | `mods/<name>/` | my own mods, synced with `--delete` (`markdown-pele`'s `pele.js` and `.cache/` are kept) |
| `pele.pin` | `mods/markdown-pele/pele.js` | npm tarball of [obsidianmd/pele](https://github.com/obsidianmd/pele) at a pinned version and SHA-256, fetched at install, never committed |
| `sources.tsv` | `mods/<name>/` | other people's mods: fetched at install, pinned to a commit, never copied into this repo |
| `shepherdr.pin` | `~/src/shepherdr` clone, installed with `--no-build --yes --keys keep` | commit of branch `mine` of my fork [falcaopetri/shepherdr](https://github.com/falcaopetri/shepherdr) (upstream [eliasstravik/shepherdr](https://github.com/eliasstravik/shepherdr) at its pin's base, plus my commits): see `docs/agents/shepherdr-fork.md` |
| `herdr-chat.pin` | `~/src/herdr-chat` clone, installed by its own `install.sh` | commit of the `mine` branch of my fork `falcaopetri/herdr-chat`: herdr-chat changes are fork commits, see `docs/agents/fork.md` |
| `integrations/devin/` | Devin's hooks config | Devin status in Herdr (OSC 7501) |

Do not edit, in the app home or here, anything that belongs to someone else:
- Shepherdr's mods and layout (`tabs-tasks`, `chat`, `newspace`, `layouts/shepherdr.json`, ...) and Herdr's own shipped
  mods and layouts. They are replaced on update. To change their behavior, use a key, a setting, or clone the mod under a new
  name into `mods/` here.
- Borrowed mods listed in `sources.tsv` (`reopen-tab`). Move the pin instead.

Exceptions, all anchored patches under `integrations/<name>/` (herdr-chat itself is my fork, not a patch target: `docs/agents/fork.md`) that `install.sh` re-applies (the list and order are `integrations/apply-all.sh`; `docs/ux.md` says what each delivers and when it can go; each has its own `README.md` or docstring). Three were approved explicitly instead of a clone: `devin/chat/patch-chat.py` (Shepherdr's `chat` for Devin), `reopen/patch-plan.py` (Devin in the `reopen-tab` mod's `RESUME` table) and `devin/tasks/patch-terminal.py` (a Devin task opens on its Terminal, one edit to Shepherdr's `tasks` mod: HD-32). `needs-card/` patches Shepherdr's `tasks` mod whether or not herdr-chat is installed (HD-43). The rest apply only while herdr-chat is installed: herdr-chat's `chat` mod then stands in for Shepherdr's (`mods/chat.orig`): see the README. Don't hand-edit `mods/chat` otherwise; when a pin bump breaks a patch, fix the patch.

Only my own files are committed. No custom layouts, no other mods besides the ones above (see README). `requests-assets/` (images attached in the submit dialog) is gitignored.

## Keys

`keys.json` has sections: `global`, `terminal`, `mod:<name>` and `layout:<name>`. Key names use dashes (`cmd-shift-t`).
Shepherdr's keys are merged into the app home by its own installer. Mine live here and
only carry what I added or overrode.
- A key meant only for one layout goes in `layout:<name>`. Who owns a key depends on the layout: in `shepherdr-files` (the one I use) `cmd-n` is `agent-sidebar.new`, my patch of the borrowed `agent-sidebar` launcher; in `layout:shepherdr` it is `tabs-tasks.newspace`. Check `keys.json` before saying which mod a key belongs to.
- A key removed from `keys.json` stays in the app (the merge only adds): list it in `keys.removed` (`<section> <key>` per line) and `install.sh` deletes it.
- Check for a clash first: `grep '"cmd-n"' ~/.config/herdr-app/keys.json`.
- Keep the README's key table in sync with `keys.json`.
- `ctrl-alt-shift-escape` is the escape hatch and cannot be rebound: it sets the shown layout and `keys.json` aside and returns
  to the default layout.

## Writing or changing a mod

The Herdr app writes its own full guide to `~/.config/herdr-app/AGENTS.md` on every start (about 1,000 lines, overwritten, never
edit it). **Read it before writing a mod or layout**, along with `gpui-kit.d.ts` and `herdr.d.ts` next to it, which are the
truth for the API. In short:
- A mod is a folder with `mod.json` and `main.js` (gpui-kit: JS that describes GPUI elements; no DOM, no CSS, no Node).
- Verify with `./check.sh` (every patch replayed on a temp copy, plus `herdr-app check` on my mods) and `herdr-app check <mod folder>`; never call a mod done without a passing check, and also try it in the app.
  `bin/shot [out.png] [max_px] [h,w,y,x]` saves a shrunk (and optionally cropped) PNG of the window for UI work; `docs/mod-gotchas.md` lists what the guide leaves out (writing files, redraw after `await`, SVG in `image()`).
- An invalid file keeps the last good version and writes `<name>.error` (`keys.error`, `layout.error`, `settings.error`,
  `programs.error`) in the app home. Look there after every edit.
- A layout, scroll or flicker bug in the chat: read `~/src/herdr-chat-work/docs/dev/debugging.md` (debug dump, traces, measuring movement) before forming a hypothesis.
- `keys-help` is derived from Herdr's `help` mod (Apache-2.0); keep attribution when touching it.

## Requests

`requests.md` (created by the `submit` mod, `cmd+e` then `b`) is my backlog for this repo: `- [ ] date · bug|feature · text`. When a space opens here, run `bin/open-requests` (each open entry with its continuation lines; a plain `grep` cuts them off), and tick them (`[x]`) once implemented. To show me a file in the window, run `bin/open-file <path>` (chat paths are not clickable yet).

Plate (the work-dashboard app): repo `~/Not synced/plate`; its data and its own `requests.md` live in `~/Not Synced/yasb/x/Plate/`. Plate's items go there, not here.

## Pins and updates

`./upstream.sh` (needs `gh`) reports which pins (`shepherdr.pin`, `herdr-chat.pin`, `sources.tsv`) have newer commits, with their titles.
To move one (herdr-chat first goes through the steps in `docs/agents/fork.md`): edit its commit, run `./check.sh --against-pins` (replays every patch on the mods as the pins have them, lists each
one that broke), fix the patches, update `docs/ux.md`, then `./install.sh`. Read the upstream diff first: these mods run programs
and read files on this machine (see the README's note on what Shepherdr and `reopen-tab` touch). `shepherdr.pin` is held on
purpose (see its comment).

## Rules

- Posts to other people's repos (issues, comments, PRs): `docs/agents/upstream-prs.md`.
- Context that outlives the session (rules, gotchas, how something works) goes in this repo: `docs/agents/` or the doc a pointer here names, never in Claude's memory dir (my home `AGENTS.md` and the vault's `CLAUDE.md` set that rule, and they do not load in a session opened here).
- Do not commit secrets, tokens or anything from `~/.config/herdr-app/data/`, the backups, or `*.error` files.
- Do not delete `backup-*` folders in the app home without asking.
- Match the existing style of `install.sh`: `set -euo pipefail`, idempotent, back up before replacing.
- After changing install behavior, keys or the file layout, update the README in the same change.
- `docs/ux.md` lists the UX I want and how each item is delivered (upstream, patch, falta). Update it in the same change that adds, drops or re-anchors a patch, moves a pin or closes a ticket; on a pin bump, re-read the mod's new `feat:` commits against it and mark what became `upstream`.
- Workers may push `task/*` branches to the fork `falcaopetri/herdr-chat` (the herdr-chat suite then runs in its CI, `docs/agents/fork.md`), never `mine` or `main`, never force.
- Commit only when asked. Messages are short and imperative, in English, like the existing log
  (`Add cmd+l: focus the on-screen Shepherdr chat input`).
- Shepherdr's source is at `~/src/shepherdr` (docs in `docs/`, e.g. `settings.md`, `parity/dialogs.md`). Read it for how its
  parts behave, and don't edit it. It is a pinned clone. Changes to Shepherdr go in the fork (`~/src/shepherdr-work`,
  `docs/agents/shepherdr-fork.md`), then the pin moves.
- Tools: `bin/dispatch-worktree <name>` (worktree from the current HEAD), `bin/playground open|close|status [name]` (disposable window), `bin/peek-package <name@version>` (unpack an npm package in a fresh temp dir to read it, nothing installed), `bin/open-file`, `herdr-app` (the window: `status`, `check`, `shot`), `hc` (herdr-core: terminals and agents), `herdr-task`
  and `shepherdr doctor` (Shepherdr).

## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line. See `docs/agents/triage-labels.md`; how to triage here (API check, naming tickets): `docs/agents/triage-notes.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Dispatching tickets

When implementing a ticket in a worktree (or dispatching one), follow `docs/agents/dispatch.md`.
