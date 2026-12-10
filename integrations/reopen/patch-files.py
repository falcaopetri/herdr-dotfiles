#!/usr/bin/env python3
"""cmd+shift+t brings back a closed file tab. reopen-tab rebuilds tabs from herdr-core's finished terminals only, and a tab
whose one pane is a file viewer has none, so closing it left nothing and cmd+shift+t brought back an older terminal instead.
 - file-editor: notes the tab it sits in (when painted; kept in localStorage across reloads) and, when its view closes,
   leaves a record in shared state (closed-tabs.js, copied in). Tabs it closes by itself (a replaced preview, a deleted file) are left out. (mods/markdown-pele does the same in its source.)
 - reopen-tab: reads the records beside the terminals, so the newest close wins whichever kind it is; a tab, a split pane or a
   whole space comes back with the viewer on the same file.
Limits: reopen-tab's agent interface (agent.mjs) reads terminals only, so it neither lists these tabs nor counts them as next;
a file tab not shown since the mod was first patched has no note of its tab and is not kept. Two tabs on one file share that
note (same mod and props): after a reload, closing the one not shown again may keep nothing.
Re-applied by install.sh after patch-chat.py (both shapes of reopen-tab work); idempotent; exact anchors, and a mod whose
anchor is gone makes it change nothing at all (fix it after a pin bump).
Usage: patch-files.py <app home>"""
import sys, pathlib

mods = pathlib.Path(sys.argv[1]) / "mods"
HELPER = (pathlib.Path(__file__).resolve().parent / "closed-tabs.js").read_text()
MARK = "herdr-dotfiles reopen-files"

REOPEN = [
    ('import * as fs from "fs/promises";\n',
     'import * as fs from "fs/promises";\n'
     '// herdr-dotfiles reopen-files: closed file tabs are offered beside the closed terminals.\n'
     'import { shared } from "herdr";\n'
     'import { KEY, asRecords } from "./closed-tabs.js";\n'),
    ("    const records = await closedRecords();\n",
     "    const records = [...await closedRecords(), ...asRecords(shared(KEY))];\n"),
    # splitRest: a file viewer that shared the tab comes back as a split.
    ('    run("pane.split", { pane: last, direction: "right", ...(argv ? { argv } : {}) });\n',
     '    run("pane.split", { pane: last, direction: "right", ...(t.view ?? (argv ? { argv } : {})) });\n'),
    # reopenTab (the same call with or without patch-chat.py's `else` in front).
    ('run("tab.new", { space, ...(name ? { name } : {}), ...(folder ? { folder } : {}), ...(argv ? { argv } : {}) });\n',
     'run("tab.new", { space, ...(name ? { name } : {}), ...(first.view ?? { ...(folder ? { folder } : {}), ...(argv ? { argv } : {}) }) });\n'),
    # reopenSpace: the new space's shell tab is swapped for the viewer's.
    ("  const firstTab = (await until(cx, () => tabsOf(space)[0], \"space's tab\")).id;\n",
     "  const firstTab = (await until(cx, () => tabsOf(space)[0], \"space's tab\")).id;\n"
     "  if (first.view) {\n"
     "    run(\"tab.new\", { space, ...(tab ? { name: tab } : {}), ...first.view });\n"
     "    const viewTab = (await until(cx, () => tabsOf(space).find((t) => t.id !== firstTab), \"file tab\")).id;\n"
     "    run(\"tab.close\", { id: firstTab });\n"
     "    const viewPane = await until(cx, () => panesIn(viewTab)[0], \"tab's pane\");\n"
     # The shell tab space.new made is noted as taken: closed this fast it has had no `where` label (so is not listed), but
     # should it live long enough to get one, the next press would "reopen" it.
     "    await remember({ tabs: [firstTab], spaces: { [plan.oldSpace]: space } });\n"
     "    await splitRest(cx, viewTab, viewPane, rest);\n"
     "    return { space, tab: viewTab, pane: viewPane };\n"
     "  }\n"),
]

VIEWER = [
    ("  window,\n  run,\n  shared,\n", "  window,\n  run as appRun,\n  shared,\n"),
    ('} from "herdr";\nimport {\n  splitPathInfo,\n',
     '} from "herdr";\n'
     '// herdr-dotfiles reopen-files: a closed file tab is kept for cmd+shift+t. The tabs this mod closes by itself are not.\n'
     'import { KEY, DROPPED, TabNote, dropTab } from "./closed-tabs.js";\n'
     'function run(name, args) {\n'
     '  if (name === "tab.close" && args?.id) setShared(DROPPED, dropTab(shared(DROPPED), args.id));\n'
     '  return appRun(name, args);\n'
     '}\n'
     'import {\n  splitPathInfo,\n'),
    ("    const { root, file } = normalizeTabTarget(p);\n",
     # An editor retained inside file-editor's tab group is no Herdr tab: no note for it.
     "    this.reopenNote = this.groupTab ? null : new TabNote(\"file-editor\", localStorage, spaces() || [], panes() || [], Date.now());\n"
     "    const { root, file } = normalizeTabTarget(p);\n"),
    ("  async close(_cx) {\n    if (this.group) {\n      this.group.release();\n      return;\n    }\n    this.closed = true;\n",
     "  async close(_cx) {\n    if (this.group) {\n      this.group.release();\n      return;\n    }\n"
     "    const kept = this.reopenNote?.close(shared(KEY), shared(DROPPED), { folder: this.root, file: this.file, ...(this.on ? { on: this.on } : {}) }, spaces() || [], Date.now());\n"
     "    if (kept) setShared(KEY, kept);\n"
     "    this.closed = true;\n"),
    # Painted, so on screen: the only moment the tab on screen is known to be this view's. A wrapper, so no anchor inside.
    ("    if (this.tabMode) {\n      return this.renderFileTab(cx);\n",
     "    if (this.tabMode) {\n"
     "      return v_flex().id(\"reopen-paint\").size_full().min_h(0).min_w(0)\n"
     "        .on_size_change(() => this.reopenNote?.painted(spaces() || [], panes() || []))\n"
     "        .child(this.renderFileTab(cx));\n"),
]

plan = []  # (mod, new main.js or None when already patched)
for mod, edits in (("reopen-tab", REOPEN), ("file-editor", VIEWER)):
    f = mods / mod / "main.js"
    if not f.exists():
        if mod == "reopen-tab":
            print("reopen-files: reopen-tab is not installed"); sys.exit(0)
        continue
    s = f.read_text()
    if MARK in s:
        plan.append((mod, None)); continue
    # The powertools file editor (sources.tsv, HD-19) replaces werlang's: its source has no anchor here, and it keeps no
    # closed-tab record of its own, so a closed file tab is not kept for cmd+shift+t. Skipped on purpose, not an error.
    if mod == "file-editor" and "file-editor.open" in s:
        print("file-editor: powertools' editor, closed file tabs are not kept (patch skipped)"); continue
    for old, new in edits:
        if s.count(old) != 1:
            sys.exit("patch-files.py: anchor not found in %s: %r; nothing changed (update the patch)" % (f, old[:70]))
        s = s.replace(old, new)
    plan.append((mod, s))

for mod, s in plan:
    helper = mods / mod / "closed-tabs.js"
    if s is None and helper.exists() and helper.read_text() == HELPER:
        print("%s: already patched (closed file tabs)" % mod); continue
    helper.write_text(HELPER)
    if s is not None:
        (mods / mod / "main.js").write_text(s)
    print("%s: closed file tabs %s" % (mod, "come back with cmd+shift+t" if mod == "reopen-tab" else "are kept for cmd+shift+t"))
