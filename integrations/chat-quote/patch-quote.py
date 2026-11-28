#!/usr/bin/env python3
"""herdr-chat: select text in an assistant message, press the floating Reply pill, and it becomes a quote chip above the
composer (accent bar, one-line snippet, x to remove, and its own comment field). Chips accumulate; send builds one message
(quote.js formatQuotes): each quote numbered, as `> ` lines, then its comment (none: the quote alone), then the typed text as
a general comment; the chips clear (a failed send puts them back, comments kept). The pill also hides on a press elsewhere.
Uses TextView.on_selection_change (gpui-kit.d.ts; fires when a selection settles, null when cleared): rich.js `prose` (the
one TextView of assistant markdown, already threaded with the chat context `c` by chat-links) gets the handler; the quote is
the Markdown source slice of selection.range (fallback: selection.text); the pill sits at selection.position (window pixels,
made local to the timeline wrapper with the bounds its mouse events report). User messages, thinking and tool output call
prose without `c`, so they get no pill. Pure helpers in quote.js (copied to mods/chat/quote.js), tested by quote.test.js.
Needs the chat-links patch applied first (anchors its prose()). Anchored edits, all-or-nothing: if an anchor is missing or
duplicated, nothing is changed and the patch must be updated. Idempotent; re-applied by install.sh (only with herdr-chat).
Usage: patch-quote.py <app home>"""
import pathlib, sys

app = pathlib.Path(sys.argv[1])
rich, main = app / "mods/chat/rich.js", app / "mods/chat/main.js"
for f in (rich, main):
    if not f.is_file():
        sys.exit("patch-quote.py: %s not found; nothing changed" % f)
r, m = rich.read_text(), main.read_text()
if "quoteSel" in r and "quoteChips" in m and (app / "mods/chat/quote.js").is_file():
    print("chat quote: already patched")
    sys.exit(0)

R = [
 ('  const el = TextView.markdown(id, refLinks(text)).selectable(true);\n'
  '  return c?.openLink ? el.on_link_click((url, cx) => c.openLink(url, cx)) : el;\n',
  '  const src = refLinks(text);\n'
  '  const el = TextView.markdown(id, src).selectable(true);\n'
  '  const linked = c?.openLink ? el.on_link_click((url, cx) => c.openLink(url, cx)) : el;\n'
  '  // chat-quote patch: a settled selection offers Reply (c.quoteSel, main.js); null when it is cleared.\n'
  '  return c?.quoteSel ? linked.on_selection_change((sel, cx) => c.quoteSel(id, sel, src, cx)) : linked;\n'),
]
M = [
 ('import { openFile } from "./files.js";\n',
  'import { openFile } from "./files.js";\nimport { addQuote, formatQuotes, oneLine, pickQuote } from "./quote.js"; // chat-quote patch\n'),
 ('import { v_flex, h_flex, Popup } from "gpui-base";\n',
  'import { v_flex, h_flex, Popup, InputState, Input } from "gpui-base";\n'),
 ('      openFile: (p, line, cx) => this.openFile(p, line, cx), editResend:',
  '      quoteSel: (id, sel, src, cx) => this.quoteSel(id, sel, src, cx),\n      openFile: (p, line, cx) => this.openFile(p, line, cx), editResend:'),
 # the timeline wrapper: its bounds (to make the selection position local), hide on scroll, the Reply pill
 ('      .child(div().relative().flex_1().min_h(0).flex().flex_col()\n        .child(timeline)\n',
  '      .child(div().relative().flex_1().min_h(0).flex().flex_col()\n'
  '        .on_mouse_move((e, cx) => { this.timelineBounds = e.bounds ?? this.timelineBounds; })\n'
  '        .on_mouse_down("left", (e, cx) => { this.timelineBounds = e.bounds ?? this.timelineBounds; })\n'
  '        .on_scroll_wheel((_e, cx) => { if (this.replyPill) { this.replyPill = null; cx.notify(); } })\n'
  '        .child(timeline)\n'
  '        .children(this.quoteButton(t))\n'),
 ('.children([widgetTray(this, above, t), queueChips(this, s, t), planStrip(this, s, t)].filter(Boolean))',
  '.children([widgetTray(this, above, t), queueChips(this, s, t), planStrip(this, s, t), this.quoteChips(t)].filter(Boolean))'),
 # send: the quotes leave with the message (and come back with a failed draft)
 ('    this.composer.clear();\n    this.timeline.toBottom();\n',
  '    const quotes = this.quotes ?? []; // chat-quote patch\n    this.quotes = []; this.replyPill = null; this.lastSelection = null;\n'
  '    this.composer.clear();\n    this.timeline.toBottom();\n'),
 ('        await this.req("send", { text, ...(images.length', '        await this.req("send", { text: formatQuotes(this.quoteItems(quotes), text), ...(images.length'),
 ('        this.toComposer(draft.text, draft.images);\n        this.editingQueued ??= editing;\n',
  '        this.toComposer(draft.text, draft.images);\n        this.quotes = [...quotes, ...(this.quotes ?? [])];\n        this.editingQueued ??= editing;\n'),
 # quotes alone are sent (their comments are in the fields); the chip fields are freed once the send went through
 ('    if (!text.trim() && !images.length) return;\n    const m = /^',
  '    if (!text.trim() && !images.length && !this.quotes?.length) return; // chat-quote patch: quotes alone are sent\n    const m = /^'),
 ('{ timeout: sendTimeout });\n      } catch (e) {\n',
  '{ timeout: sendTimeout });\n        for (const q of quotes) q.field.release(); // chat-quote patch\n      } catch (e) {\n'),
 ('  abort(cx) {\n', '''  // Quote replies (chat-quote patch): see integrations/chat-quote/patch-quote.py.
  // replyPill: the Reply pill on screen {id, text, x, y} (x, y local to the timeline wrapper); lastSelection: the
  // latest settled selection, kept when the selection clears so a press on the pill still finds it;
  // timelineBounds: the wrapper's bounds, from its mouse events; quotes: the chips [{text, field}], field = that
  // chip's comment InputState.
  quoteSel(id, sel, src, cx) {
    if (!sel) { if (this.replyPill?.id === id) { this.replyPill = null; cx.notify(); } return; } // cleared (lastSelection stays: a press may race it)
    const text = pickQuote(src, sel);
    if (!text) return;
    const b = this.timelineBounds, p = sel.position;
    this.replyPill = { id, text, x: p ? p.x - (b?.x ?? 0) : 24, y: p ? p.y - (b?.y ?? 0) : 24 };
    this.lastSelection = this.replyPill;
    cx.notify();
  }

  quoteAdd(cx) {
    const q = this.lastSelection;
    this.replyPill = null; this.lastSelection = null;
    if (q && !(this.quotes ?? []).some((x) => x.text === q.text)) {
      const field = InputState.new({ placeholder: "Comment (optional)" });
      field.on("submit", (_e, cx) => { this.composer.focus(); cx.notify(); });
      this.quotes = addQuote(this.quotes ?? [], { text: q.text, field });
      field.focus(); // the comment is the next thing to type
    } else this.composer.focus();
    cx.notify();
  }

  // The chips as the format builder takes them: each quote with what was typed in its field.
  quoteItems(quotes) { return quotes.map((q) => ({ text: q.text, comment: q.field.value() })); }

  quoteButton(t) {
    const b = this.replyPill;
    if (!b) return [];
    return [h_flex().id("quote-reply").absolute().left(Math.max(4, Math.round(b.x) - 20)).top(Math.max(4, Math.round(b.y) - 34)).h(26).px(10).items_center()
      .rounded(13).bg(t.popover).border_1().border_color(t.input).text_size(12).text_color(t.foreground).cursor_pointer().shadow_md()
      .hover((x) => x.bg(t.hover))
      // On press, not click: the press that clears the selection must not remove the pill before it lands.
      .on_mouse_down("left", (_e, cx) => { cx.stop_propagation(); this.quoteAdd(cx); })
      // A press anywhere else (text, composer, sidebar) dismisses it, like clearing the selection does.
      .on_mouse_down_out((_e, cx) => { this.replyPill = null; this.lastSelection = null; cx.notify(); })
      .child("Reply")];
  }

  quoteChips(t) {
    const q = this.quotes ?? [];
    if (!q.length) return null;
    return v_flex().w_full().gap(4).px(6).children(q.map((s, i) => v_flex().id(`quote-${i}`).gap(3).px(8).py(4).rounded(6).bg(t.hover)
      .text_size(12).text_color(t.foreground)
      .child(h_flex().gap(6).items_center()
        .child(div().w(2).h(14).flex_none().bg(t.accent))
        .child(div().flex_1().min_w(0).truncate().child(oneLine(s.text)))
        .child(div().id(`quote-x-${i}`).px(4).cursor_pointer().text_color(t.dim)
          .on_click((_e, cx) => { const [gone] = this.quotes.splice(i, 1); gone.field.release(); cx.notify(); }).child("\\u2715")))
      .child(Input.new(s.field).h(24).px(6).rounded(5).border_1().border_color(t.input).bg(t.background).text_size(12))));
  }

  abort(cx) {
'''),
]
for s, pairs, n in ((r, R, "rich.js"), (m, M, "main.js")):
    for old, _ in pairs:
        if s.count(old) != 1:
            sys.exit("patch-quote.py: anchor not found exactly once in %s (%r); nothing changed (update the patch; chat-links must be applied first)" % (n, old[:50]))
for old, new in R: r = r.replace(old, new)
for old, new in M: m = m.replace(old, new)
rich.write_text(r)
main.write_text(m)
(app / "mods/chat/quote.js").write_text((pathlib.Path(__file__).parent / "quote.js").read_text())
print("chat quote: select text in a message, Reply adds a quote chip above the composer")
