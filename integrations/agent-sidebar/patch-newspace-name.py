#!/usr/bin/env python3
"""agent-sidebar's launcher (cmd+n): "New space" can be named. When Enter, a click or ⌥N would start a session in a
new space (the launcher's "New space" placement, or no space for the folder at all), a name step comes first, like
the goal step after it: a name for the space, Enter starts, empty keeps Herdr's own name, Esc goes back. The name
goes to space.new {name} (model.js's newSessionAction builds the action; its args.name is overridden here), and to
chatNewSpace's `herdr-app do space.new --name` for the herdr-chat path. A tab in an open space is not asked.
Needs session-goal's patch-launcher.py before it (the goal step's anchors); the chat edits apply only when
patch-launcher.py ran (herdr-chat installed). Idempotent; exact anchors, and it changes nothing if one is gone
(fix it after a pin bump).
Usage: patch-newspace-name.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar/launcher.js"
s = f.read_text()
if "function askSpaceName(" in s:
    print("agent-sidebar launcher: already names new spaces")
    sys.exit(0)

# (old, new, how many times old must appear). Anything else: no change at all.
EDITS = [
    # start() takes the name the step collected (undefined: not asked yet, null: asked, empty)
    ("function start(view, program, goal) {\n", "function start(view, program, goal, spaceName) {\n", 1),
    # a new space is named before anything else; the goal step keeps the name for its own start()
    ("  if (program && goal === undefined) return askGoal(view, program);  // session-goal\n",
     "  if (where === \"space\" && spaceName === undefined) return askSpaceName(view, program, goal);  // space-name\n"
     "  if (program && goal === undefined) return askGoal(view, program, spaceName);  // session-goal\n", 1),
    # space.new's name arg (program.name upstream) becomes the person's
    ("  if (!action) return;\n",
     "  if (!action) return;\n"
     "  if (spaceName && action.name == \"space.new\") action.args.name = spaceName;  // space-name\n", 1),
    # the goal step passes the name through to the real start()
    ("function askGoal(view, program) {", "function askGoal(view, program, spaceName) {", 1),
    ("      start(view, picked, text);", "      start(view, picked, text, spaceName);", 1),
    # a fresh open never resumes a name step
    ("  view.query = \"\";\n  view.index = 0;\n", "  view.query = \"\";\n  view.index = 0;\n  view.nameStep = null;  // space-name\n", 1),
    # Esc in the name step goes back to the launcher, like the goal step's
    ("function onKey(view, e, cx) {\n  if (view.goalStep) {  // session-goal\n",
     "function onKey(view, e, cx) {\n"
     "  if (view.nameStep) {  // space-name\n"
     "    if (e.key === \"escape\") { view.nameStep = null; view.input.focus(); cx.stop_propagation(); cx.notify(); }\n"
     "    return;\n  }\n"
     "  if (view.goalStep) {  // session-goal\n", 1),
    ("export function renderLauncher(view) {\n  if (view.goalStep) return renderGoal(view);  // session-goal\n",
     "export function renderLauncher(view) {\n  if (view.nameStep) return renderSpaceName(view);  // space-name\n"
     "  if (view.goalStep) return renderGoal(view);  // session-goal\n", 1),
]
for old, _new, n in EDITS:
    if s.count(old) != n:
        sys.exit("patch-newspace-name.py: anchor not found in %s (found %d, want %d); nothing changed (update the patch): %s"
                 % (f, s.count(old), n, old[:70]))
for old, new, _n in EDITS:
    s = s.replace(old, new)

# herdr-chat's path: a chat agent in a new space is made by chatNewSpace's shell, not by space.new's action.
if "function chatOpen(" in s:
    CHAT_EDITS = [
        ("  if (chatOpen(view, program, folder, where === \"tab\" ? tabSpace : null)) return;\n",
         "  if (chatOpen(view, program, folder, where === \"tab\" ? tabSpace : null, spaceName)) return;\n", 1),
        ("function chatOpen(view, program, folder, tabSpace) {", "function chatOpen(view, program, folder, tabSpace, spaceName) {", 1),
        ("  if (!tabSpace) { chatNewSpace(program, cwd, chat); return true; }",
         "  if (!tabSpace) { chatNewSpace(program, cwd, chat, spaceName); return true; }", 1),
        ("function chatNewSpace(program, cwd, chat) {", "function chatNewSpace(program, cwd, chat, spaceName) {", 1),
        ("  const sh = 'o=$(herdr-app do space.new --folder \"$1\") || exit 1; '\n",
         "  const named = spaceName ? ' --name \"$4\"' : \"\";\n"
         "  const sh = 'o=$(herdr-app do space.new --folder \"$1\"' + named + ') || exit 1; '\n", 1),
        ("  exec(\"sh\", [\"-c\", sh, \"sh\", cwd, program.key, props]);",
         "  exec(\"sh\", [\"-c\", sh, \"sh\", cwd, program.key, props, ...(spaceName ? [spaceName] : [])]);", 1),
    ]
    for old, _new, n in CHAT_EDITS:
        if s.count(old) != n:
            sys.exit("patch-newspace-name.py: chat anchor not found in %s (found %d, want %d); nothing changed (update the patch): %s"
                     % (f, s.count(old), n, old[:70]))
    for old, new, _n in CHAT_EDITS:
        s = s.replace(old, new)

HELPERS = '''
// herdr-dotfiles (integrations/agent-sidebar/patch-newspace-name.py): the step before the goal one when a session opens a
// new space: a name for it. Enter starts (empty keeps Herdr's own name); Esc goes back, nothing is started.
function askSpaceName(view, program, goal) {
  if (!view.nameInput) {
    view.nameInput = InputState.new({ placeholder: "Name the space (empty: Herdr's own)" });
    view.nameInput.on("submit", (_e, cx) => {
      const text = view.nameInput.value().trim();
      const step = view.nameStep;
      view.nameStep = null;
      start(view, step?.program, step?.goal, text || null);
      cx?.notify?.();
    });
  }
  view.nameInput.set_value("");
  view.nameStep = { program, goal };
  view.nameInput.focus();
}

function renderSpaceName(view) {
  const t = theme();
  const { folder } = current(view);
  return v_flex().id("space-name").w_full().h(LAUNCHER.height).min_h(0).p(12).gap(10).bg(t.popover).text_size(12.5)
    .key_context("SessionLauncher").on_key_down((e, cx) => onKey(view, e, cx))
    .child(h_flex().h(26).flex_none().gap(8).items_center()
      .child(div().flex_none().font_semibold().text_color(t.foreground).child("Name the new space"))
      .child(div().flex_1().min_w(0).truncate().text_size(10.5).text_color(t.dim).child(folder ? tilde(folder.path, view.home) : "")))
    .child(h_flex().h(32).flex_none().px(9).rounded(7).bg(t.background).border(1).border_color(t.border).items_center()
      .child(Input.new(view.nameInput).accessibility_label("Space name").flex_1().min_w(0).h_full().text_size(12).text_color(t.foreground)))
    .child(div().text_size(11).text_color(t.muted).child("Empty keeps Herdr's own name."))
    .child(div().flex_1())
    .child(h_flex().h(18).flex_none().px(4).gap(10).items_center().text_size(10).text_color(t.dim).child("\\u21b5 start").child("esc back"));
}
'''
f.write_text(s + HELPERS)
print("agent-sidebar launcher: 'New space' asks for a name first")
