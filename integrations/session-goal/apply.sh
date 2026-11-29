# Sourced by install.sh (step 4e5); uses $APP and backup(). Runs after 4d (auto-tabs makes tabs-tasks/names.js) and before 4f.
_sg="$(dirname "${BASH_SOURCE[0]}")"
if [[ -f "$APP/mods/tabs-tasks/names.js" ]]; then
  backup mods/tabs-tasks
  python3 -I "$_sg/patch-tabs.py" "$APP"
fi
if [[ -f "$APP/mods/agent-sidebar/model.js" && -f "$APP/mods/agent-sidebar/main.js" ]]; then
  backup mods/agent-sidebar
  python3 -I "$_sg/patch-sidebar.py" "$APP"
  [[ -f "$APP/mods/agent-sidebar/launcher.js" ]] && python3 -I "$_sg/patch-launcher.py" "$APP"
fi
[[ -f "$APP/mods/tabs-tasks/names.js" || -f "$APP/mods/agent-sidebar/model.js" ]] || echo "session-goal: tabs-tasks and agent-sidebar are not installed here (already patched: nothing to do)"
unset _sg
