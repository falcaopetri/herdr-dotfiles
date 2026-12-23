# Sourced by install.sh (step 4e5); uses $APP and backup().
if [[ -f "$APP/mods/tabs-tasks/main.js" ]]; then
  backup mods/tabs-tasks
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch-tabs.py" "$APP"
else
  echo "drag-split: tabs-tasks is not installed here (already patched: nothing to do)"
fi
