# chat-cache: Prompt cache warm or cold in the chat footer

Applied by `apply.sh` (sourced by `install.sh`, name order), only while herdr-chat is installed. Check with `./check.sh`.

With herdr-chat installed, `apply.sh` runs `integrations/chat-cache/patch-cache.py`: the footer row, next to the context meter, shows whether the session's prompt cache is still warm (a clock and a countdown such as `4:32`) or cold (a muted `cold`), measured from the end of the last finished assistant turn; a chat with no assistant turn yet shows nothing. The lifetime is one constant, `CACHE_TTL_MS` in the patch's helper (5 min, for Claude Code and Devin; a 1-hour cache is `3600000`). The countdown redraws about once a second only while the chat's tab is the shown one. Anchored edits to `chrome.js` and `main.js`; if an anchor moves after a pin bump the patch stops and changes nothing. Re-applied on every install.
