#!/usr/bin/env bash
# Conversation as cards: switch it on for the herdr-chat Assistant chats (idempotent, backs up what it changes).
#  1. chat mod config.json: "cards": true (herdr-chat's installer rewrites that file, so this runs after it).
#  2. the Stop hook of herdr-chat (bin/hc-stop-cards.mjs, a no-op outside a cards chat) into ~/.claude/settings.json.
#  3. Devin's own config (~/.config/devin/config.json, DEVIN_CONFIG overrides): the `cards` stdio server under mcpServers.
#     Devin 3000.1.27 ignores the ACP mcpServers the host sends, so the server is registered here; it inherits HC_CARDS_FILE
#     from the devin process. Outside herdr-chat it answers post_card with an error (bin/hc-cards-mcp.mjs, from the pin that carries
#     the guard: before that pin the server is a silent no-op outside a cards chat).
# The host still sends the ACP entry and the rule (--agent-config): harmless, and it works once Devin connects them.
# No Devin hook yet (its Stop stdin is unverified).
set -euo pipefail
APP="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
CHATSRC="${HERDR_CHAT_SRC:-$HOME/src/herdr-chat}"
BACKUP="${BACKUP:-$APP/backup-cards-$(date +%Y%m%d-%H%M%S)}"
command -v jq >/dev/null || { echo "cards: jq missing, skipped"; exit 0; }

cfg="$APP/mods/chat/config.json"
if [[ -f "$cfg" ]] && [[ "$(jq -r '.cards // false' "$cfg")" != "true" ]]; then
  mkdir -p "$BACKUP/mods/chat"; cp "$cfg" "$BACKUP/mods/chat/config.json"
  jq '.cards = true' "$cfg" > "$cfg.tmp" && mv "$cfg.tmp" "$cfg"
fi

hook="$CHATSRC/bin/hc-stop-cards.mjs"
if [[ -f "$hook" ]]; then
  cmd="node \"$hook\""
  set_f="$HOME/.claude/settings.json"; mkdir -p "$HOME/.claude"; [[ -f "$set_f" ]] || echo '{}' > "$set_f"
  if ! jq -e --arg c "$cmd" '[.hooks.Stop[]?.hooks[]? | select(.command == $c)] | length > 0' "$set_f" >/dev/null; then
    mkdir -p "$BACKUP/claude"; cp "$set_f" "$BACKUP/claude/settings.json"
    jq --arg c "$cmd" '.hooks.Stop = ((.hooks.Stop // []) + [{hooks: [{type: "command", command: $c}]}])' "$set_f" > "$set_f.tmp" && mv "$set_f.tmp" "$set_f"
  fi
fi

# 3. Devin: the server under its own mcpServers. Its node and path are the installed herdr-chat clone's (never a worktree's),
# so it is rewritten when either changes. The file is backed up before any change.
server="$CHATSRC/bin/hc-cards-mcp.mjs"
devin_cfg="${DEVIN_CONFIG:-$HOME/.config/devin/config.json}"
node_bin="$(command -v node || true)"
if [[ -f "$server" && -n "$node_bin" ]]; then
  mkdir -p "$(dirname "$devin_cfg")"; [[ -f "$devin_cfg" ]] || echo '{}' > "$devin_cfg"
  if ! jq -e --arg n "$node_bin" --arg s "$server" '.mcpServers.cards.command == $n and .mcpServers.cards.args == [$s]' "$devin_cfg" >/dev/null; then
    mkdir -p "$BACKUP/devin"; cp "$devin_cfg" "$BACKUP/devin/config.json"
    jq --arg n "$node_bin" --arg s "$server" '.mcpServers = ((.mcpServers // {}) + {cards: {command: $n, args: [$s], env: {}}})' "$devin_cfg" > "$devin_cfg.tmp" && mv "$devin_cfg.tmp" "$devin_cfg"
  fi
fi
