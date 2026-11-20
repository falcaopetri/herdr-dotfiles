# chat-panel: Tasks panel blocks drawn by Shepherdr's chat

Applied by `apply.sh` (sourced by `install.sh`, name order), only while herdr-chat is installed. Check with `./check.sh`.

With herdr-chat installed, `apply.sh` runs `integrations/chat-panel/patch-panel.py`: Shepherdr's layout mounts `chat` in the Tasks panel as blocks with props `panel: true` (the thread) and `panel: true, head: true` (its header), which herdr-chat ignored (it made them chat `c-unknown`, default provider Pi, "connecting" forever). Blocks with `panel` are now drawn by Shepherdr's original chat (`mods/chat.orig`, kept aside): copied on each install to `mods/chat/shepherdr/` (a mod may not import from outside its own folder); `main.js` imports it, and `init`/`render`/`close` hand over to it, so no registry entry or log is created. Chats opened as tabs stay herdr-chat's. Anchored edits to `main.js`; if an anchor moves after a pin bump the patch stops and changes nothing. Re-applied on every install.
