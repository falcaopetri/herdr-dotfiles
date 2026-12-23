# Sourced by install.sh (step 4e5); uses $APP and backup().
if [[ -f "$APP/mods/cockpit/sidebar.js" && -f "$APP/mods/reopen-tab/plan.js" ]]; then
  backup mods/cockpit; backup mods/reopen-tab
  # cockpit updates itself, unpinned: a lost anchor must not stop the rest of the install (check.sh still fails on it).
  python3 -I "$(dirname "${BASH_SOURCE[0]}")/patch.py" "$APP" || echo "warn  cockpit sidebar not patched (see above); cockpit is left as it is" >&2
else
  echo "cockpit sidebar: skipped, nothing to do or already patched (needs cockpit and reopen-tab)"
fi
