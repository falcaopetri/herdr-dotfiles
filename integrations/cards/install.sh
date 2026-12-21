#!/usr/bin/env bash
# Conversation as cards: switch it on for the herdr-chat Assistant chats (idempotent, backs up what it changes).
#  1. chat mod config.json: "cards": true (herdr-chat's installer rewrites that file, so this runs after it).
#  2. the Stop hook of herdr-chat (bin/hc-stop-cards.mjs, a no-op outside a cards chat) into ~/.claude/settings.json.
# Devin gets the post_card server and the rule from the host (ACP + --agent-config); no Devin hook yet (its Stop stdin is unverified).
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
