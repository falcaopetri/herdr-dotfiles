# Sourced by install.sh (step 4e5); uses $APP and backup().
if [[ -f "$APP/mods/huddle/mod.json" ]]; then
  backup layouts/shepherdr-files.json; backup layouts/cockpit.json
  # cockpit updates itself: a layout without the anchor must not stop the rest of the install.
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch.py" "$APP" || echo "warn  cards panel not docked (see above)" >&2
else
  echo "cards panel: skipped, nothing to do or already patched (needs mods/huddle)"
fi
