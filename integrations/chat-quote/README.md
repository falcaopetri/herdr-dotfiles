# chat-quote: Select text, Reply, quote chips

Applied by `apply.sh` (sourced by `install.sh`, name order), only while herdr-chat is installed. Check with `./check.sh`.

With herdr-chat installed, `apply.sh` runs `integrations/chat-quote/patch-quote.py`: select text in the timeline and a floating Reply button appears at the pointer; pressing it adds the text as a quote chip above the composer (accent bar, one-line snippet, ✕). Chips accumulate; sending builds one message: each quote as `> ` lines, a blank line between quotes, then the typed text, and the chips clear. The text element cannot report its selection, so the mod reads the clipboard: with Herdr's `copy_on_select` the selection is there on mouse-up; if not, press cmd+c first (Reply says so). The quote is the rendered plain text. Anchored edits to `main.js`; if an anchor moves after a pin bump the patch stops and changes nothing. Re-applied on every install.
