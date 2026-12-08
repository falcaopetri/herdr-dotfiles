#!/bin/sh
# Installed as mods/chat/ask-hook.sh while herdr-chat stands in for Shepherdr's chat (apply-all.sh, step 4f2): Claude's
# PermissionRequest hook and a task worker's `herdr-task _allow` still run that path. Shepherdr's own script, kept in
# mods/chat.orig, does the work; its cards are drawn by the Tasks panel, which is still Shepherdr's chat (patch-panel.py).
#
# herdr-chat's own chats are left out: its host marks the agents it starts with HERDR_CHAT_HOST and shows their
# permission cards itself, and the hook runs for them too. Shepherdr's script would file a second request under the
# host's terminal and wait on it. A task worker's chain (HERDR_ASK_CHAINED) is never one of those chats.
#
# Devin's hooks also run this script (Devin loads Claude's hooks from ~/.claude/settings.json), and Devin sets
# DEVIN_PROJECT_DIR in them. Devin draws its own approval prompt in the terminal only after the hook ends, so waiting here
# for a card would hang the worker for up to 30 minutes (HD-30). Exit at once: Devin asks in the terminal, and the
# Assistant still gets its "blocked" news from Devin's status hook.
[ -n "${DEVIN_PROJECT_DIR:-}" ] && exit 0
[ -n "${HERDR_CHAT_HOST:-}" ] && [ -z "${HERDR_ASK_CHAINED:-}" ] && exit 0
orig="$(dirname "$0")/../chat.orig/ask-hook.sh"
[ -f "$orig" ] || exit 0
exec sh "$orig"
