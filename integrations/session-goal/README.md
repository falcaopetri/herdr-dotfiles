# session-goal: a session's goal is its title, on the tab and in the sidebar (tickets 06 and 19)

Applied by `apply.sh` (sourced by `install.sh`, step 4e5, after the auto-tabs patch), only while `tabs-tasks` / `agent-sidebar` are installed. Decision: `docs/adr/0001-goal-is-the-title-source.md`. Check with `./check.sh`.

One resolver, `goal.js` (`resolveTitle`, copied into `tabs-tasks/` and `agent-sidebar/`, tested by `goal.test.js`): a name typed by hand wins, else the goal cut to 40 characters, else what each place derives today (conversation title, program, folder). With a goal, the agent's own title becomes a subtitle (row tooltip and the expanded row's second line). A goal set in the window lives in shared state `session-goal.set` (terminal address -> text), so it survives a restart of the app.

## A session opened by Plate (or any caller)

`herdr-app do tab.new '{"mod": "chat", "props": {"chat": "c-…", "provider": "devin", "cwd": "/…", "goal": "…", "model": "…"}}'`. Needs a herdr-chat with `goal` and `model` props (branch `feat/goal-model` of my fork): it keeps the goal in the chat's registry and puts it on the host terminal as the label `herdr-chat.goal`, which `goal.js` reads (`goalFor`). Nothing sets shared state from outside, so no mod command with arguments is needed (Herdr drops them: herdrdev/herdr-app#835). Editing the goal in the window wins over the label; clearing it keeps it cleared. A tab named with that goal, whole or cut with "…", is renamed when the goal changes. `model` is herdr-chat's alone (see its `docs/dev/protocol.md`).

- `patch-tabs.py`: `tabs-tasks/names.js` names a tab after the goal of the terminal in it. A tab renamed by hand is never touched (the guard in names.js). The names the launcher gives a tab (`claude`, `codex`, `devin`, `pi`) count as unnamed.
- `patch-sidebar.py`: `agent-sidebar` `model.js` titles the row through `resolveTitle`; a row without a goal is titled exactly as before. A small "sem goal" marker on agent rows without one opens the rename field in goal mode (Enter saves, empty clears); `herdr-app do agent-sidebar.goal` (`cmd+shift+g`) does the same for the focused session. A timer gives a goal chosen in the launcher to the new terminal (below).
- `patch-launcher.py`: after an agent is picked in `cmd+n` (Enter, click or option+N; a shell skips it) a required "Goal" step: Enter starts, empty Enter says it is required, Esc goes back. The goal is not sent to the agent. The launcher cannot know the new terminal's address (the chat host appears later), so it records `{cwd, goal, at}` in `session-goal.pending` and the sidebar assigns it to the first new agent terminal in that folder (within 2 minutes).

Not done: the click-to-edit on the tab itself (use the sidebar marker or the key); a goal set or edited in the window does not follow a session that comes back under a new terminal address (reopen-tab, a restarted host). One a chat was opened on does follow, as it was opened (the chat's registry keeps it). A tab renamed by hand shows its name while the sidebar row shows the goal (the sidebar only sees a manual pane name).
Not verified in a window: see the report of ticket 06/19.
