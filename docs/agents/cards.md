# Conversation as cards

What it is, and how it is switched on: `docs/agents/cards-rule.draft.md` (rule text and wiring), `integrations/cards/` (install step), the fork's `bin/hc-cards-*` (server, rule, Stop hook) and `host/cards.ts`.

## Devin (facts found with the real CLI, 3000.1.27)

- `devin --agent-config <file>` parses strictly. `system_instructions` is a **list** of strings. Its `mcp_servers` is ignored ("not yet supported"), so the `post_card` server goes in ACP `session/new` / `session/load` `mcpServers`: `[{name, command, args, env:[{name,value}]}]`.
- Devin has hooks (`~/.config/devin/config.json`: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PermissionRequest`, `Stop`). The `Stop` stdin schema is unchecked, so no Devin Stop hook is wired: the rule plus the chat's "No card" warning stand in.
- Unverified: that Devin calls `post_card`, and whether `system_instructions` adds to or replaces its default prompt (the one real run hit "daily usage quota exhausted").
- Do not run `devin` with `--permission-mode dangerous`: the auto-mode check denies it.
