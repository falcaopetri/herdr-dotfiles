#!/usr/bin/env python3
"""herdr-chat: cmd+shift+c (command chat.copyraw) copies the Markdown source of the selection in an assistant message as plain
text, so pasting in Teams or an editor keeps the markup. Builds on chat-quote: quoteSel (main.js) already receives every settled
selection; this keeps the latest one (this.rawSel = pickQuote(src, sel), the source slice of range, else the rendered text) and
clears it when the selection clears. With no selection nothing is written. Plain cmd+c is untouched (rich copy: ticket 18).
Needs patch-quote.py applied first. Anchored; idempotent; changes nothing if an anchor is gone.
Usage: patch-copy-raw.py <app home>"""
import pathlib, sys

main = pathlib.Path(sys.argv[1]) / "mods/chat/main.js"
m = main.read_text()
if "chat.copyraw" in m:
    print("chat copy raw: already patched"); sys.exit(0)
E = [
 ('    if (!sel) { if (this.replyPill?.id === id) { this.replyPill = null; cx.notify(); } return; }',
  '    this.rawSel = sel ? pickQuote(src, sel) : null; // chat.copyraw (chat-quote/patch-copy-raw.py)\n'
  '    if (!sel) { if (this.replyPill?.id === id) { this.replyPill = null; cx.notify(); } return; }'),
 ('    if (c === "focus") this.focusInput();',
  '    if (c === "copyraw") { if (this.rawSel) { cx.write_to_clipboard(this.rawSel); this.flash(`Copied ${this.rawSel.length} characters of Markdown`, cx); } }\n'
  '    else if (c === "focus") this.focusInput();'),
]
for old, _ in E:
    if m.count(old) != 1:
        sys.exit("patch-copy-raw.py: anchor not found exactly once (%r); nothing changed (update the patch; chat-quote first)" % old[:50])
for old, new in E: m = m.replace(old, new)
main.write_text(m)
print("chat copy raw: cmd+shift+c copies the selection's Markdown source")
