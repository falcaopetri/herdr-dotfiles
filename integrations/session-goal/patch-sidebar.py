#!/usr/bin/env python3
"""The sidebar row shows the session goal as its title (same resolveTitle as the tab bar), the agent's own title as a subtitle.
Anchored patch to agent-sidebar's model.js and main.js (no change to anything the other agent-sidebar patches anchor on):
1. goal.js copied into the mod; model.js build() takes `goals` (terminal address -> goal) and titles the row through resolveTitle
   (a session without a goal keeps its title exactly as before); the row carries `subtitle` and `sessionGoal`. A herdr-chat chat
   opened on a goal carries it on its host terminal (label herdr-chat.goal): that is its goal until one is set or cleared here.
2. main.js passes the goals, claims launcher goals (PENDING_KEY) for the new terminal every 2 s, shows the subtitle (tooltip and the
   expanded row's second line), a small "sem goal" marker on agent rows without one, and edits the goal in the rename field:
   click the marker, or `herdr-app do agent-sidebar.goal` (cmd+shift+g) for the focused session. An empty goal clears it.
Idempotent; exact anchors, and it changes nothing if one is gone.
Usage: patch-sidebar.py <app home>"""
import sys, pathlib

home = pathlib.Path(sys.argv[1])
mod = home / "mods/agent-sidebar"
here = pathlib.Path(__file__).parent
model, main = mod / "model.js", mod / "main.js"
m, s = model.read_text(), main.read_text()
if "// session-goal" in m and "// session-goal" in s:
    (mod / "goal.js").write_text((here / "goal.js").read_text())
    print("agent-sidebar: already patched (session goal)")
    sys.exit(0)

M = [
    ('import { STALE_MS } from "./background.js";\n',
     'import { STALE_MS } from "./background.js";\nimport { goalFor, resolveTitle } from "./goal.js";  // session-goal\n'),
    ("names = {}, now = Date.now() } = {}) {", "names = {}, goals = {}, now = Date.now() } = {}) {"),
    ("    const title = customName || (!agent && named) ||", "    const autoTitle = customName || (!agent && named) ||"),
    ("    rows.push({\n      address, machine, title, customName: customName || null,",
     "    // session-goal: the goal is the title (one resolver with the tab bar); the agent's own title becomes the subtitle.\n"
     "    const conversation = taskTitle(a?.title ?? pane?.title, program, address) || taskTitle(terminal?.report?.title ?? terminal?.title, program, address);\n"
     "    const sessionGoal = goalFor(goals, address, terminal).trim();\n"
     "    const shown = resolveTitle({ manual: customName, goal: sessionGoal, auto: autoTitle, conversation });\n"
     "    rows.push({\n      address, machine, title: shown.title, subtitle: shown.subtitle, sessionGoal: sessionGoal || null, customName: customName || null,"),
]
X = [
    ('import { build, groups, counts,', 'import { GOAL_KEY, PENDING_KEY, claimGoals, editGoal } from "./goal.js";  // session-goal\nimport { build, groups, counts,'),
    ("names: this.x.shared(NAMES_KEY) ?? {}, now });", "names: this.x.shared(NAMES_KEY) ?? {}, goals: this.x.shared(GOAL_KEY) ?? {}, now });"),
    ("    cx.timer.every(30000, cx => { lookForGrid(cx); cx.notify(); });\n",
     "    // session-goal: a goal chosen in the launcher goes to the terminal that appears for it.\n"
     "    cx.timer.every(2000, () => {\n"
     "      const claimed = claimGoals(this.x.shared(PENDING_KEY), this.x.shared(GOAL_KEY), this.x.terminals(), Date.now());\n"
     "      if (claimed) { setShared(GOAL_KEY, claimed.goals); setShared(PENDING_KEY, claimed.pending); }\n"
     "    });\n"
     "    cx.timer.every(30000, cx => { lookForGrid(cx); cx.notify(); });\n"),
    ('        else if (command === "group") this.toggleGroup();\n',
     '        else if (command === "group") this.toggleGroup();\n'
     '        else if (command === "goal") { const on = focused(); const row = this.visible.find(r => !r.inner && (r.focused || (on?.tab && this.x.agents().some(a => a.address === r.address && a.tab === on.tab)))); if (row) this.startGoal(row); }  // session-goal\n'),
    ("  startRename(row) {\n    if (!canRename(row)) return;\n",
     "  // session-goal: the same field edits the goal (empty clears it).\n"
     "  startGoal(row) {\n    if (!canRename(row)) return;\n    this.startRename(row);\n    this.goalEdit = true;\n"
     "    const current = row.sessionGoal ?? \"\";\n    this.renameInput.set_value(current);\n"
     "    this.renameInput.set_selected_range?.({ start: 0, end: current.length });\n  }\n\n"
     "  startRename(row) {\n    this.goalEdit = false;\n    if (!canRename(row)) return;\n"),
    ("    const action = renameAction(row, name);\n",
     "    if (this.goalEdit) {\n      this.goalEdit = false;\n"
     "      setShared(GOAL_KEY, editGoal(this.x.shared(GOAL_KEY), address, name, this.x.terminals().find(t => t.address === address)));\n"
     "      return;\n    }\n"
     "    const action = renameAction(row, name);\n"),
    ('Rename ${row.title}`).flex_1().min_w(0).h_full().text_size(12).text_color(t.foreground))\n      .child(div().flex_none().text_size(10).text_color(t.dim).child("Esc cancels"))',
     'Rename ${row.title}`).flex_1().min_w(0).h_full().text_size(12).text_color(t.foreground))\n      .child(div().flex_none().text_size(10).text_color(t.dim).child(this.goalEdit ? "Goal · Esc cancels" : "Esc cancels"))'),
    ("return [row.title, context, host, state,", "return [row.title, row.subtitle, context, host, state,"),
    ('.child([elsewhere, where].filter(Boolean).join(" · ") || " "))', '.child([row.subtitle, elsewhere, where].filter(Boolean).join(" · ") || " "))'),
    ("      .when(goal, el => el.child(div().id(`goal-${row.address}`)",
     "      .when(row.kind === \"agent\" && !row.inner && row.available && !row.sessionGoal && !pinning && !armed, el => el.child(div().id(`nogoal-${row.address}`)\n"
     "        .flex_none().h(16).px(5).rounded(4).flex().items_center().text_size(10).text_color(t.dim).cursor_pointer().hover(s => s.bg(t.hover))\n"
     "        .tooltip(\"No goal: set one, it becomes this session's title\")\n"
     "        .on_click((_e, cx) => { cx.stop_propagation(); this.startGoal(row); this.hovered = null; cx.notify(); }).child(\"sem goal\")))  // session-goal\n"
     "      .when(goal, el => el.child(div().id(`goal-${row.address}`)"),
]
for text, edits, name in ((m, M, "model.js"), (s, X, "main.js")):
    for old, _ in edits:
        if text.count(old) != 1:
            sys.exit("patch-sidebar.py: anchor %r not found in %s; nothing changed (update the patch)" % (old[:60], mod / name))
for old, new in M: m = m.replace(old, new)
for old, new in X: s = s.replace(old, new)
(mod / "goal.js").write_text((here / "goal.js").read_text())
model.write_text(m); main.write_text(s)
print("agent-sidebar: the session goal is the row's title")
