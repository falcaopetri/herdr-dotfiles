#!/usr/bin/env python3
"""Lets Shepherdr's Tasks panel work with herdr-chat's `chat` mod. Shepherdr's layout mounts `chat` as a block with props
{panel: true} (the thread) and {panel: true, head: true} (its header), no chat id. herdr-chat ignored them: the block became
chat "c-unknown" with the default provider and "Connecting... (waiting for the chat's tab)" forever.
With this patch a view mounted with `panel: true` hands over to Shepherdr's original chat mod (mods/chat.orig, kept aside
while herdr-chat is installed), copied to mods/chat/shepherdr/ (a mod may not import from outside its own folder): main.js imports its class, init() makes a plain instance and runs its init() (it reads the same
block props, so it builds its own PanelHost, head or body), render() and close() call its own. It must not be a nested entity
(cx.new): Herdr redraws the block's view when shared state changes, not a view inside it, so the panel kept the first task picked
in the Tasks list. Nothing else of herdr-chat's runs for that block (no registry entry, no log). Every other use of `chat` stays herdr-chat's.
Anchored edits, all-or-nothing: if an anchor is missing or duplicated, nothing is changed and the patch must be updated.
Idempotent; re-applied by install.sh (only while herdr-chat is installed). Needs mods/chat.orig/main.js.
Usage: patch-panel.py <app home>"""
import pathlib, shutil, sys

app = pathlib.Path(sys.argv[1])
main = app / "mods/chat/main.js"
if not (app / "mods/chat.orig/main.js").is_file():
    sys.exit("patch-panel.py: mods/chat.orig/main.js (Shepherdr's chat) not found; nothing changed")
# A fresh copy every run, so Shepherdr's updates reach it (mods/chat.orig stays untouched).
shutil.rmtree(main.parent / "shepherdr", ignore_errors=True)
shutil.copytree(app / "mods/chat.orig", main.parent / "shepherdr", ignore=shutil.ignore_patterns("mod.json"))
# Devin (integrations/devin/chat/patch-chat.py) makes its log helper's path mods/chat/devin-chat.py, which exists only while
# Shepherdr's chat is the mod. Here the helper is beside the copy, so the Tasks panel's Devin chat would find no log (HD-32).
DEVIN_HELPER_OLD = "$HOME/.config/herdr-app/mods/chat/devin-chat.py"
DEVIN_HELPER_NEW = "$HOME/.config/herdr-app/mods/chat/shepherdr/devin-chat.py"
core_log = main.parent / "shepherdr" / "core" / "chat-log.js"
if core_log.is_file() and DEVIN_HELPER_OLD in core_log.read_text():
    core_log.write_text(core_log.read_text().replace(DEVIN_HELPER_OLD, DEVIN_HELPER_NEW))
s = main.read_text()
if "OrigChat" in s:
    print("chat panel: already patched")
    sys.exit(0)

IMP = 'import { View, div } from "gpui-kit";\n'
IMP_NEW = IMP + '// Patched by herdr-dotfiles (chat-panel): the Tasks panel (props {panel: true}) is Shepherdr\'s original chat.\nimport OrigChat from "./shepherdr/main.js";\n'
INIT = '''    this.chat = chatIdOf(p) ?? "c-unknown";
'''
INIT_NEW = '''    if (p.panel === true && !p.inner) {
      // The Tasks panel's thread / header (layout blocks, no chat id): Shepherdr's own chat draws them, as part of this
      // view. As a nested entity it was not redrawn when the Tasks list picked another task ("tasks.thread").
      this.orig = new OrigChat();
      this.orig.init({}, cx);
      return;
    }
''' + INIT
RENDER = '''  render(cx) {
    if (this.viewer) return this.viewer.render(cx);
'''
RENDER_NEW = '''  render(cx) {
    if (this.orig) return this.orig.render(cx);
    if (this.viewer) return this.viewer.render(cx);
'''
CLOSE = '''  close() {
    if (this.viewer || this.termbar) return;
'''
CLOSE_NEW = '''  close(cx) {
    if (this.orig) return this.orig.close?.(cx);
    if (this.viewer || this.termbar) return;
'''
pairs = ((IMP, IMP_NEW), (INIT, INIT_NEW), (RENDER, RENDER_NEW), (CLOSE, CLOSE_NEW))
for old, _ in pairs:
    if s.count(old) != 1:
        sys.exit("patch-panel.py: anchor not found exactly once in main.js (%r); nothing changed (update the patch)" % old[:50])
for old, new in pairs:
    s = s.replace(old, new)
main.write_text(s)
print("chat panel: Tasks panel blocks (props panel) are drawn by Shepherdr's original chat")
