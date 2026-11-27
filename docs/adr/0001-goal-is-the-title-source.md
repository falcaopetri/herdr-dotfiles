# 0001 · The goal is the single source of a session's title

Status: accepted (2026-11-27)

## Context
Tab and sidebar showed different titles for the same session (ticket 06, again on 2026-11-21). Each took it from a different place (conversation title vs. a derived label).

## Decision
A session has a **goal**, given at creation (launcher or Plate). Tab and sidebar both read the goal as the main line, cut to about 40 characters; the title the agent generates is shown as a small subtitle. A session without a goal keeps today's precedence (manual name, conversation title, program/folder) and shows a clickable "sem goal" marker; creation is never blocked. The goal can be edited later; editing changes the title only and sends nothing to the agent.

## Consequences
- Tickets 06 and 07 are solved by one field instead of by keeping two resolvers in sync.
- Plate may create a session passing goal, cwd, agent and optionally a prompt; the Herdr side is here, the caller is in the Plate repo.
- No model call is made to make a title (the goal is truncated, not summarized).
