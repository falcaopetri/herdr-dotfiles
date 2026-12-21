# Posting to other people's repos

Applies to issues, comments and PRs on any repo that is not mine (ChmaraX/herdr-chat, jeffarese/herdr-agents-sidebar, herdrdev/*, eliasstravik/shepherdr). Each step ends on a check you can see.

1. **Draft** in `.scratch/upstream/<topic>.md` (gitignored), one file per post, holding the exact body that goes to `--body-file` (diagrams and attribution line included). Ask for the ok as its own question, naming the repo and the action. Done when the person has seen the text and said ok. Their ok covers that text; a changed text needs a new ok. Keep work-machine reasons and private paths out of it.
2. **Check it is new.** `gh search issues <words> -R <repo>`, open PRs included. Done when the draft names the closest existing issue or says none was found.
3. **Read the destination's rules right before writing the body.** `git fetch`, then `CONTRIBUTING.md`, `AGENTS.md` and any `.agents/skills/*pull-request*` of the target's `main`. Rules appear without notice (ChmaraX added a PR skill the day the first PRs were ready). Done when the body follows the sections and title format those files ask for.
4. **Rebase on the target's `main`**, then `bin/fork-check` for herdr-chat (`docs/agents/fork.md`). Done when it prints `FORK-CHECK OK` for the pushed commit.
5. **Push with `--force-with-lease`** to the fork, then `gh pr create -R <owner/repo> --head falcaopetri:<branch>`. A UI change not yet seen in the app window goes as `--draft`, saying so.
6. **Say what proof is missing.** This machine has no Docker, so ChmaraX's `box scene` clips cannot be made here: the PR text states how the change was checked instead.
7. **Record** the PR/issue number in the `docs/ux.md` row and end the PR body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

Which repo: `herdrdev/herdr-app` takes bugs of the desktop app and its mod API (`TextView`, layouts, notifications); `herdrdev/herdr` is the terminal runtime and closes those as the wrong component (herdr#6423 did). Search `herdr-app` for an existing issue first: a closed-as-stale one (herdr-app#1069, bold) takes a comment, not a new issue.

Screenshots: `gh issue create|edit|comment --attach <png>` needs write access to the repo, so on someone else's repo it fails ("attaching files requires write access"). Put the image on the clipboard (`osascript -e 'set the clipboard to (read (POSIX file "<png>") as «class PNGf»)'`) and ask the person to paste it into the issue in the browser. Use invented text in the screenshot, never his data.

Small first contact: an issue for a bug, a PR only after the maintainer answers or a few days pass, for repos that have never had one.
