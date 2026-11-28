# chat-quote: select text in a chat message, Reply, send it quoted

Applied by `apply.sh` (sourced by `install.sh`, name order, after `chat-links`), only while herdr-chat is installed. Check with `./check.sh`.

Select text in an assistant message: a small "Reply" pill appears at the end of the selection. Pressing it adds a chip above the composer: accent bar, one-line snippet, x to remove, and its own comment field (focused, optional). Chips accumulate. The pill hides when the selection clears, when the timeline scrolls, or on a press anywhere else.

Sending builds one message (`formatQuotes` in `quote.js`): each quote numbered, as `> ` lines, then its comment after a blank line (no comment: the quote alone), then the main input text as a general comment at the end:

```
Quote 1:
> first quoted line
> second line

comment on quote 1

Quote 2:
> another quote

General comment:
the text typed in the main input
```

The chips clear on send (a failed send puts them back, comments kept). Quotes alone, without typed text, are sent.

How: `TextView.on_selection_change` (Herdr, gpui-kit.d.ts) reports `{text, range, position}` when a selection settles and `null` when it is cleared. `patch-quote.py` attaches it in `rich.js` `prose` (assistant markdown only: user messages, thinking and tool output call `prose` without the chat context, so no pill there). The quote is `markdown.slice(range.start, range.end)` (the source, markup included); without `range` it is the rendered `text`. The pill is placed at `position`, turned local to the timeline wrapper with the `bounds` its mouse events report, and hides as above. No clipboard involved (the first attempt, `d8b7aee`, read the clipboard on mouse-up and was buggy).

The patch builds on the `prose()` that `chat-links` rewrote; if that anchor moves, both patches need updating. Logic with no Herdr API (`pickQuote`, `addQuote`, `formatQuotes`, `oneLine`) is in `quote.js`, copied to `mods/chat/quote.js` and tested by `quote.test.js` (`node --test`, run by `./check.sh`).

Not verified in the window (see ticket 12): that the pill lands at the selection end (the wrapper offset comes from mouse-event bounds), and that pressing it does not clear the selection first. Also not verified: the comment field's focus after Reply (and Enter in it returning to the composer), and that a press on the pill is not seen as "elsewhere" by `on_mouse_down_out`.
