# chat-panel: Tasks panel blocks drawn by Shepherdr's chat

Applied by `apply.sh` (sourced by `install.sh`, name order), only while herdr-chat is installed. Check with `./check.sh`.

With herdr-chat installed, `apply.sh` runs `integrations/chat-panel/patch-panel.py`: Shepherdr's layout mounts `chat` in the Tasks panel as blocks with props `panel: true` (the thread) and `panel: true, head: true` (its header), which herdr-chat ignored (it made them chat `c-unknown`, default provider Pi, "connecting" forever). Blocks with `panel` are now drawn by Shepherdr's original chat (`mods/chat.orig`, kept aside): copied on each install to `mods/chat/shepherdr/` (a mod may not import from outside its own folder); `main.js` imports it, and `init`/`render`/`close` call a plain instance of it, so no registry entry or log is created. Not a nested entity (`cx.new`): Herdr redraws the block's view when shared state changes, not a view inside it, so the panel kept showing the first task picked in the Tasks list. Chats opened as tabs stay herdr-chat's. Anchored edits to `main.js`; if an anchor moves after a pin bump the patch stops and changes nothing. Re-applied on every install.

## ask-hook.sh

herdr-chat's `chat` has no `ask-hook.sh`, but Claude's `PermissionRequest` hook (`~/.claude/settings.json`) and a task worker's `herdr-task _allow` still run `mods/chat/ask-hook.sh` ("No such file": no card for a permission, a question or a plan). `apply-all.sh` step 4f2 installs `ask-hook.sh` from here, which runs Shepherdr's script from `mods/chat.orig`. Cards for it are drawn by the Tasks panel (Shepherdr's chat, above); the tab bar's inbox raises "Needs you".

It does nothing for a Devin agent (`DEVIN_PROJECT_DIR`, set by Devin in the hooks it runs, Claude's included): Devin shows its own approval prompt in the terminal only after the hook ends, so the hook exits at once instead of waiting up to 30 minutes for a card (HD-30). The Assistant still gets the "blocked" news from Devin's status hook.

It does nothing for the agents of herdr-chat's own chats (`HERDR_CHAT_HOST`). Probed with Claude Code 2.1.336 started as herdr-chat starts it (`-p --permission-prompt-tool stdio`): the hook runs there, alongside the chat's card, which is not delayed; Shepherdr's script would only file a second request under the host's terminal and wait on it. Codex and Devin chats get the same environment from the host (not probed).

`integrations/devin/herdr-ask.sh` exits at once while herdr-chat is installed: no chat draws a Devin card then.

For a Codex agent outside herdr-chat's chats (a task worker through `_allow`, or a `~/.codex/hooks.json` entry) this is upstream behaviour back: Codex shows its own prompt only after the hook ends, so it can wait up to 30 minutes for the card. The tab bar's inbox releases it sooner only in a layout that runs `tabs-tasks`, with that terminal on screen and no chat showing it; otherwise answer the card, or press "Answer in terminal", in the Tasks panel.

Not verified in the window: a card appearing in the Tasks panel for a task worker, and "Needs you" for a terminal agent.
