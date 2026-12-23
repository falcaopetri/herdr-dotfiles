#!/usr/bin/env python3
"""Drag a tab from the tab bar onto the panes to split it with the shown tab (HD-52), in Shepherdr's `tabs-tasks`.
Copies merge.js (pure) and move.js (writes the layout document) next to it, and adds to main.js the drag: while a
pressed tab is below the bar, the bar says where releasing puts it; releasing there moves it. Dragging along the
bar still reorders. Re-applied by install.sh; idempotent; exact anchors, and it changes nothing if one is gone.
Usage: patch-tabs.py <app home>"""
import sys, pathlib

mod = pathlib.Path(sys.argv[1]) / "mods/tabs-tasks"
here = pathlib.Path(__file__).resolve().parent
main = mod / "main.js"
s = main.read_text()
MARK = "// drag-split-patch"

def swap(old, new):
    global s
    if s.count(old) != 1:
        sys.exit("drag-split patch-tabs.py: anchor %r not found once in %s; nothing changed (update the patch)" % (old, main))
    s = s.replace(old, new)

files = {n: (here / n).read_text() for n in ("merge.js", "move.js")}
if MARK in s:
    if all((mod / n).exists() and (mod / n).read_text() == t for n, t in files.items()):
        print("tabs-tasks: already patched (drag a tab to split)")
        sys.exit(0)
else:
    swap('import { dirsReady } from "./dirs.js";\n',
         'import { dirsReady } from "./dirs.js";\n'
         'import { dropSide } from "./merge.js";  ' + MARK + '\n'
         'import { moveTab } from "./move.js";  ' + MARK + '\n')
    swap("  // One copy of Herdr's live lists for the whole render",
         """  // drag-split-patch: a pressed tab dragged below the bar, over the panes: {from, into, side, text}. `into` is
  // the shown tab; side null: releasing does nothing, `text` says why.
  dragTab(e, cx, tab, space, panelWidth) {
    const bar = { x: e.position.x - e.local_position.x, y: e.position.y - e.local_position.y, width: e.bounds.width, height: e.bounds.height };
    const top = bar.y + bar.height + 40;  // clear of the bar, so a slip while reordering splits nothing
    const area = { x: bar.x, y: top, width: bar.width - panelWidth, height: globalThis.window.viewport_size().height - top };
    const side = tab ? dropSide(e.position.x, e.position.y, area) : null;
    const into = space?.tabs.find(t => t.active);
    const why = !side ? null : space.machine ? "Tabs of another machine can't be split here"
      : tab.id === into?.id ? "Show another tab, then drag this one onto it"
      : isCoordinatorTab(tab.id) ? "The Assistant's tab stays on its own: drag onto it instead" : null;
    const drop = side ? { from: tab.id, into: into?.id, side: why ? null : side,
      text: why ?? `Release to split ${{ left: "left", right: "right", up: "above", down: "below" }[side]}` } : null;
    if (drop?.text !== this.drop?.text) { this.drop = drop; cx.notify(); }
    else this.drop = drop;
  }

""" + "  // One copy of Herdr's live lists for the whole render")
    swap("""      .on_mouse_up("left", () => { this.pressed = null; })
""", """      .on_mouse_up("left", () => { this.pressed = null; })
      // drag-split-patch: the window's handlers follow the drag over the panes.
      .on_window_mouse_move((e, cx) => {
        if (this.pressed === null || this.pressed === undefined) return;
        if (e.pressed_button !== "left") { this.pressed = null; if (this.drop) { this.drop = null; cx.notify(); } return; }
        this.dragTab(e, cx, shown[this.pressed], space, panel && !panel.hidden ? (panel.size?.px ?? 0) * settings().zoom : 0);  // layout px are zoomed on screen
      })
      .on_window_mouse_up("left", (_e, cx) => {
        const drop = this.drop;
        if (!drop) return;
        this.drop = null; this.pressed = null; cx.notify();
        if (drop.side) moveTab(drop.from, drop.into, drop.side);
      })
""")
    swap("""      .child(button("tab-new", "+",""", """      .when(Boolean(this.drop), el => el.child(div().flex_none().px(8).rounded(RADIUS.control).bg(t.selected).text_size(TEXT.label).text_color(t.foreground).child(this.drop.text)))  // drag-split-patch
      .child(button("tab-new", "+",""")
    main.write_text(s)
for n, t in files.items():
    (mod / n).write_text(t)
print("tabs-tasks: drag a tab onto the panes to split it with the shown one")
