# Sourced by install.sh (step 4e5); uses $APP, $HERDR_CHAT and backup().
if [[ $HERDR_CHAT = 1 ]] && [[ -f "$APP/mods/chat/rich.js" && -f "$APP/mods/chat/main.js" ]]; then
  backup mods/chat
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch-links.py" "$APP"
fi
