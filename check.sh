#!/usr/bin/env bash
# Validates the repo without touching the app home: syntax of the scripts, JSON, my mods, and every
# integrations/*/apply.sh replayed (twice, for idempotence) on a temp copy of the live mods.
# Usage: ./check.sh [--quick]   (--quick skips the patch replay)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_LIVE="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
fail=0
step() { printf '\n== %s\n' "$1"; }
bad() { echo "FAIL: $1"; fail=1; }

step "shell syntax"
for f in install.sh upstream.sh check.sh integrations/*/*.sh; do bash -n "$HERE/$f" || bad "$f"; done

step "JSON"
for f in keys.json programs.json integrations/devin/hooks.snippet.json; do
  [[ -f "$HERE/$f" ]] && { jq empty "$HERE/$f" || bad "$f"; }
done

step "python syntax"
for f in "$HERE"/integrations/*/*.py "$HERE"/integrations/*/*/*.py; do
  [[ -f "$f" ]] && { python3 -B -c 'import ast,sys; ast.parse(open(sys.argv[1]).read())' "$f" || bad "${f#$HERE/}"; }
done

step "unit tests of the patches' helpers (node --test)"
tests=("$HERE"/integrations/*/*.test.js)
[[ -f "${tests[0]}" ]] && { node --test "${tests[@]}" >/dev/null 2>&1 || { node --test "${tests[@]}" 2>&1 | tail -30; bad "node --test"; }; }

step "ticket map (.scratch)"
[[ -d "$HERE/.scratch" ]] && { python3 -B "$HERE/bin/tickets-map" --check || bad "map.md out of date: run bin/tickets-map"; }

step "my mods (herdr-app check)"
for m in "$HERE"/mods/*/; do herdr-app check "$m" || bad "${m#$HERE/}"; done

if [[ ${1:-} != --quick ]]; then
  step "patch replay on a temp copy of $APP_LIVE/mods"
  if [[ ! -f "$APP_LIVE/mods/chat/main.js" || ! -f "$APP_LIVE/mods/chat.orig/main.js" ]]; then
    echo "skipped: needs herdr-chat installed (mods/chat and mods/chat.orig in the app home)"
  else
    TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
    mkdir -p "$TMP/mods"
    # Start from herdr-chat's clean mod when its clone is there (the live one may already carry the patches).
    CLEAN="${HERDR_CHAT_SRC:-$HOME/src/herdr-chat}/herdr-app/mods/chat"
    if [[ -d "$CLEAN" ]]; then cp -R "$CLEAN" "$TMP/mods/chat"; else cp -R "$APP_LIVE/mods/chat" "$TMP/mods/chat"; fi
    cp -R "$APP_LIVE/mods/chat.orig" "$TMP/mods/chat.orig"
    APP="$TMP"; HERDR_CHAT=1; backup() { :; }
    # The patches install.sh runs before the apply.sh loop (steps 4e3, 4e4); the apply.sh anchors build on them.
    python3 -I "$HERE/integrations/chat-scroll/patch-timeline.py" "$TMP" >/dev/null || bad "chat-scroll"
    python3 -I "$HERE/integrations/assistant/patch-assistant.py" "$TMP" >/dev/null || bad "assistant"
    for round in 1 2; do
      for apply in "$HERE"/integrations/*/apply.sh; do
        [[ -f "$apply" ]] || continue
        out="$(source "$apply" 2>&1)" || { bad "round $round: ${apply#$HERE/}"; echo "$out"; continue; }
        if [[ $round = 1 ]]; then echo "$out"
        elif [[ $out != *"already patched"* ]]; then echo "FAIL: round 2 changed things (${apply#$HERE/}): $out"; fail=1; fi
      done
    done
    for f in "$TMP"/mods/chat/*.js; do node --check "$f" 2>&1 || bad "node --check ${f#$TMP/}"; done
    herdr-app check "$TMP/mods/chat" || bad "herdr-app check on the patched chat"
  fi
fi

echo; [[ $fail = 0 ]] && echo "check: all good" || { echo "check: FAILED"; exit 1; }
