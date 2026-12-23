# Sourced by install.sh (step 4e5); uses $APP and backup().
if [[ -f "$APP/mods/cockpit/sidebar.js" && -f "$APP/mods/reopen-tab/plan.js" ]]; then
  backup mods/cockpit; backup mods/reopen-tab
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch.py" "$APP"
else
  echo "cockpit sidebar: skipped, nothing to do or already patched (needs cockpit and reopen-tab)"
fi
