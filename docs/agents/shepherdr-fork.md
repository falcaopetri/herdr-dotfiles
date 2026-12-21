# The Shepherdr fork

Shepherdr is installed from my fork (`falcaopetri/shepherdr`), not from `eliasstravik/shepherdr`, until upstream takes my
changes. `shepherdr.pin` names a commit of the fork's branch `mine`; `install.sh` clones the fork's branches and installs that
commit (`$SRC`, `~/src/shepherdr`, is a pinned clone: never edit it). Same model as the herdr-chat fork (`docs/agents/fork.md`),
with fewer moving parts: no ChmaraX-style `feat/*` merge into `mine`, because the base is the pin.

Settings (Assistant, workers, reviewer): `~/.config/shepherdr/settings.json`, `everywhere.coordinator` (the Assistant), `.worker`, `.reviewer`, each `{agent, model, effort, fast, perm}` (`argv` too for a worker). The file is global: `bin/playground` windows read the same one, so a test there changes the real setup. Save a copy first and restore only the key you changed. The chat's model list uses ids like `swe-2-flash-medium`; the Devin CLI also takes `swe-2-flash`.

## Branches

| Branch | What | Goes upstream |
|---|---|---|
| `mine` | upstream at `3e376f1` (the pin's base) + the commits I want (`Chat: read the newest 50 messages first, not 200`, `76e0458`, then a comment commit, now `68d9540`) | never |
| `feat/<topic>` | one change, branched from `upstream/main` (eliasstravik), with its tests | yes, as a PR |

A change goes in a `feat/*` branch when upstream could take it as it is: nothing of the pinned layout in it. The pinned
layout (`mods/chat`, `mods/tabs-tasks`, ...) is gone from upstream's main since `68be781`, so a fix for a file that lives
only in the pin is a `mine` commit, and its upstream twin is a `feat/*` on the new tree (the same fix, a different file).

Open PRs: see the rows marked `fork` in `docs/ux.md`.

## Where to work

`~/src/shepherdr-work`: a clone of the fork (remotes `origin` = fork, `upstream` = eliasstravik). Recreate it with
`git clone https://github.com/falcaopetri/shepherdr ~/src/shepherdr-work && git -C ~/src/shepherdr-work remote add upstream https://github.com/eliasstravik/shepherdr && git -C ~/src/shepherdr-work fetch upstream`.
- `mine`: `git checkout mine` (it is 3e376f1 + my commits). A `feat/*`: `git checkout -b feat/<topic> upstream/main`.
- Tests: `bun` (not installed by default; `npm i bun@1` in a scratch dir works), run from the repo root:
  `bun test core/<file>.test.js`. Run only the files you touched (`docs/agents/fork.md` has the rule for herdr-chat).

## Verify before every push

- `node --input-type=module --check < file` for each `.js` you touched (`mods/chat/main.js` is checked with `node --check`).
- Shepherdr's own checks (`AGENTS.md` in the repo): `bun test core/<touched>.test.js`, `bash -n` on every shell script.
- `./check.sh --against-pins` here (replays this repo's patches on the mods as the pin has them now).

## Moving the pin

1. Commit on `mine` (or merge a `feat/*` into it when it is ready to live here: `git merge --no-ff feat/<topic>` would drag in
   upstream history; prefer cherry-picking the commits).
2. `git push origin mine` (the fork).
3. `bin/move-shepherdr-pin <full-sha>`, then `./check.sh --against-pins`; fix what broke; update `docs/ux.md`.
4. The person runs `./install.sh`. `install.sh` fetches the fork's branches into `~/src/shepherdr` (refs `pin/*`; origin is
   upstream, so `shepherdr update` behaves as before) and checks out the pinned commit. With herdr-chat installed (the usual case),
   Shepherdr's installer is not run; `install.sh` copies the pinned `mods/chat` over `mods/chat.orig` (backed up first), which is
   what the Tasks panel draws.

When upstream merges a `feat/*`, take the merged commit's tree from upstream's main at the next pin move (the `mine` copy of
the fix drops out of `mine` then). `./upstream.sh` reports the fork's `mine` against the pin and how far upstream's main is
ahead of `mine`.

## Opening a PR upstream

Follow `docs/agents/upstream-prs.md`: the draft lives in `.scratch/upstream/`, the person's ok comes before anything is posted.
