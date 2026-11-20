#!/usr/bin/env python3
"""herdr-chat: a link in a chat message that points at a file opens it in Herdr's file viewer (the `file-editor` mod).
Message text is a gpui-base TextView.markdown (rich.js `prose`); it had no on_link_click, so a path drawn as a link did
nothing. With this patch the assistant's markdown blocks get on_link_click -> the chat's openLink(url): http(s) goes to the
system browser (cx.open_url, what the default did), anything else is taken as a file path (file:// URLs, ~/, absolute, or
relative to the chat's folder; a #fragment or :line suffix is dropped). A path that exists opens as
tab.new {mod: "file-editor", props: {folder, file}} (an already open tab, from shared("file-editor.openTabs"), is selected
instead); one that does not shows a short notice (flash). Devin's <ref_file>/<ref_snippet> tags become the same links. Tool-call paths (cards.js) keep opening in an editor.
Anchored edits, all-or-nothing: if an anchor is missing or duplicated, nothing is changed and the patch must be updated.
Idempotent; re-applied by install.sh (only while herdr-chat is installed).
Usage: patch-links.py <app home>"""
import pathlib, sys

app = pathlib.Path(sys.argv[1])
rich, main = app / "mods/chat/rich.js", app / "mods/chat/main.js"
for f in (rich, main):
    if not f.is_file():
        sys.exit("patch-links.py: %s not found; nothing changed" % f)
r, m = rich.read_text(), main.read_text()
if "openLink" in r and "openLink" in m and (app / "mods/chat/links.js").is_file():
    print("chat links: already patched")
    sys.exit(0)

R = [
 ('export const prose = (id, text) => TextView.markdown(id, text).selectable(true);\n',
  '// Patched by herdr-dotfiles (chat-links): a link to a file opens it in the file viewer (c.openLink, main.js).\n'
  'export const prose = (id, text, c) => {\n'
  '  const el = TextView.markdown(id, refLinks(text)).selectable(true);\n'
  '  return c?.openLink ? el.on_link_click((url, cx) => c.openLink(url, cx)) : el;\n'
  '};\n'),
 ('import { SPACE } from "./space.js";\n', 'import { SPACE } from "./space.js";\nimport { refLinks } from "./links.js"; // chat-links patch\n'),
 ('export function markdown(id, text) {\n', 'export function markdown(id, text, c) {\n'),
 ('  if (parts.length === 1) return prose(id, parts[0].text);\n', '  if (parts.length === 1) return prose(id, parts[0].text, c);\n'),
 ('.child(prose(`${id}-${j}`, p.text))));\n', '.child(prose(`${id}-${j}`, p.text, c))));\n'),
 ('markdown(`md-${it.id}-${i}`, b.text);\n', 'markdown(`md-${it.id}-${i}`, b.text, c);\n'),
]
M = [
 ('import { openFile } from "./files.js";\n',
  'import { openFile } from "./files.js";\nimport { exists as fileExists } from "fs/promises"; // chat-links patch\nimport { resolveLink } from "./links.js";\n'),
 ('      openFile: (p, line, cx) => this.openFile(p, line, cx), editResend:',
  '      openLink: (u, cx) => this.openLink(u, cx),\n      openFile: (p, line, cx) => this.openFile(p, line, cx), editResend:'),
 ('  // A file a tool touched, in an editor (files.js).\n', '''  // A link in message text (chat-links patch): a web address goes to the browser, a file path to the file viewer.
  openLink(url, cx) {
    const r = resolveLink(url, this.cwd ?? this.store.state.cwd ?? home(), home());
    if (r.kind === "web") { cx.open_url(r.url); return; }
    if (r.kind === "ignore") return;
    const { path: p, abs, folder, file } = r;
    cx.spawn(async (cx) => {
      try {
        if (!(await fileExists(abs))) { this.flash(`No such file: ${p}`, cx); return; }
        const open = (shared("file-editor.openTabs") ?? {})[abs];
        if (open?.tabId) { run("tab.select", { id: open.tabId }); return; }
        const name = file.slice(file.lastIndexOf("/") + 1);
        const space = this.place?.space;
        run("tab.new", { name, ...(space ? { space } : {}), mod: "file-editor", props: { folder, file } });
      } catch (e) {
        this.flash(`open ${p}: ${message(e)}`, cx);
      }
    });
  }

  // A file a tool touched, in an editor (files.js).
'''),
]
for s, pairs, n in ((r, R, "rich.js"), (m, M, "main.js")):
    for old, _ in pairs:
        if s.count(old) != 1:
            sys.exit("patch-links.py: anchor not found exactly once in %s (%r); nothing changed (update the patch)" % (n, old[:50]))
for old, new in R: r = r.replace(old, new)
for old, new in M: m = m.replace(old, new)
rich.write_text(r)
main.write_text(m)
(app / "mods/chat/links.js").write_text((pathlib.Path(__file__).parent / "links.js").read_text())
print("chat links: file links in message text open in the file viewer")
