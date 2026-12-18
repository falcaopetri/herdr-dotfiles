#!/bin/sh
# Devin's PermissionRequest hook -> the Shepherdr chat's approval card. It hands Devin's hook input to the chat's own
# ask-hook.sh (written for Claude Code: it leaves the request for the chat card and waits for the answer, up to 30 minutes)
# and turns the answer into Devin's decision format. No answer, or no chat: it prints nothing and Devin asks in the terminal.
#   Claude: {"hookSpecificOutput":{"decision":{"behavior":"allow"|"deny","message":..}}}
#   Devin:  {"decision":"approve"|"block","reason":..}
# Once the card has decided, the worker is no longer waiting: its status goes back to working at once (ticket 31). The
# status hook set blocked before this one ran, and Devin's next tool hook comes only after the tool ends, so a worker
# that waits on a reviewer or a long shell after an approval would stay "blocked" for the whole wait.
# The same goes for Devin's own terminal prompt (no card): herdr-watch.sh flips blocked back to working when the
# prompt is answered, since no hook runs between the answer and PostToolUse.
app="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
# With herdr-chat installed (its new-chat mod, as in install.sh) no chat draws a card for Devin: Shepherdr's chat, patched for
# Devin, is replaced, and herdr-chat answers its own Devin chats. Waiting would leave this hook up to 30 minutes unanswered.
# Every exit below that leaves the decision to Devin's terminal prompt starts the watcher first: the status hook already
# reported blocked, and only the watcher sees the prompt leave the screen.
watch() {
  # no terminal id: the watcher could not read this terminal's screen, so it would report another's
  [ -n "${HC_TERMINAL_ID:-}" ] || exit 0
  d="${DEVIN_CONFIG_HOME:-$HOME/.config/devin}"
  mkdir -p "$d" 2>/dev/null
  n="$(date +%s)-$$"
  printf '%s' "$n" >"$d/.herdr-watch${HC_TERMINAL_ID:+-$HC_TERMINAL_ID}" 2>/dev/null
  (nohup sh "$(dirname "$0")/herdr-watch.sh" "$n" </dev/null >/dev/null 2>&1 &)
  exit 0
}
[ -f "$app/mods/new-chat/mod.json" ] && watch
hook="$app/mods/chat/ask-hook.sh"
[ -f "$hook" ] && command -v jq >/dev/null 2>&1 || watch
out=$(sh "$hook") || watch
[ -n "$out" ] || watch
decision=$(printf '%s' "$out" | jq -c '(.hookSpecificOutput.decision // {}) as $d
  | if $d.behavior == "allow" then {decision: "approve"}
    elif $d.behavior == "deny" then {decision: "block", reason: ($d.message // "Denied in Herdr")}
    else empty end' 2>/dev/null)
[ -n "$decision" ] || watch
printf '%s\n' "$decision"
sh "$(dirname "$0")/herdr-status.sh" working </dev/null
exit 0
