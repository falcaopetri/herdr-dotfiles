#!/usr/bin/env python3
"""agent-sidebar's launcher (cmd+n, the + of the sidebar): "Assistant" is the last program in its list, after the shell and
the installed agents (so their ⌥N numbers do not move). Picking it, or ⌥N for it, shows the Assistant of the space the
launcher is for, the one its "Tab in" names (the space its + opened from, else the space of the selected folder, else the
focused one): its tab is selected, and when there is none the
launcher asks Shepherdr's tab bar to open one (shared "coordinator.openreq", the request its `+` menu's Assistant row sends;
tabs-tasks' watchNewSpaces opens it, if the space has none yet and the request is under 10 s old). The Assistant row is
hidden on another machine and where no space is known. It is not offered when tabs-tasks is absent (install.sh applies this
only then), so the launcher is unchanged there.
Idempotent; exact anchors, and it changes nothing if one is gone (fix it after a pin bump). Needs patch-launcher.py before it
only in the sense that both edit start(); each anchor is checked.
Usage: patch-assistant.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar/launcher.js"
s = f.read_text()
if "function openAssistant(" in s:
    print("agent-sidebar launcher: already offers the Assistant")
    sys.exit(0)

# (old, new, how many times old must appear). Anything else: no change at all.
EDITS = [
    # the import of the terminals (the coordinator's agents, as Shepherdr finds them)
    ('import { newSessionAction } from "./model.js";\n',
     'import { newSessionAction } from "./model.js";\nimport { terminals } from "herdr";\n', 1),
    # the programs ⌥N and ⇥ cycle through: the Assistant after the agents
    ("  const programs = [null, ...view.choices];\n", "  const programs = [null, ...offered(view)];\n", 3),
    ("  return view.choices.find(agent => agent.key === view.program) ?? preferred(view);\n",
     "  return offered(view).find(agent => agent.key === view.program) ?? preferred(view);\n", 1),
    # picking it does not start a session
    ("  const { folder, where, tabSpace } = current(view);\n",
     '  if (program?.key === ASSISTANT.key) return openAssistant(view);\n  const { folder, where, tabSpace } = current(view);\n', 1),
]
for old, _new, n in EDITS:
    if s.count(old) != n:
        sys.exit("patch-assistant.py: anchor not found in %s (found %d, want %d); nothing changed (update the patch): %s"
                 % (f, s.count(old), n, old[:70]))
for old, new, _n in EDITS:
    s = s.replace(old, new)

HELPERS = '''
// herdr-dotfiles (integrations/agent-sidebar/patch-assistant.py): Shepherdr's Assistant, the last program of the list.
const ASSISTANT = { key: "assistant", name: "Assistant", icon: "mods/agent-sidebar/sparkles.svg", tint: true, installed: true, run: null };
// The programs after the shell: the installed agents, then the Assistant where there is a space to show it in.
function offered(view) {
  return assistantSpace(view) ? [...view.choices, ASSISTANT] : view.choices;
}
// The space the Assistant is for, the one "Tab in" names: the one the + opened from, else the selected folder's, else the
// focused one (or the shown one). Null on another machine, where no space is known, or on a remote space.
function assistantSpace(view) {
  if (view.machine != null) return null;
  const space = current(view).tabSpace;
  return space && !space.machine ? space : null;
}
// The space's Assistant tab: one with an Assistant chat (its slot in shared "coordinator.slots", as Shepherdr keeps it) or
// with a coordinator agent in it. Null when it has none.
function assistantTab(space) {
  const slots = Object.values(shared("coordinator.slots") ?? {});
  const ps = panes();
  const agents = terminals().filter(k => k.state === "live"
    && (k.labels?.["herdr.role"] === "coordinator" || k.template === "assistant" || k.template === "coordinator"));
  // In Chat mode the agent has no pane and no tab label: its chat pane (herdr.chat) says where it is (Shepherdr's coordinatorIn).
  return space.tabs.find(t => slots.some(s => s.tab === t.id && ps.some(p => p.pane === s.pane && p.tab === t.id))
    || agents.some(k => k.labels?.["herdr.tab"] === t.id)
    || agents.some(k => ps.some(p => p.mod === "chat" && p.tab === t.id && p.pane === chatLabel(k.labels?.["herdr.chat"])))) ?? null;
}
// The pane id a herdr.chat label names (Shepherdr's chatLabel: the last part of the id).
function chatLabel(pane) {
  return pane ? String(pane).split("/").pop() : "";
}
// Shows the space's Assistant: its tab is selected, or the tab bar is asked to open one (it does, if none is there yet).
function openAssistant(view) {
  const space = assistantSpace(view);
  if (!space) return;
  const tab = assistantTab(space);
  if (tab) {
    if (!space.active) run("space.select", { id: space.id });
    run("tab.select", { id: tab.id });
  } else {
    setShared("coordinator.openreq", { space: space.id, show: true, at: Date.now() });
  }
  closeOverlay(props().overlay);
}
'''
f.write_text(s + HELPERS)
print("agent-sidebar launcher: offers the Assistant (last in the list)")
