# Sourced by install.sh (step 4e5, via integrations/apply-all.sh); uses $APP and backup(). Shepherdr's Tasks panel, not herdr-chat's:
# runs whether or not herdr-chat is installed.
_or="$(dirname "${BASH_SOURCE[0]}")"
if [[ -f "$APP/mods/tasks/main.js" ]]; then
  backup mods/tasks
  python3 -I "$_or/patch-needscard.py" "$APP"
else
  echo "needs-card: tasks mod not installed here (already patched: nothing to do)"
fi
