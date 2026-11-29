# Sourced by install.sh (step 4e5); uses $APP, $HERDR_CHAT and backup(). Runs after chat-links (name order): it builds on its prose().
if [[ $HERDR_CHAT = 1 ]] && [[ -f "$APP/mods/chat/rich.js" && -f "$APP/mods/chat/main.js" ]]; then
  backup mods/chat
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch-quote.py" "$APP"
fi
if [[ $HERDR_CHAT = 1 ]] && [[ -f "$APP/mods/chat/quote.js" ]]; then
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch-copy-raw.py" "$APP"
fi
