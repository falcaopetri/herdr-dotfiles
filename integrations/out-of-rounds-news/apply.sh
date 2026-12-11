# Sourced by install.sh (step 4e5, via integrations/apply-all.sh); uses $APP and backup(). Shepherdr's task news, not herdr-chat's:
# runs whether or not herdr-chat is installed. Stopgap until Shepherdr keeps such a line itself (issue draft: see patch-news.py).
_or="$(dirname "${BASH_SOURCE[0]}")"
if [[ -f "$APP/mods/tasks/bin/herdr_task/news.py" ]]; then
  backup mods/tasks
  python3 -I "$_or/patch-news.py" "$APP"
else
  echo "out-of-rounds-news: tasks mod not installed here (already patched: nothing to do)"
fi
