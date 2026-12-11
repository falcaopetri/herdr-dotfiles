# The herdr-chat fork

herdr-chat is mine to change as a **fork** (`falcaopetri/herdr-chat`), not through patches. `herdr-chat.pin` names a commit of its branch `mine`; `install.sh` installs that commit. Patches in `integrations/` are for mods that are someone else's repo (agent-sidebar, reopen-tab, tabs-tasks, tmux-prefix) and for the glue between herdr-chat and Shepherdr (`chat-panel/`, `assistant/`).

## Branches

| Branch | What | Goes upstream |
|---|---|---|
| `feat/<topic>` | one change, branched from `upstream/main` (ChmaraX), with its tests | yes, as a PR |
| `mine` | `upstream/main` + the merge of every `feat/*` + commits only I want (`mine: ...`) | never |
| `task/<topic>` | a worker's change on top of `mine`, pushed to the fork so its CI runs the suite; the Assistant merges it into `mine` when accepted | never |

A change belongs in a `feat/*` branch when ChmaraX could take it as it is: nothing of mine in it (no `file-editor`, no Shepherdr). Otherwise it is a `mine: ...` commit on `mine`. Open PRs: see the rows marked `fork` in `docs/ux.md`.

## Where to work

`~/src/herdr-chat-work`: a clone of the fork (remotes `origin` = fork, `upstream` = ChmaraX). Recreate it with `git clone https://github.com/falcaopetri/herdr-chat ~/src/herdr-chat-work && git -C ~/src/herdr-chat-work remote add upstream https://github.com/ChmaraX/herdr-chat && npm ci --prefix ~/src/herdr-chat-work`.
- One worktree per topic: `git worktree add ../herdr-chat-<topic> -b feat/<topic> upstream/main`, and `ln -s ~/src/herdr-chat-work/node_modules node_modules` in it.
- A worker's change: the same, with `-b task/<topic> mine`. Its `ci.yml` must trigger on `task/**` pushes, which is the fork commit that adds it to `mine`: until the Assistant merges that, a branch cut from `mine` gets no CI run (fork-check says so).
- `~/src/herdr-chat` is `install.sh`'s clone, fetched at the pin. Leave it as it is.

## Verify before every push

`bin/fork-check [worktree]` (add `--quick` to skip the touched tests and the suite). It prints `FORK-CHECK OK` or `FORK-CHECK FAILED`; read that line, never a filtered tail of the steps. Each step has a timeout (`FORK_CHECK_T_TYPECHECK` 120s, `FORK_CHECK_T_CHECKER` 60s per attempt, `FORK_CHECK_T_TEST` 600s, `FORK_CHECK_T_CI` 1800s for the CI wait); a timeout prints the step's log tail and `FORK-CHECK FAILED: timeout in <step>`. A `herdr-app check` that does not connect is retried once.

It runs, in order:
- the typecheck and `herdr-app check` of `chat` and `new-chat` (`chat-agents` and `chat-menu` need files the installer generates);
- the test files the change touches (`tests/host/*.test.ts` committed since `FORK_CHECK_BASE`, default `origin/mine`, or staged or unstaged), one `node --test` per file (seconds);
- the full host suite (64 files, many with real waits of 5 to 40 s), which runs in GitHub CI, not on this Mac: on a `task/*` branch, fork-check pushes the branch to the fork (`falcaopetri/herdr-chat`; a plain push, never `--force`, refused if the fork has other commits on that branch), waits for the CI run of that commit (`.github/workflows/ci.yml`, which runs on `task/**` pushes), prints its URL and, on a failure, the tail of the failed jobs' log. Commit first: CI tests the commit, and fork-check refuses a dirty worktree.

Its env: `FORK_CHECK_REPO` (`falcaopetri/herdr-chat`) names the fork for the push and the CI lookup. A flaky CI failure is retried with an empty commit (`git commit --allow-empty`) and `bin/fork-check` again: a pushed commit does not run twice. Reviewers read that CI result; they do not rerun the suite. Branches that are not `task/*` (`feat/*`, `mine`) and `bin/fork-check --local-suite` run the full suite here instead, with `npm test` under the lock (`/tmp/herdr-fork-test.lock`), so two workers never run it at the same time: use it when GitHub is down. Do not run `npm test` by hand.

While you work, run only the test files you touched, one `node --test tests/host/<file>.test.ts` per call (seconds): two Devin test files in one call hang their hosts. macOS `sed -i` needs `-i ''`; edit source text with a short Python script that asserts each anchor matches once.

Workers may push `task/*` branches to the fork, and nothing else: never `mine` or `main`, never a force push. Only the Assistant merges a task branch into `mine`.

## Try a mod change in the live app

`bin/try-worktree <worktree> [mod]` (mod defaults to `chat`) applies the worktree's change to `herdr-app/mods/<mod>` on the live app, so Herdr redraws it in about a second. The change is the worktree's `herdr-app/mods/<mod>` since it met the commit `herdr-chat.pin` names (the merge-base of the two, so a `feat/*` cut from upstream keeps the fork's commits out of it), committed or not. It is applied as a patch: the live mod already carries the anchored patches from `integrations/`, and they stay.
- Before it applies, the whole live mod is saved in `~/.config/herdr-app/try-worktree/<mod>/backup`. `bin/try-worktree --revert [mod]` copies it back, byte for byte. It refuses if the live mod was edited since the try (`--force` restores anyway: edits made since the try are lost, and so is an `install.sh` run during it).
- One try per mod at a time: a second apply refuses until the first is reverted.
- A diff that does not apply changes nothing (`git apply --check` first). It works for a worktree branched from the pin, as `herdr-chat-hd39` is. A `feat/*` rebased on a newer `upstream/main` usually does not fit (its base and its commits differ from the pin): merge it into a scratch branch made from the pin and try that. If the change is already in the live mod, the script says so.
- New files must be in git (`git -C <worktree> add -N <file>`), or the script refuses.
- This is for looking, not shipping: a change that stays goes through `bin/fork-check`, the pin move and `./install.sh`. To rehearse on a copy of the app home, set `HERDR_APP_HOME=<copy>`.

## Moving the pin

1. `git fetch upstream`; rebase each `feat/*` on `upstream/main`; `bin/fork-check` each.
2. Rebuild `mine`: reset it to the first `feat/*`, merge the others, cherry-pick the `mine: ...` commits; `bin/fork-check`.
3. `git push --force-with-lease origin <the branches>`.
4. Put the new `mine` commit in `herdr-chat.pin`; run `./check.sh --against-pins` (it replays the remaining patches on the new commit), fix what broke, update `docs/ux.md`; then the person runs `./install.sh`.

A merged PR drops out of `mine` at step 2, and its `docs/ux.md` row becomes `upstream`.

## Adding a topic branch between pin moves

`feat/*` starts at today's `upstream/main`, usually ahead of `mine`'s base, so a merge drags upstream commits in. Instead: `git cherry-pick <the branch's commits>` on `mine`, `bin/fork-check`, `git push origin mine` (fast-forward), then step 4 above. The next pin move rebuilds `mine` from the branches.

To run `./check.sh --against-pins` on a fork commit not pushed yet: copy this repo with `git archive` into a temp dir, set that commit in the copy's `herdr-chat.pin`, and run it there with `HERDR_CHAT_SRC=<fork worktree>`.

## Opening a PR

Follow `docs/agents/upstream-prs.md`.
