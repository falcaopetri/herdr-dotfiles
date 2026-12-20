# needs-card: the question on the Needs-you card (HD-43, ticket 36)

Shepherdr's Tasks panel lists what needs the person ("Needs you", `mods/tasks` + `inbox.js`): each
item a one-line row whose second line is the reason, cut to 40 characters. The ticket's first
version: a worker that asks a real question shows the question on its card; no approve button.

- `card.js` (copied into `mods/tasks/needscard.js` by the patch): `cardText(x, ask, reason)` — the
  card's text, or null when the item isn't a question. An `ask` item cards when its hook request is
  a question (`words().kind === "questions"`, AskUserQuestion) and shows the full question text(s);
  a `waiting` or `blocked` item cards when its why holds a `?` (the agent's own status line or its
  last words). Permissions, plans, stopped agents, checks, automations and provider cutoffs stay
  one-line rows. `card.test.js` (`node --test`) covers the rule.
- `patch-needscard.py` (applied by `apply.sh` through `integrations/apply-all.sh`, only when the
  tasks mod is installed): three exact-anchor edits to `mods/tasks/main.js` — the import, a card
  check at the top of `needRow`, and the `needCard()` method. The card keeps the row's first line
  (id, task or agent, where) and gives the question its own wrapped lines below (up to 3, then cut).
  Re-applied by install.sh; a moved anchor stops it with nothing changed.

Limit: only an AskUserQuestion ask carries the whole question. For a `waiting` or `blocked` item the why
is the agent's status line when it set one (the dispatch brief asks for that, so often no `?`), else its
question, and either way it is cut to 40 characters before the panel gets it (herdr-task's `fit()`), so a longer question typed
in plain text loses its `?` and stays the cut one-line row, and a short one cards with no more text
than its row. That includes Devin workers, whose asks have no Shepherdr hook. Showing those in full
needs herdr-task to report the uncut question (a fork change, not made here).

Not verified: the card in the window (install not run, by request); how a multi-question ask wraps;
whether 3 lines is the right cap. Upstream candidate: the same cardText rule could live in
`core/needs.js` if Shepherdr wants it.
