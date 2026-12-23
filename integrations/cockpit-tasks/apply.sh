# Sourced by install.sh (step 4e5); uses $APP, $HERE, $HERDR_CHAT and backup().
# Layout "cockpit-tasks", generated on every install from the installed layouts, so cockpit and Shepherdr updates carry over.
if [[ $HERDR_CHAT = 1 && -f "$APP/layouts/cockpit.json" && -f "$APP/layouts/shepherdr.json" ]]; then
  backup layouts/cockpit-tasks.json   # keys.json was backed up by step 2
  # An extra layout: a cockpit or Shepherdr update that renames a node must not stop the rest of the install.
  node "$HERE/integrations/cockpit-tasks/build.js" "$APP" "$HERE/keys.json" || echo "warn  layout cockpit-tasks not built (see above); the previous file, if any, is kept" >&2
else
  echo "layout cockpit-tasks: skipped, nothing to do or already patched (needs herdr-chat and the cockpit and Shepherdr layouts)"
fi
