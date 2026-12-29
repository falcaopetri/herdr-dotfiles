#!/usr/bin/env bash
# Validates the repo without touching the app home: syntax of the scripts, JSON, my mods, and every
# integrations/*/apply.sh replayed (twice, for idempotence) on a temp copy of the live mods.
# Usage: ./check.sh [--quick|--against-pins]
#   --quick          skips the patch replay
#   --against-pins   also replays every patch of install.sh (integrations/apply-all.sh) on the mods as the pins in sources.tsv,
#                    herdr-chat.pin and shepherdr.pin have them (downloads what is not cached): run it BEFORE moving a pin
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_LIVE="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
fail=0; FAILS=()
step() { printf '\n== %s\n' "$1"; }
bad() { echo "FAIL: $1"; fail=1; FAILS+=("$1"); }

step "shell syntax"
for f in install.sh upstream.sh check.sh integrations/*/*.sh; do bash -n "$HERE/$f" || bad "$f"; done

step "JSON"
for f in keys.json programs.json settings.json integrations/devin/hooks.snippet.json; do
  [[ -f "$HERE/$f" ]] && { jq empty "$HERE/$f" || bad "$f"; }
done

step "python syntax"
for f in "$HERE"/integrations/*/*.py "$HERE"/integrations/*/*/*.py; do
  [[ -f "$f" ]] && { python3 -B -c 'import ast,sys; ast.parse(open(sys.argv[1]).read())' "$f" || bad "${f#$HERE/}"; }
done

step "cards install step is idempotent"
CT="$(mktemp -d)"; mkdir -p "$CT/app/mods/chat" "$CT/home" "$CT/src/bin"; echo '{}' > "$CT/app/mods/chat/config.json"; : > "$CT/src/bin/hc-stop-cards.mjs"
for _ in 1 2; do HOME="$CT/home" HERDR_APP_HOME="$CT/app" HERDR_CHAT_SRC="$CT/src" "$HERE/integrations/cards/install.sh" || bad "integrations/cards/install.sh"; done
[[ "$(jq '.hooks.Stop | length' "$CT/home/.claude/settings.json")" == 1 && "$(jq -r .cards "$CT/app/mods/chat/config.json")" == true ]] || bad "cards install step is not idempotent"
# Devin's config gets the cards server once (its other keys kept, the old file backed up), pointing at the installed clone
echo '{"mcpServers":{"other":{"command":"x","args":[]}}}' > "$CT/devin.json"; : > "$CT/src/bin/hc-cards-mcp.mjs"
for i in 1 2; do HOME="$CT/home" HERDR_APP_HOME="$CT/app" HERDR_CHAT_SRC="$CT/src" DEVIN_CONFIG="$CT/devin.json" BACKUP="$CT/bk$i" "$HERE/integrations/cards/install.sh" || bad "integrations/cards/install.sh (devin)"; done
[[ "$(jq -r '.mcpServers.cards.args[0]' "$CT/devin.json")" == "$CT/src/bin/hc-cards-mcp.mjs" && "$(jq '.mcpServers | keys | length' "$CT/devin.json")" == 2 && -f "$CT/bk1/devin/config.json" && ! -e "$CT/bk2/devin/config.json" ]] || bad "cards install step does not register the devin server once"
rm -rf "$CT"

step "no URL.pathname for file paths (it keeps %20: breaks under \"Not Synced\")"
if grep -rn --include='*.js' --include='*.mjs' 'import.meta.url).pathname' "$HERE"/integrations "$HERE"/mods 2>/dev/null; then bad "use fileURLToPath(new URL(..., import.meta.url))"; fi

step "unit tests of the patches' helpers and my mods (node --test)"
tests=("$HERE"/integrations/*/*.test.js "$HERE"/mods/*/*.test.js)
[[ -f "${tests[0]}" ]] && { node --test "${tests[@]}" >/dev/null 2>&1 || { node --test "${tests[@]}" 2>&1 | tail -30; bad "node --test"; }; }

step "ticket map (.scratch)"
[[ -d "$HERE/.scratch/herdr-backlog" ]] && { python3 -B "$HERE/bin/tickets-map" --check || bad "map.md out of date: run bin/tickets-map"; }

step "docs name every mod, integration and pin"
for d in "$HERE"/mods/*/ "$HERE"/integrations/*/; do
  n="$(basename "$d")"; grep -q -- "$n" "$HERE/README.md" || bad "README.md does not mention ${d#$HERE/}"
done
for f in "$HERE"/*.pin; do
  n="$(basename "$f")"
  for doc in README.md AGENTS.md; do grep -q -- "$n" "$HERE/$doc" || bad "$doc does not mention $n"; done
done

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
    # Shepherdr's tasks mod too: needs-card patches it (the other apply.sh patches still skip on their own conditions).
    # Clean from Shepherdr's clone when it is there, so the anchors are still tested once the live one is patched.
    TASKS="${SHEPHERDR_SRC:-$HOME/src/shepherdr}/mods/tasks"; [[ -d "$TASKS" ]] || TASKS="$APP_LIVE/mods/tasks"
    [[ -d "$TASKS" ]] && cp -R "$TASKS" "$TMP/mods/tasks"
    # cockpit and reopen-tab: cockpit-sidebar patches them. cockpit's own clone is the clean one, as above.
    COCKPIT="${COCKPIT_SRC:-$HOME/.claude/plugins/marketplaces/cockpit}/app/mods/cockpit"; [[ -d "$COCKPIT" ]] || COCKPIT="$APP_LIVE/mods/cockpit"
    [[ -d "$COCKPIT" ]] && cp -R "$COCKPIT" "$TMP/mods/cockpit"
    [[ -d "$APP_LIVE/mods/reopen-tab" ]] && cp -R "$APP_LIVE/mods/reopen-tab" "$TMP/mods/reopen-tab"
    # sessions, clean from its cached tarball (not from the live app, which may carry the patch).
    read -r _ srepo spath ssha _ < <(grep '^sessions[[:space:]]' "$HERE/sources.tsv")
    STB="${HERDR_DOTFILES_CACHE:-$HOME/.cache/herdr-dotfiles}/${srepo//\//_}-$ssha.tar.gz"
    if [[ -s $STB ]]; then mkdir -p "$TMP/x" && tar -xzf "$STB" -C "$TMP/x" --strip-components=1 && cp -R "$TMP/x/$spath" "$TMP/mods/sessions"
    else echo "note: sessions not replayed (no $STB: ./install.sh --fetch)"; fi
    # The layouts cockpit-tasks is built from, when this machine has them.
    mkdir -p "$TMP/layouts"; for f in layouts/cockpit.json layouts/shepherdr.json keys.json; do [[ -f "$APP_LIVE/$f" ]] && cp "$APP_LIVE/$f" "$TMP/$f"; done
    APP="$TMP"; HERDR_CHAT=1; backup() { :; }
    # The patches install.sh runs before the apply.sh loop (step 4e4); the apply.sh anchors build on them.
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
    for m in cockpit reopen-tab sessions; do
      [[ -d "$TMP/mods/$m" ]] || continue
      for f in "$TMP/mods/$m"/*.js; do node --check "$f" 2>&1 || bad "node --check ${f#$TMP/}"; done
      herdr-app check "$TMP/mods/$m" || bad "herdr-app check on the patched $m"
    done
    if [[ -d "$TMP/mods/tasks" ]]; then
      for f in "$TMP"/mods/tasks/*.js; do node --check "$f" 2>&1 || bad "node --check ${f#$TMP/}"; done
      herdr-app check "$TMP/mods/tasks" || bad "herdr-app check on the patched tasks"
    fi
  fi
fi

if [[ ${1:-} = --against-pins ]]; then
  step "every patch on the pinned upstream mods"
  CACHE="${HERDR_DOTFILES_CACHE:-$HOME/.cache/herdr-dotfiles}"; mkdir -p "$CACHE"
  CHATSRC="${HERDR_CHAT_SRC:-$HOME/src/herdr-chat}"; SHEPSRC="${SHEPHERDR_SRC:-$HOME/src/shepherdr}"
  PT="$(mktemp -d)"; trap 'rm -rf "$PT"' EXIT; mkdir -p "$PT/mods" "$PT/x"
  while IFS=$'\t' read -r mod repo subpath sha _l _m; do
    [[ -z $mod || $mod == \#* ]] && continue
    tb="$CACHE/${repo//\//_}-$sha.tar.gz"
    if [[ ! -s $tb ]]; then
      curl -fsSL --retry 3 -o "$tb.part" "https://codeload.github.com/$repo/tar.gz/$sha" && mv "$tb.part" "$tb" || { bad "download $repo@${sha:0:7}"; continue; }
    fi
    mkdir -p "$PT/x/$mod" && tar -xzf "$tb" -C "$PT/x/$mod" --strip-components=1 && mkdir -p "$PT/mods/$mod" \
      && rsync -a --exclude '*.d.ts' --exclude jsconfig.json "$PT/x/$mod/$subpath/" "$PT/mods/$mod/"
  done < "$HERE/sources.tsv"
  read -r _ csha < <(grep -v '^#' "$HERE/herdr-chat.pin"); read -r srepo ssha < <(grep -v '^#' "$HERE/shepherdr.pin")
  git -C "$CHATSRC" cat-file -e "$csha^{commit}" 2>/dev/null || git -C "$CHATSRC" fetch -q origin || bad "fetch herdr-chat@${csha:0:7}"
  git -C "$SHEPSRC" cat-file -e "$ssha^{commit}" 2>/dev/null || git -C "$SHEPSRC" fetch -q "https://github.com/$srepo" "+refs/heads/*:refs/remotes/pin/*" || bad "fetch shepherdr@${ssha:0:7}"
  mkdir -p "$PT/chat" "$PT/shep"
  git -C "$CHATSRC" archive "$csha" herdr-app/mods | tar -x -C "$PT/chat" || bad "herdr-chat@${csha:0:7} has no herdr-app/mods"
  git -C "$SHEPSRC" archive "$ssha" mods | tar -x -C "$PT/shep" 2>/dev/null || echo "note: shepherdr@${ssha:0:7} has no mods/ (the patches for its mods will be skipped by their own conditions)"
  for m in chat new-chat chat-menu chat-agents; do [[ -d "$PT/chat/herdr-app/mods/$m" ]] && cp -R "$PT/chat/herdr-app/mods/$m" "$PT/mods/$m"; done
  [[ -d "$PT/shep/mods/chat" ]] && cp -R "$PT/shep/mods/chat" "$PT/mods/chat.orig"
  for m in tabs-tasks new-menu-tasks pane-chat tasks; do [[ -d "$PT/shep/mods/$m" ]] && cp -R "$PT/shep/mods/$m" "$PT/mods/$m"; done
  APP="$PT"; backup() { :; }; HERDR_CHAT=0; [[ -f "$PT/mods/new-chat/mod.json" ]] && HERDR_CHAT=1; KEEP_GOING=1
  for round in 1 2; do
    FAILED=(); source "$HERE/integrations/apply-all.sh" >"$PT/out.txt" 2>&1 || bad "round $round aborted"
    grep -v '^$' "$PT/out.txt"
    for p in ${FAILED[@]+"${FAILED[@]}"}; do bad "round $round: $p"; done
    if [[ $round = 1 ]]; then cp -R "$PT/mods" "$PT/mods.r1"
    else diff -rq "$PT/mods.r1" "$PT/mods" >/dev/null || bad "round 2 changed files: a patch is not idempotent"; fi
  done
  for f in "$PT"/mods/*/*.js; do node --check "$f" 2>&1 || bad "node --check ${f#$PT/}"; done
  for m in chat sessions agent-sidebar tabs-tasks new-menu-tasks reopen-tab file-editor tmux-prefix tasks; do
    [[ -d "$PT/mods/$m" ]] && { herdr-app check "$PT/mods/$m" >/dev/null 2>&1 || { herdr-app check "$PT/mods/$m" 2>&1 | grep -v WARN | tail -5; bad "herdr-app check $m (pinned)"; }; }
  done
fi

echo; [[ $fail = 0 ]] && echo "check: all good" || { echo "check: FAILED"; printf '  - %s\n' "${FAILS[@]}"; exit 1; }
