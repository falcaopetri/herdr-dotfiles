# Sourced by install.sh (step 4e5); uses $APP, $HERDR_CHAT and backup().
if [[ $HERDR_CHAT = 1 ]] && [[ -f "$APP/mods/chat/main.js" && -f "$APP/mods/chat.orig/main.js" ]]; then
  backup mods/chat
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch-panel.py" "$APP"
fi
