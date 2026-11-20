#!/usr/bin/env python3
"""herdr-chat: select text in the timeline, press the floating Reply button, and it becomes a quote chip above the composer
(accent bar, one-line snippet, x to remove). Chips accumulate; send builds one message: each quote as `> ` lines, a blank
line between quotes, then the typed text; the chips clear.
The text element (TextView.selectable) has no selection getter or event, so the mod reads the selection from the clipboard:
mouse-down snapshots the clipboard, a drag ending in mouse-up (moved > 4 px) shows Reply at the pointer and reads the
clipboard again. If it changed (Herdr's copy_on_select put the selection there) that is the quote; if not, pressing Reply
says "Copy the selection first (cmd+c)" and reads the clipboard again at the press (fallback: cmd+c, then Reply).
The quote is the text as rendered (plain). User messages are not excluded (the whole timeline reacts).
Anchored edits to main.js, all-or-nothing: if an anchor is missing or duplicated, nothing is changed and the patch must be
updated. Idempotent; re-applied by install.sh (only while herdr-chat is installed).
Usage: patch-quote.py <app home>"""
import pathlib, sys

app = pathlib.Path(sys.argv[1])
main = app / "mods/chat/main.js"
if not main.is_file():
    sys.exit("patch-quote.py: %s not found; nothing changed" % main)
m = main.read_text()
if "quoteChips" in m:
    print("chat quote: already patched")
    sys.exit(0)

M = [
 # the timeline wrapper: mouse down/up hooks and the Reply button
 ('      .child(div().relative().flex_1().min_h(0).flex().flex_col()\n        .child(timeline)\n',
  '      .child(div().relative().flex_1().min_h(0).flex().flex_col()\n'
  '        .on_mouse_down("left", (e, cx) => this.quoteDown(e, cx))\n'
  '        .on_mouse_up("left", (e, cx) => this.quoteUp(e, cx))\n'
  '        .child(timeline)\n'
  '        .children(this.quoteButton(t))\n'),
 # the chips, above the composer
 ('.children([widgetTray(this, above, t), queueChips(this, s, t), planStrip(this, s, t)].filter(Boolean))',
  '.children([widgetTray(this, above, t), queueChips(this, s, t), planStrip(this, s, t), this.quoteChips(t)].filter(Boolean))'),
 # send: quotes first, then the typed text
 ('    const text = message.replace(/\\s+$/, "");\n',
  '    const quoted = (this.quotes ?? []).map((q) => q.split("\\n").map((l) => "> " + l).join("\\n")).join("\\n\\n"); // chat-quote patch\n'
  '    const text = (quoted ? quoted + (message.trim() ? "\\n\\n" : "") : "") + message.replace(/\\s+$/, "");\n'
  '    this.quotes = [];\n'),
 ('  abort(cx) {\n', '''  // Quote replies (chat-quote patch): see integrations/chat-quote/patch-quote.py.
  quoteDown(e, cx) {
    this.qDown = { x: e.position.x, y: e.position.y, clip: cx.read_from_clipboard() ?? "" };
    if (this.qBtn) { this.qBtn = null; cx.notify(); }
  }

  quoteUp(e, cx) {
    const d = this.qDown;
    if (!d || Math.hypot(e.position.x - d.x, e.position.y - d.y) < 4) return;
    const at = e.local_position ?? { x: 20, y: 20 };
    cx.spawn(async (cx) => {
      await cx.sleep(80); // copy_on_select writes on release
      const clip = cx.read_from_clipboard() ?? "";
      this.qBtn = { x: Math.round(at.x), y: Math.round(at.y), text: clip !== d.clip ? clip : null };
      cx.notify();
    });
  }

  quoteAdd(cx) {
    const b = this.qBtn;
    const cur = cx.read_from_clipboard() ?? "";
    const text = ((cur !== this.qDown?.clip ? cur : b?.text) ?? "").trim();
    this.qBtn = null;
    if (!text) { this.flash("Copy the selection first (cmd+c), then press Reply", cx); cx.notify(); return; }
    this.quotes ??= [];
    if (!this.quotes.includes(text)) this.quotes.push(text);
    this.composer.focus();
    cx.notify();
  }

  quoteButton(t) {
    const b = this.qBtn;
    if (!b) return [];
    return [h_flex().id("quote-reply").absolute().left(Math.max(4, b.x - 20)).top(Math.max(4, b.y - 34)).h(26).px(10).items_center()
      .rounded(13).bg(t.popover).border_1().border_color(t.input).text_size(12).text_color(t.foreground).cursor_pointer().shadow_md()
      .hover((x) => x.bg(t.hover))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => this.quoteAdd(cx))
      .child("Reply")];
  }

  quoteChips(t) {
    const q = this.quotes ?? [];
    if (!q.length) return null;
    return v_flex().w_full().gap(4).px(6).children(q.map((s, i) => h_flex().id(`quote-${i}`).gap(6).items_center().px(8).py(3).rounded(6).bg(t.hover)
      .text_size(12).text_color(t.foreground)
      .child(div().w(2).h(14).flex_none().bg(t.accent))
      .child(div().flex_1().min_w(0).truncate().child(s.replace(/\\s+/g, " ")))
      .child(div().id(`quote-x-${i}`).px(4).cursor_pointer().text_color(t.dim)
        .on_click((_e, cx) => { this.quotes.splice(i, 1); cx.notify(); }).child("\\u2715"))));
  }

  abort(cx) {
'''),
]
for old, _ in M:
    if m.count(old) != 1:
        sys.exit("patch-quote.py: anchor not found exactly once in main.js (%r); nothing changed (update the patch)" % old[:50])
for old, new in M: m = m.replace(old, new)
main.write_text(m)
print("chat quote: select text, Reply adds a quote chip above the composer")
