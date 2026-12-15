#!/bin/sh
# Devin's PreToolUse hook -> herdr-status.sh beside it. Working, except a tool that waits on the
# person (ask_user_question): blocked, so the task gives the Assistant its "blocked" news (HD-30).
# PermissionRequest already reports blocked for approvals; a question fires no PermissionRequest,
# so without this the worker reads Working the whole time it waits. The hook's JSON is on stdin;
# only the first tool_name is read (grep/sed: no jq needed in the hook's environment).
tool=$(cat | grep -o '"tool_name"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/')
case "$tool" in
  ask_user_question) state=blocked ;;
  *) state=working ;;
esac
exec sh "$(dirname "$0")/herdr-status.sh" "$state" </dev/null
