#!/usr/bin/env python3
"""A question a worker asks shows on its Needs-you card in the Tasks panel (HD-43, ticket 36).
Usage: patch-needscard.py <app home>

Shepherdr's Tasks panel lists what needs the person (mods/tasks "Needs you", from inbox.js): each
item a one-line row whose second line is the reason, cut to 40 characters. This adds a card for the
items that are a real question: a Claude ask-hook request of kind "questions" (AskUserQuestion), or a
task worker/agent whose why holds a question (its own status line or last words, with a "?"). The
card keeps the row's first line (id, task or agent, where) and gives the question its own wrapped
lines below, so it reads without opening the worker. Everything else — permissions, plans, stopped
agents, checks, automations, provider cutoffs — stays the one-line row, and a worker waiting on its
reviewer or a shell was never an item at all. No approve button yet (the ticket's first version).

The patch copies needscard.js's source (card.js beside this script) into mods/tasks/ and makes three
exact-anchor edits to main.js: the import, a card check at the top of needRow, and the needCard()
method. Idempotent (MARK); if an anchor is gone (Shepherdr changed the mod) it stops and changes
nothing, so a pin bump never half-patches it: fix the anchors then. Re-applied by install.sh.
"""
import os, sys, shutil

app = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
main_path = os.path.join(app, "mods", "tasks", "main.js")
dest = os.path.join(app, "mods", "tasks", "needscard.js")
MARK = "// needs-card"

src = open(main_path, encoding="utf-8").read()

# The card's text rule, as a mod file of its own (card.js here is its source; card.test.js tests it).
def copy_rule():
    shutil.copyfile(os.path.join(here, "card.js"), dest)

if MARK in src:
    copy_rule()
    print("needs-card: already patched")
    sys.exit(0)

A1 = 'import { words } from "./core/asks.js";\n'
B1 = A1 + 'import { cardText } from "./needscard.js"; ' + MARK + '\n'

A2 = '    const who = (address) => this.taskTitle(address) ?? agentName(address);\n    switch (x.kind) {\n'
B2 = ('    const who = (address) => this.taskTitle(address) ?? agentName(address);\n'
      '    const card = this.needCard(x, t, at);\n'
      '    if (card) return card;\n'
      '    switch (x.kind) {\n')

A3 = '  // A task\'s Needs-you item (check, waiting, stopped): the task itself opens, as its row in any\n'
B3 = '''  // A Needs-you item that is a question (needscard.js cardText): a taller row with the question
  // itself as its main line, wrapped; every other item stays the one-line row (needRow). The first
  // line is the row's (id, task or agent, where), the second the question, up to 3 lines.
  needCard(x, t, at) {
    const ask = x.kind === "ask" ? this.asks.get(x.id) : null;
    const text = cardText(x, ask, reasonOf(x));
    if (!text) return null;
    const who = (address) => this.taskTitle(address) ?? agentName(address);
    const go = x.kind === "waiting" ? () => this.openNeed(x) : () => this.toWorker(x.terminal);
    const ref = x.ref ?? (x.terminal ? this.taskRef(x.terminal) : null);
    const title = x.title ?? (x.terminal ? who(x.terminal) : ref);
    return h_flex().id(`need-${x.key}`).relative().flex_none().px(8).py(8).gap(12).items_start().rounded(RADIUS.card)
      .cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { go(); cx.notify(); })
      .child(h_flex().w(14).h(20).flex_none().items_center().justify_center().child(needDot()))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(h_flex().h(20).min_w(0).gap(6).items_center()
          .when(Boolean(ref), (el) => el.child(div().flex_none().font_family(ID_FONT).text_size(ID_SIZE).text_color(t.dim).child(ref)))
          .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(title))
          .when(Boolean(at), (el) => el.child(div().flex_none().max_w(140).truncate().text_size(TEXT.label).text_color(t.dim).child(at))))
        .child(div().text_size(TEXT.body).text_color(t.muted).line_height("18px").max_h(54).overflow_hidden().child(text)));
  }

''' + A3

for a in (A1, A2, A3):
    if src.count(a) != 1:
        sys.exit("patch-needscard: anchor not found once in %s (Shepherdr changed the Tasks mod): nothing changed" % main_path)
copy_rule()  # only once every anchor is found, so a moved anchor changes nothing
src = src.replace(A1, B1).replace(A2, B2).replace(A3, B3)
open(main_path, "w", encoding="utf-8").write(src)
print("needs-card: a question a worker asks shows on its Needs-you card")
