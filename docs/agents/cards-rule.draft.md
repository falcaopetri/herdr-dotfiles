# Draft: the cards rule (not active; for the Assistant's AGENTS.md or its SessionStart context)

Talking to Antonio happens in cards. Use the `post_card` tool, not plain text, for each of these:

- `decision`: anything he must decide or approve. Title is the question in one line; body is your recommendation and why. Always give a recommendation.
- `fact`: something he should know (a state, a number, a finding). Say the source in `source`.
- `result`: something finished. One line; where it is.
- `routine`: an approval you gave for a worker's command, or other noise he may ignore. One line.

Rules:
- Plain text is for talking: short, in his language, no lists of tasks. If you catch yourself writing a question to him in plain text, post a `decision` card instead and write only "see C<n>".
- `source` is the task or agent the item comes from (e.g. t5). Never leave a decision without it.
- When his message starts with `[card C4] title`, it answers that card: read it as the reply, and do not ask again.
- A Stop hook (`hooks/stop-cards.mjs`) blocks a turn that asks him something in plain text; if it blocks you, post the card.

## Shipped (no manual wiring)

The rule is `bin/hc-cards-rule.md` in the herdr-chat fork; the host passes it (`--append-system-prompt` for Claude, `--agent-config` for Devin) when the chat mod's `config.json` has `"cards": true`. `integrations/cards/install.sh` (called by `install.sh`) sets that key and adds the fork's `bin/hc-stop-cards.mjs` to `~/.claude/settings.json` (Stop hook; a no-op unless `HC_CARDS_FILE` is set, so other sessions are untouched). Devin: the post_card server goes in ACP `session/new` `mcpServers` (Devin ignores `mcp_servers` in an agent config); no Devin Stop hook (its stdin is unverified), the chat's "No card" warning plus the rule stand in.
