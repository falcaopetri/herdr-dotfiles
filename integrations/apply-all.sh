# Every patch install.sh applies to someone else's mods (steps 4c-4f2), in order. Sourced by install.sh and by check.sh --against-pins.
# Needs $HERE, $APP, $HERDR_CHAT and backup(). `patch <integrations/..path>` fails the install on the first broken patch; with
# KEEP_GOING=1 (check.sh) it records the name in FAILED and goes on, so one run lists every patch a pin bump broke.
FAILED=()
patch() {
  python3 -I "$HERE/integrations/$1" "$APP" "${@:2}" && return 0
  [[ -n ${KEEP_GOING:-} ]] || return 1
  FAILED+=("$1")
}

# 4c. Devin in Shepherdr's chat: a small, anchored patch to its `chat` and `pane-chat` mods (a clone under another name would break
#     pane-chat, spaces-chat, coordinator, which look for mod "chat") plus devin-chat.py, which turns Devin's sqlite
#     session into the log format the chat reads. Re-applied on every install; `shepherdr update` undoes it until then.
if [[ -d "$APP/mods/chat" && $HERDR_CHAT = 0 ]]; then
  backup mods/chat; backup mods/pane-chat
  patch devin/chat/patch-chat.py
fi

# 4c-chat.orig. herdr-chat installed: Shepherdr's chat (mods/chat.orig, which the Tasks panel draws: chat-panel below) gets Devin's
#     patch too. install.sh copies the pin's chat over it, so the patch is applied again on every install.
if [[ $HERDR_CHAT = 1 && -f "$APP/mods/chat.orig/main.js" ]]; then
  patch devin/chat/patch-chat.py chat.orig
fi

# 4d. Tabs name themselves (longwave/herdr-auto-tabs' names.js, plus Devin) from Shepherdr's tab bar: a small anchored patch to
#     `tabs-tasks`. Re-applied on every install; `shepherdr update` undoes it until then.
if [[ -d "$APP/mods/tabs-tasks" && -f "$APP/mods/auto-tabs/names.js" ]]; then
  backup mods/tabs-tasks
  patch auto-tabs/patch-tabs.py
fi

# 4e. Reopen a closed tab with its Devin session: one anchored entry in reopen-tab's RESUME table (claude and codex only upstream).
#     Re-applied on every install; moving the pin in sources.tsv undoes it until then.
if [[ -f "$APP/mods/reopen-tab/plan.js" ]]; then
  backup mods/reopen-tab
  patch reopen/patch-plan.py
  # With herdr-chat installed, a closed chat tab comes back as a chat (not as its host's terminal).
  [[ -f "$APP/mods/new-chat/mod.json" ]] && { patch reopen/patch-chat.py; patch chat-keepalive/patch-reopen.py; }
  # A closed file tab (file-editor, markdown-pele) comes back too, not just tabs with a terminal.
  [[ -d "$APP/mods/file-editor" ]] && backup mods/file-editor
  patch reopen/patch-files.py
fi

# 4e2. tmux-prefix (borrowed example): my commands and the live Keep awake toggle in its list, prefix shown as cmd+e.
if [[ -f "$APP/mods/tmux-prefix/main.js" ]]; then
  patch tmux-prefix/patch-bindings.py
fi

# 4e3. A Devin task opens on its Terminal, not its (empty) Chat tab: one anchored edit to Shepherdr's tasks mod (openThread).
#      Re-applied on every install; `shepherdr update` undoes it until then. Approved explicitly (AGENTS.md, Exceptions).
if [[ -f "$APP/mods/tasks/main.js" ]]; then
  backup mods/tasks
  patch devin/tasks/patch-terminal.py
fi

# 4e4. herdr-chat opens Shepherdr's Assistant tab (props role/slot/folder/settings, no chat id).
if [[ $HERDR_CHAT = 1 && -f "$APP/mods/chat/main.js" ]]; then
  backup mods/chat
  patch assistant/patch-assistant.py
fi

# 4e5. herdr-chat patches that carry their own integrations/<name>/apply.sh (chat-panel, ...):
#      sourced in name order; each checks its own conditions. A new patch of this kind needs no edit here.
for apply in "$HERE"/integrations/*/apply.sh; do
  [[ -f "$apply" ]] || continue
  if [[ -n ${KEEP_GOING:-} ]]; then
    # In a subshell: macOS's bash 3.2 exits on a failure inside a sourced file even under `||`, which ended
    # check.sh's replay without a word.
    # A `patch` that fails in there records its name only in the subshell, so a longer FAILED fails the subshell too.
    n=${#FAILED[@]}
    set +e; ( set -e; source "$apply"; [[ ${#FAILED[@]} = "$n" ]] ); rc=$?; set -e
    [[ $rc = 0 ]] || FAILED+=("${apply#$HERE/integrations/}")
  else
    source "$apply" || return 1
  fi
done

# 4f. agent-sidebar (optional mod): folder headings always, and agent-sidebar.<n> jump commands (cmd+1..9 in shepherdr-files).
#     Re-applied on every install; moving the pin in sources.tsv undoes it until then.
if [[ -f "$APP/mods/agent-sidebar/main.js" ]]; then
  backup mods/agent-sidebar
  patch agent-sidebar/patch-sidebar.py
  # cmd+w puts a session away without its row blinking out of the list.
  patch agent-sidebar/patch-putaway.py
  # The row's second-click Close ends the session (Devin: archived first) and closes its tab.
  patch agent-sidebar/patch-close.py
  # herdr-chat's hosts outlive their pane (the `mine` branch of the herdr-chat fork): a parked chat's row reopens its chat; a Devin chat is archived by id.
  [[ $HERDR_CHAT = 1 ]] && patch chat-keepalive/patch-sidebar.py
  # With herdr-chat installed (its new-chat mod), a new agent session in an open space is one of its chats.
  [[ -f "$APP/mods/new-chat/mod.json" && -f "$APP/mods/agent-sidebar/launcher.js" ]] &&
    patch agent-sidebar/patch-launcher.py
  # The launcher's Assistant (last in its list): shows the space's Assistant, or asks the tab bar to open one (tabs-tasks).
  [[ -f "$APP/mods/tabs-tasks/main.js" && -f "$APP/mods/agent-sidebar/launcher.js" ]] &&
    patch agent-sidebar/patch-assistant.py
  # "New space" in the launcher can be named: a name step before the goal one (HD-45). Last: it anchors on the others.
  [[ -f "$APP/mods/agent-sidebar/launcher.js" ]] && patch agent-sidebar/patch-newspace-name.py
  # The + of the tab bar (Shepherdr's new-menu-tasks) starts agents the same way.
  [[ -f "$APP/mods/new-chat/mod.json" && -f "$APP/mods/new-menu-tasks/main.js" ]] &&
    { backup mods/new-menu-tasks; patch new-menu/patch-agents.py; }
fi

# 4f2. herdr-chat's `chat` has no session-note.sh, but the SessionStart hook Shepherdr put in Claude's/Codex's config still points at
#      mods/chat/session-note.sh ("hook failed: No such file"). Give it Shepherdr's copy (kept in mods/chat.orig).
if [[ $HERDR_CHAT = 1 && -f "$APP/mods/chat.orig/session-note.sh" && -d "$APP/mods/chat" ]]; then
  install -m 755 "$APP/mods/chat.orig/session-note.sh" "$APP/mods/chat/session-note.sh"
fi
# The PermissionRequest hook points at mods/chat/ask-hook.sh too: a guarded stand-in that runs Shepherdr's script from mods/chat.orig
# (cards in the Tasks panel, task workers' asks), except for the agents of herdr-chat's own chats.
if [[ $HERDR_CHAT = 1 && -f "$APP/mods/chat.orig/ask-hook.sh" && -d "$APP/mods/chat" ]]; then
  install -m 755 "$HERE/integrations/chat-panel/ask-hook.sh" "$APP/mods/chat/ask-hook.sh"
fi
