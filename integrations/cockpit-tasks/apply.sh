# Sourced by install.sh (step 4e5); uses $APP, $HERE, $HERDR_CHAT and backup().
# Layout "cockpit-tasks", generated on every install from the installed layouts, so cockpit and Shepherdr updates carry over.
if [[ $HERDR_CHAT = 1 && -f "$APP/layouts/cockpit.json" && -f "$APP/layouts/shepherdr.json" ]]; then
  backup layouts/cockpit-tasks.json; backup keys.json
  node "$HERE/integrations/cockpit-tasks/build.js" "$APP" "$HERE/keys.json"
else
  echo "layout cockpit-tasks: skipped, nothing to do or already patched (needs herdr-chat and the cockpit and Shepherdr layouts)"
fi
