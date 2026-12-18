#!/bin/sh
# Installs the Devin -> herdr status hooks. Idempotent; backs up config.json to config.json.bak.
set -e
here=$(cd "$(dirname "$0")" && pwd)
DEVIN=${DEVIN_CONFIG_HOME:-$HOME/.config/devin}
command -v jq >/dev/null || { echo "jq is required" >&2; exit 1; }
mkdir -p "$DEVIN"
cp "$here/herdr-status.sh" "$DEVIN/herdr-status.sh"; chmod +x "$DEVIN/herdr-status.sh"
cp "$here/herdr-pretool.sh" "$DEVIN/herdr-pretool.sh"; chmod +x "$DEVIN/herdr-pretool.sh"
cp "$here/herdr-ask.sh" "$DEVIN/herdr-ask.sh"; chmod +x "$DEVIN/herdr-ask.sh"
cp "$here/herdr-watch.sh" "$DEVIN/herdr-watch.sh"; chmod +x "$DEVIN/herdr-watch.sh"
t=$DEVIN/config.json
[ -f "$t" ] || echo '{}' > "$t"
cp "$t" "$t.bak"
hooks=$(sed -e "s#__SCRIPT__#$DEVIN/herdr-status.sh#g" -e "s#__PRETOOL__#$DEVIN/herdr-pretool.sh#g" -e "s#__ASK__#$DEVIN/herdr-ask.sh#g" "$here/hooks.snippet.json")
# replace only entries that reference our hook scripts; keep the user's other hooks
jq --argjson new "$hooks" '
  .hooks = ((.hooks // {}) as $old
    | reduce ($new.hooks|keys[]) as $k ($old;
        .[$k] = ((.[$k] // [] | map(select(([.hooks[]?.command] | any(test("herdr-(status|ask|pretool).sh"))) | not))) + $new.hooks[$k])))
' "$t.bak" > "$t.tmp" && mv "$t.tmp" "$t"
mkdir -p "$HOME/.local/bin" && cp "$here/devin-archive" "$HOME/.local/bin/devin-archive" && chmod +x "$HOME/.local/bin/devin-archive"
echo "Devin hooks installed. Restart running Devin sessions."
