#!/usr/bin/env python3
"""agent-sidebar's launcher (cmd+n): after an agent is picked (Enter, click or option+N), a required "Goal" step: one sentence, Enter
starts the session, Esc cancels the creation. A shell skips it. The goal is not sent to the agent: it is kept (PENDING_KEY in shared
state, with the folder and the time) and the sidebar gives it to the new terminal as soon as it appears (goal.js claimGoals), so the tab
bar and the sidebar both show it.
Anchored on the upstream launcher.js (independent of the other launcher patches). Idempotent; changes nothing if an anchor is gone.
Usage: patch-launcher.py <app home>"""
import sys, pathlib

mod = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar"
f = mod / "launcher.js"
s = f.read_text()
if "// session-goal" in s:
    (mod / "goal.js").write_text((pathlib.Path(__file__).parent / "goal.js").read_text())
    print("agent-sidebar launcher: already asks for a goal")
    sys.exit(0)

STEP = '''
// session-goal: the step after an agent is picked. Enter starts it with the goal; Esc goes back (nothing is started).
function askGoal(view, program) {
  if (!view.goalInput) {
    view.goalInput = InputState.new({ placeholder: "Goal, e.g. Revisar PR #123" });
    view.goalInput.on("submit", (_e, cx) => {
      const text = view.goalInput.value().trim();
      if (!text) { view.goalHint = true; cx?.notify?.(); return; }
      const picked = view.goalStep?.program;
      view.goalStep = null;
      start(view, picked, text);
    });
  }
  view.goalInput.set_value("");
  view.goalHint = false;
  view.goalStep = { program };
  view.goalInput.focus();
}

function renderGoal(view) {
  const t = theme();
  const { folder } = current(view);
  return v_flex().id("session-goal").w_full().h(LAUNCHER.height).min_h(0).p(12).gap(10).bg(t.popover).text_size(12.5)
    .key_context("SessionLauncher").on_key_down((e, cx) => onKey(view, e, cx))
    .child(h_flex().h(26).flex_none().gap(8).items_center()
      .child(div().flex_none().font_semibold().text_color(t.foreground).child(`Goal for ${view.goalStep.program.name}`))
      .child(div().flex_1().min_w(0).truncate().text_size(10.5).text_color(t.dim).child(folder ? tilde(folder.path, view.home) : "")))
    .child(h_flex().h(32).flex_none().px(9).rounded(7).bg(t.background).border(1).border_color(view.goalHint ? t.blocked : t.border).items_center()
      .child(Input.new(view.goalInput).accessibility_label("Goal").flex_1().min_w(0).h_full().text_size(12).text_color(t.foreground)))
    .child(div().text_size(11).text_color(view.goalHint ? t.blocked : t.muted)
      .child(view.goalHint ? "A goal is required (Esc goes back)." : "One sentence. It becomes the title of the tab and the sidebar row; nothing is sent to the agent."))
    .child(div().flex_1())
    .child(h_flex().h(18).flex_none().px(4).gap(10).items_center().text_size(10).text_color(t.dim).child("\\u21b5 start").child("esc back"));
}

'''
EDITS = [
    ('import { newSessionAction } from "./model.js";\n', 'import { newSessionAction } from "./model.js";\nimport { PENDING_KEY } from "./goal.js";  // session-goal\n'),
    ('view.input.on("submit", () => start(view, highlighted(view)));', 'view.input.on("submit", (_e, cx) => { start(view, highlighted(view)); cx?.notify?.(); });'),
    ("function start(view, program) {\n  const { folder, where, tabSpace } = current(view);\n  if (!folder) return;\n",
     "function start(view, program, goal) {\n  const { folder, where, tabSpace } = current(view);\n  if (!folder) return;\n"
     "  if (program && goal === undefined) return askGoal(view, program);  // session-goal\n"),
    ('  setShared(LAST_KEY, { ...shared(LAST_KEY), [view.key]: program?.key ?? "shell" });\n',
     '  setShared(LAST_KEY, { ...shared(LAST_KEY), [view.key]: program?.key ?? "shell" });\n'
     '  if (goal) setShared(PENDING_KEY, [...(shared(PENDING_KEY) ?? []), { cwd: folder.path === "~" ? home() : folder.path, goal, at: Date.now() }]);  // session-goal\n'),
    ("function onKey(view, e, cx) {\n",
     "function onKey(view, e, cx) {\n"
     "  if (view.goalStep) {  // session-goal\n"
     '    if (e.key === "escape") { view.goalStep = null; view.input.focus(); cx.stop_propagation(); cx.notify(); }\n'
     "    return;\n  }\n"),
    ("export function renderLauncher(view) {\n", "export function renderLauncher(view) {\n  if (view.goalStep) return renderGoal(view);  // session-goal\n"),
    ("      .on_click(() => start(view, program))\n", "      .on_click((_e, cx) => { start(view, program); cx?.notify?.(); })\n"),
    ("// The system's picker belongs to this computer", STEP + "// The system's picker belongs to this computer"),
]
for old, _ in EDITS:
    if s.count(old) != 1:
        sys.exit("patch-launcher.py: anchor %r not found in %s; nothing changed (update the patch)" % (old[:60], f))
for old, new in EDITS:
    s = s.replace(old, new)
(mod / "goal.js").write_text((pathlib.Path(__file__).parent / "goal.js").read_text())
f.write_text(s)
print("agent-sidebar launcher: asks for a goal after an agent is picked")
