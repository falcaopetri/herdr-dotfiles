# Sourced by install.sh (step 4e5); uses $APP, $HERDR_CHAT and backup(). My session search: patch.py over the borrowed `sessions`
# mod (sources.tsv) and, for "Recently closed", herdr-chat's chat. It opens sessions as chats, so it needs herdr-chat.
if [[ $HERDR_CHAT = 1 && -f "$APP/mods/sessions/main.js" && -f "$APP/mods/chat/main.js" ]]; then
  backup mods/sessions; backup mods/chat
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch.py" "$APP"
else
  echo "sessions search: skipped, nothing to do or already patched (needs herdr-chat and mods/sessions)"
fi
