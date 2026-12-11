# Dispatching a ticket to an agent

Rules for an agent that implements a ticket from `.scratch/<feature>/issues/NN-slug.md` in its own worktree. A dispatch prompt can then be "do ticket NN"; this file carries the rest.

- **Worktree** comes from `bin/dispatch-worktree <name>` (branched from this checkout's current `HEAD`; an agent's own worktree may start from an older commit and miss merged work). An agent that finds its worktree behind `main` rebases before editing.
- **Ticket path** is absolute, in the main checkout (`.scratch/` is gitignored, so a worktree has no copy). Read it from there; code goes only inside the worktree.
- **herdr-chat changes** are commits of my fork (`docs/agents/fork.md`): a `feat/<topic>` worktree (or `task/<topic>` on top of `mine` for a ticket, `docs/agents/fork.md`), `bin/fork-check`, never an edit in `~/src/herdr-chat` or the app home.
- **Patch pattern** for another borrowed mod (agent-sidebar, reopen-tab, tabs-tasks, tmux-prefix) or herdr-chat/Shepherdr glue: an anchored patch in `integrations/<name>/`, never an edit in the app home. Copy the shape of `integrations/chat-panel/`: `patch-*.py` (each anchor must match exactly once, else nothing changes; a second run prints "already patched"), `apply.sh` (sourced by `install.sh`, name order, checks its own conditions), `README.md` (what it does, what it could not verify). Put logic that does not need the Herdr API in a plain `.js` next to the patch (the patch copies it into the mod) with a `*.test.js` beside it, as `integrations/session-goal/` does: `./check.sh` runs those with `node --test`. A new patch of this kind needs no edit to `install.sh` or the root `README.md`; `./check.sh` fails when a mod, integration or `*.pin` is missing from the README (and a pin from `AGENTS.md`).
- **Docs lines**: `README.md` and `docs/ux.md` are shared by every ticket and conflict on merge. The agent does not edit them; its report ends with the exact rows to add or change (and the old `falta` row each one replaces), and the dispatcher applies them.
- **Other sessions** work on the fork and this checkout in parallel. Before editing a herdr-chat file, run `git -C ~/src/herdr-chat-work worktree list` and `git diff upstream/main...<branch> --stat` on the active branches; name any branch touching the same file in your report.
- **Verify** with `./check.sh`. It replays every `apply.sh` twice on a temp copy of the live mods and runs `node --check` and `herdr-app check` on the result.
- **The app home is shared**: `./install.sh` belongs to the person at the keyboard, so leave it to them. Try UI work in a disposable window: `bin/playground open <name>` (the `playground` skill), with a name of your own so two agents never share one home.
- **Commit and push** only on request, with one exception: `bin/fork-check` in a herdr-chat `task/*` worktree pushes that branch to the fork (`falcaopetri/herdr-chat`) to run the suite in its CI. Plain push, never force, never `mine` or `main`.
- **Report** in the final answer: what changed, what you could not verify in the window (name each assumption), and numbered steps for the person to verify after `./install.sh --no-shepherdr`. When the brief asks for a test script or steps for the person, they go in full in this report (not only in a proof artifact or a file in the worktree). The ticket's `Status:` and `Comments` are updated by whoever dispatched you; then `bin/tickets-map` regenerates the table in `map.md` from the tickets (`./check.sh` fails if it is stale).

## After `./install.sh`

- **Open chat tabs keep the old module.** A chat view loaded before the install runs its previous code; open a new chat tab before judging a chat patch.
- **Removing a patch from the repo does not uninstall it.** The live `mods/chat` loses it at the next install, which reinstalls herdr-chat clean.
- **Test messages**: a Markdown link to a path with spaces needs `<...>`: `[name](</a b/c.md>)`.
- **Worktrees**: remove each one (`git worktree remove --force`, then `git branch -D`) once its work is merged; read the full path, since the repo's folder has a space.

## Research tickets

No worktree and no code: the agent appends to `.scratch/<feature>/research/` and comments on the tickets. A negative claim ("404", "does not exist", "not supported") goes into a ticket only after a second look by another route (the repo's API listing, `gh search repos`, the owner's other repos); a wrong one blocks real options. The dispatcher applies Status and Blocked-by changes and corrects any comment that proved wrong.
