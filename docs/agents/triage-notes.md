# Triage notes

Rules for triaging a ticket here, on top of the `triage` skill (which is not versioned).

- **Redundancy check includes the Herdr API.** Before writing "the app cannot do X", grep `~/.config/herdr-app/gpui-kit.d.ts` and `herdr.d.ts` for the symbol and run `gh search issues <words> --repo herdrdev/herdr-app`. A brief once said a mod "cannot read a selection" while `TextView.on_selection_change` existed.
- **Name a ticket by its subject** in chat ("the Mermaid ticket"), a number only in parentheses: the maintainer does not remember numbers.
- **Cite a ticket file by the path `ls` or `bin/tickets-map` printed**, never one deduced from a glob.
- **Posts to other people's repos** are drafted in `.scratch/<feature>/` and shown first; keep the maintainer's work-machine reasons out of the text.
- **What we cannot reproduce is dropped** (Antonio, 2026-12-17): try it once in the smallest setup (`bin/playground`); if it does not show, mark the item `dropped` in the classification and in `requests.md`, with the date. It comes back only as a new Submit entry that has a repro. Items seen on the work computer: ask him once to try there; no answer, drop.
- **Reproduce before drafting a ticket for someone else's repo**, in the smallest setup that shows it (e.g. a throwaway mod in `bin/playground`), and say in the text only what you reproduced. Use invented examples, never his real data (amounts, names, text from his chats): a post is public.
- **Submit entries carry a `ctx:` line** (host, macOS, herdr-app version, herdr-chat pin; added by `mods/submit` on submit). Read it first: "works here, not at work" shows as a different host or pin. A bug entry without steps and expected result gets one question back before any work.
