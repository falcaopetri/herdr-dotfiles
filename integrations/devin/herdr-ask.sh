#!/bin/sh
# Devin's PermissionRequest hook -> the Shepherdr chat's approval card. It hands Devin's hook input to the chat's own
# ask-hook.sh (written for Claude Code: it leaves the request for the chat card and waits for the answer, up to 30 minutes)
# and turns the answer into Devin's decision format. No answer, or no chat: it prints nothing and Devin asks in the terminal.
#   Claude: {"hookSpecificOutput":{"decision":{"behavior":"allow"|"deny","message":..}}}
#   Devin:  {"decision":"approve"|"block","reason":..}
# Once the card has decided, the worker is no longer waiting: its status goes back to working at once (ticket 31). The
# status hook set blocked before this one ran, and Devin's next tool hook comes only after the tool ends, so a worker
# that waits on a reviewer or a long shell after an approval would stay "blocked" for the whole wait.
app="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
# With herdr-chat installed (its new-chat mod, as in install.sh) no chat draws a card for Devin: Shepherdr's chat, patched for
# Devin, is replaced, and herdr-chat answers its own Devin chats. Waiting would leave this hook up to 30 minutes unanswered.
[ -f "$app/mods/new-chat/mod.json" ] && exit 0
hook="$app/mods/chat/ask-hook.sh"
[ -f "$hook" ] && command -v jq >/dev/null 2>&1 || exit 0
out=$(sh "$hook") || exit 0
[ -n "$out" ] || exit 0
decision=$(printf '%s' "$out" | jq -c '(.hookSpecificOutput.decision // {}) as $d
  | if $d.behavior == "allow" then {decision: "approve"}
    elif $d.behavior == "deny" then {decision: "block", reason: ($d.message // "Denied in Herdr")}
    else empty end' 2>/dev/null)
[ -n "$decision" ] || exit 0
printf '%s\n' "$decision"
sh "$(dirname "$0")/herdr-status.sh" working </dev/null
exit 0
