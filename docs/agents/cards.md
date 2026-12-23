# Conversation as cards

What it is, and how it is switched on: `docs/agents/cards-rule.draft.md` (rule text and wiring), `integrations/cards/` (install step), the fork's `bin/hc-cards-*` (server, rule, Stop hook) and `host/cards.ts`.

## Devin (facts found with the real CLI, 3000.1.27)

- `devin --agent-config <file>` parses strictly. `system_instructions` is a **list** of strings. Its `mcp_servers` is ignored ("not yet supported"), so the `post_card` server goes in ACP `session/new` / `session/load` `mcpServers`: `[{name, command, args, env:[{name,value}]}]`.
- Devin 3000.1.27 accepts `mcpServers` in ACP `session/new` but never connects them (client `mcp=false`; `mcp__cards__post_card` is "not found"). So `integrations/cards/install.sh` also registers the server under `mcpServers` in `~/.config/devin/config.json` (not `mcp_config.json`, which Devin does not read; `DEVIN_CONFIG` overrides the path). It is registered globally: outside a herdr-chat chat `HC_CARDS_FILE` is unset and `post_card` returns an error saying so, but only from the herdr-chat pin that carries the guard (fork commit 49505eb, on `task/devin-cards-config` until the Assistant merges it into `mine` and the pin moves); before that pin the server posts nothing silently. Verified at the work machine in one chat (ticket 56); the install step is checked by `check.sh` on a temp copy.
- Devin has hooks (`~/.config/devin/config.json`: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PermissionRequest`, `Stop`). The `Stop` stdin schema is unchecked, so no Devin Stop hook is wired: the rule plus the chat's "No card" warning stand in.
- Unverified: that Devin calls `post_card`, and whether `system_instructions` adds to or replaces its default prompt (the one real run hit "daily usage quota exhausted").
- `session/load` (observed for `execute` and `read`) replays tool calls without `_meta["cognition.ai/inferenceToolName"]` (seen on 3000.1.27), so anything keyed on a tool's name must also work from its input and result after a reopen: `docs/research/57-cards-vanish-after-reopen.md`.
- Do not run `devin` with `--permission-mode dangerous`: the auto-mode check denies it.
