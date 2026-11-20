# chat-links: File links in chat text open in the file viewer

Applied by `apply.sh` (sourced by `install.sh`, name order), only while herdr-chat is installed. Check with `./check.sh`.

With herdr-chat installed, `apply.sh` runs `integrations/chat-links/patch-links.py`: a link in an assistant message that points at a file (a markdown link or `file://` URL; absolute, `~/`, or relative to the chat's folder; `#fragment` and `:line` are dropped) opens in Herdr's file viewer, the `file-editor` mod (`tab.new` with props `folder` and `file`, rendered by type; an already open tab is selected instead), and a path that does not exist shows a short notice. Web links still go to the browser. Message text had no link handler, so such a path looked like a link and did nothing. Tool-call paths still open in an editor in a terminal pane. No line numbers. Needs a `file-editor` pin that opens files by props (ticket 10). Anchored edits to `rich.js` and `main.js`; if an anchor moves after a pin bump the patch stops and changes nothing. Re-applied on every install.

Devin's `<ref_file file="…"/>` and `<ref_snippet file="…" lines="…"/>` tags, which herdr-chat drew raw, become the same links (`[name](<path>)`; the angle brackets keep a path with spaces in one piece).

The pure logic (turning the tags into links, reading a link's URL as web / file / ignore) is in `links.js`, copied to `mods/chat/links.js` by the patch and tested by `links.test.js` (`node --test`, run by `./check.sh`).
