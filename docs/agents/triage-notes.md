# Triage notes

Rules for triaging a ticket here, on top of the `triage` skill (which is not versioned).

- **Redundancy check includes the Herdr API.** Before writing "the app cannot do X", grep `~/.config/herdr-app/gpui-kit.d.ts` and `herdr.d.ts` for the symbol and run `gh search issues <words> --repo herdrdev/herdr-app`. A brief once said a mod "cannot read a selection" while `TextView.on_selection_change` existed.
- **Name a ticket by its subject** in chat ("the Mermaid ticket"), a number only in parentheses: the maintainer does not remember numbers.
- **Cite a ticket file by the path `ls` or `bin/tickets-map` printed**, never one deduced from a glob.
- **Posts to other people's repos** are drafted in `.scratch/<feature>/` and shown first; keep the maintainer's work-machine reasons out of the text.
- **Some backlog items were seen on the work computer** and may not reproduce here (other installs, e.g. `terminal-notifier`). If a repro fails or you need a fact from there, say so and ask Antonio to try it at work; do not close the item as "cannot reproduce".
- **Reproduce before drafting a ticket for someone else's repo**, in the smallest setup that shows it (e.g. a throwaway mod in `bin/playground`), and say in the text only what you reproduced. Use invented examples, never his real data (amounts, names, text from his chats): a post is public.
