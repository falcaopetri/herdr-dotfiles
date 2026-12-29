#!/usr/bin/env python3
"""cunderw/herdr-sessions (sources.tsv, mods/sessions), made into my session search (ticket 58, phase 1):
 - Devin's sessions join the list (local.js: its sessions.db), with preview;
 - headless runs are hidden (closed.js: headless);
 - a "Recently closed" section on top, latest closed chat tab first;
 - Enter opens the session as a herdr-chat chat tab (Shift+Enter a split), not a terminal.
And in herdr-chat's chat mod: the chats on screen are noted, so a closed tab lands in shared("sessions.closed") (track.js).
closed.js (pure) and local.js are copied into the mods; the rest is exact anchored edits. Idempotent; an anchor that is gone
changes nothing (fix it after a pin bump).
Usage: patch.py <app home>"""
import sys, pathlib

app = pathlib.Path(sys.argv[1])
here = pathlib.Path(__file__).parent
mod, chat = app / "mods/sessions", app / "mods/chat"
MARK = "herdr-dotfiles sessions"


def edit(path, edits):
    """The file with every (old, new) applied, or exit without writing anything."""
    s = path.read_text()
    for old, new in edits:
        if s.count(old) != 1:
            sys.exit("sessions/patch.py: anchor not found in %s: %r; nothing changed (update the patch)" % (path, old[:70]))
        s = s.replace(old, new)
    return s


SESSIONS_JS = [
    ('import * as fs from "fs/promises";\n',
     'import * as fs from "fs/promises";\n// %s: see local.js and closed.js.\n'
     'import { devinLive, devinPreview, devinSessions } from "./local.js";\nimport { headless } from "./closed.js";\n' % MARK),
    ("    const [where, said] = await Promise.all([\n      // The first record that knows the folder and branch.\n",
     "    const [where, said, replied] = await Promise.all([\n      // The first record that knows the folder and branch.\n"),
    ('grepFiles([String.raw`"cwd":"[^"]*"`, String.raw`"gitBranch":"[^"]*"`], part, { max: 1 }),\n      // Typed',
     'grepFiles([String.raw`"cwd":"[^"]*"`, String.raw`"gitBranch":"[^"]*"`, String.raw`"entrypoint":"[^"]*"`], part, { max: 1 }),\n      // Typed'),
    ('String.raw`^\\{"type":"(ai-title|custom-title|summary)","(aiTitle|customTitle|summary)":"${CH}*"`], part),\n    ]);\n',
     'String.raw`^\\{"type":"(ai-title|custom-title|summary)","(aiTitle|customTitle|summary)":"${CH}*"`], part),\n'
     '      grepFiles([String.raw`"role":"assistant"`], part, { max: 1 }),\n    ]);\n'
     '    for (const [path] of replied) found[path].replied = true;\n'),
    ("      if (b && !s.branch) s.branch = unescape(b[1]);\n",
     "      if (b && !s.branch) s.branch = unescape(b[1]);\n"
     "      // Scripts (`claude -p`, the SDK) say sdk-cli or sdk-ts; the first record decides.\n"
     '      const e = m.match(/^"entrypoint":"(.*)"$/);\n'
     '      if (e) s.sdk ??= e[1].startsWith("sdk");\n'),
    ("    hidden: hidden || !s.cwd || !kept.length,\n",
     "    hidden: hidden || !s.cwd || !kept.length, sdk: Boolean(s.sdk), replied: Boolean(s.replied),\n"),
    ("const CACHE_VERSION = 3;\n", "const CACHE_VERSION = 103;\n"),
    ("// Returns { sessions, read, ms }.\nexport async function load(prev) {\n",
     "// Returns { sessions, read, ms, devinError }.\nexport async function load(prev, chatRefs = []) {\n"),
    ("  for (const s of fresh) keep[s.path] = s;\n  const read = AGENTS.reduce((n, a) => n + stale[a].length, 0);\n",
     "  for (const s of fresh) keep[s.path] = s;\n"
     "  // Devin keeps a database, not transcripts. If it can't be read, the rows of last time stay.\n"
     "  let devin = [], devinError = null;\n"
     "  try { devin = await devinSessions(old, { clean: cleanPrompt, short: shortTitle }); }\n"
     '  catch (e) { devinError = String(e?.message ?? e); devin = Object.values(old).filter((s) => s.agent === "devin"); }\n'
     "  for (const s of devin) keep[s.path] = s;\n"
     "  const read = AGENTS.reduce((n, a) => n + stale[a].length, 0) + devin.filter((s) => s !== old[s.path]).length;\n"),
    ("  return { sessions: visible(keep), read, ms: Date.now() - t0 };\n",
     "  return { sessions: visible(keep, chatRefs), read, ms: Date.now() - t0, devinError };\n"),
    ("export const visible = (byPath) => Object.values(byPath ?? {}).filter((s) => !s.hidden).sort((a, b) => b.mtime - a.mtime);\n",
     "export const visible = (byPath, chatRefs = []) => Object.values(byPath ?? {}).filter((s) => !s.hidden && !headless(s, chatRefs)).sort((a, b) => b.mtime - a.mtime);\n"),
    ("export async function preview(s) {\n", 'export async function preview(s) {\n  if (s.agent === "devin") return devinPreview(s);\n'),
    ("    if (id) out[id] = ", '    if (fg.pid && (a.program?.key === "devin" || a.app === "devin")) id = (await devinLive(fg)) ?? id;\n    if (id) out[id] = '),
    ('    case "claude": return ["claude", "--resume", s.id, ...(fork ? ["--fork-session"] : [])];\n',
     '    case "claude": return ["claude", "--resume", s.id, ...(fork ? ["--fork-session"] : [])];\n'
     '    case "devin": return ["devin", "--resume", s.id];\n'),
    ('const NAMES = { claude: "Claude Code",', 'const NAMES = { devin: "Devin", claude: "Claude Code",'),
    # Herdr stops a script that runs too long in one go: with a thousand transcripts upstream's one pass is interrupted
    # and the list never comes. Finish them a few at a time, letting the app breathe in between.
    ("  return Object.values(found).map((s) => finish(s, s.ai || chosenTitle(s.custom, s.cwd) || s.summary));\n",
     "  return inTurns(Object.values(found), (s) => finish(s, s.ai || chosenTitle(s.custom, s.cwd) || s.summary));\n"),
    ("  return Object.values(found).map((s) => finish(s, chosenTitle(s.title, s.cwd)));\n",
     "  return inTurns(Object.values(found), (s) => finish(s, chosenTitle(s.title, s.cwd)));\n"),
    ("async function indexClaude(files) {\n",
     "async function inTurns(list, fn) {\n  const out = [];\n  for (const [i, x] of list.entries()) {\n"
     '    if (i % 10 === 9) await exec("true");\n    out.push(fn(x));\n  }\n  return out;\n}\n\nasync function indexClaude(files) {\n'),
]

SESSIONS_JS += [
    # A herdr-chat host's argv names its session (`--session`): it is a chat, not an agent in a terminal to focus.
    ('  const local = agents().filter((a) => !a.address.includes("/"));\n',
     '  const local = agents().filter((a) => !a.address.includes("/") && byAddress[a.address]?.labels?.["herdr-chat.role"] !== "host");\n'),
    ("  return Object.values(found)\n    .map((s) => finish(s, names[s.id] ?? null, s.source && s.source !== \"user\"));\n",
     "  return inTurns(Object.values(found), (s) => finish(s, names[s.id] ?? null, s.source && s.source !== \"user\"));\n"),
]

MAIN_JS = [
    ('import * as data from "./sessions.js";\n',
     'import * as data from "./sessions.js";\n// %s\n'
     'import { archived, chatRegistry, chatTabs, ledger, openChat } from "./local.js";\nimport { sweepClosed } from "./track.js";\n'
     'import { CHAT_PROVIDERS, RECENT, withRecent } from "./closed.js";\n' % MARK),
    # A bitmap icon (my-icons/devin.png) draws nothing with `.size()` alone: give it a width and a height.
    (": image(icon);\n    if (!p?.tile) return glyph.size(size)", ": image(icon).w(size).h(size);\n    if (!p?.tile) return glyph.size(size)"),
    ("      .child(glyph.size(Math.round(size * 0.8)));\n", "      .child(glyph.w(Math.round(size * 0.8)).h(Math.round(size * 0.8)));\n"),
    ("    this.liveIds = {};\n    this.previews = {};\n",
     "    this.liveIds = {};\n    this.recent = 0;   // how many of the first rows are \"Recently closed\"\n"
     "    this.archived = new Set();\n    this.previews = {};\n"),
    ("        const cache = await data.cached();\n        if (cache) { this.all = data.visible(cache.sessions); this.update(cx); }\n",
     "        sweepClosed();\n"
     "        const cache = await data.cached();\n"
     "        const refs = (await chatRegistry()).map((c) => c.sessionFile).filter(Boolean);\n"
     "        if (cache) { this.all = data.visible(cache.sessions, refs); this.update(cx); }\n"
     "        this.archived = await archived();\n"),
    ("        this.all = (await data.load(cache)).sessions;\n",
     "        const loaded = await data.load(cache, refs);\n        this.all = loaded.sessions;\n        this.devinError = loaded.devinError;\n"),
    ("    return this.listH ? Math.max(1, Math.floor((this.listH + 2) / (ROW + 2))) : WINDOW;\n",
     "    const headings = this.recent ? 2 * 24 : 0;\n"
     "    return this.listH ? Math.max(1, Math.floor((this.listH - headings + 2) / (ROW + 2))) : WINDOW;\n"),
    ("      this.rows = data.match(this.all, q);\n",
     "      const listed = withRecent(data.match(this.all, q), ledger(), chatTabs(), q.trim() ? Infinity : RECENT);\n"
     "      this.rows = listed.rows;\n      this.recent = listed.recent;\n"),
    ("    const term = q.slice(1).trim();\n", "    this.recent = 0;\n    const term = q.slice(1).trim();\n"),
    ("          const hits = await data.searchText(this.all, term);\n",
     '          const hits = await data.searchText(this.all.filter((s) => s.agent !== "devin"), term);\n'),
    ("      this.close();\n      data.resume(s, how === \"fork\" ? \"tab\" : how, how === \"fork\");\n",
     "      // A fork is a terminal, as upstream has it; anything herdr-chat can't drive is too.\n"
     '      if (how === "fork" || !CHAT_PROVIDERS.includes(s.agent)) { this.close(); return data.resume(s, how === "fork" ? "tab" : how, how === "fork"); }\n'
     "      // Closed only after: closing the popup stops its tasks.\n"
     "      try { await openChat(s, data.tabName(s), how); } catch (e) { notify({ title: \"Could not open the session\", body: String(e?.message ?? e), level: \"error\" }); }\n"
     "      this.close();\n"),
    ('    if (how === "copy") { data.copy(cx, s.id); return this.close(); }\n',
     '    if (how === "copy") { data.copy(cx, s.id); return this.close(); }\n'
     '    if (how === "fork" && s.agent === "devin") return notify({ title: "Devin sessions can\'t be forked", level: "warning", timeout: 2500 });\n'),
    ('    const detail = hit !== undefined ? `${project} · ${hit}` : [project, s.branch].filter(Boolean).join(" · ");\n',
     '    const detail = hit !== undefined ? `${project} · ${hit}` : [project, s.branch, this.archived.has(s.id) ? "archived" : null].filter(Boolean).join(" · ");\n'),
    ('.child(live ? "live" : ago(s.mtime))))\n', '.child(live ? "live" : s.closed ? `closed ${ago(s.closed)}` : ago(s.mtime))))\n'),
    ('this.button("act-resume", live ? "Show" : "Resume", t,', 'this.button("act-resume", live ? "Show" : "Open", t,'),
    ('        .child(this.button("act-fork", "Fork", t, (cx) => this.submit("fork", cx)))\n',
     '        .when(s.agent !== "devin", (el) => el.child(this.button("act-fork", "Fork", t, (cx) => this.submit("fork", cx))))\n'),
    ('      : this.all?.length ? "No sessions match" : "No Claude Code, Codex, omo, omp or pi sessions found");\n',
     '      : this.all?.length ? "No sessions match" : "No Claude Code, Devin, Codex, omo, omp or pi sessions found");\n'),
    ('    const footer = "Enter resume · Shift+Enter split · Ctrl+O fork · Ctrl+S send last exchange · ⌘/Ctrl+Enter copy id · Tab search transcripts";\n',
     '    const footer = this.devinError ? `Devin sessions could not be read: ${this.devinError}`\n'
     '      : text ? "Searches Claude Code, Codex and pi transcripts, not Devin yet · Tab back to titles"\n'
     '      : "Enter open chat · Shift+Enter split · Ctrl+O fork · Ctrl+S send last exchange · ⌘/Ctrl+Enter copy id · Tab search transcripts";\n'
     '    const heading = (label) => div().h(22).flex_none().px(10).pt(6).text_size(11).font_semibold().text_color(t.dim).child(label);\n'),
    ('          .children(shown.map((s, i) => this.row(s, first + i, t))))\n',
     '          .children(shown.flatMap((s, i) => {\n'
     '            const at = first + i, row = this.row(s, at, t);\n'
     '            if (!this.recent) return [row];\n'
     '            return at === 0 ? [heading("RECENTLY CLOSED"), row] : at === this.recent ? [heading("ALL SESSIONS"), row] : [row];\n'
     '          })))\n'),
]

CHAT_JS = [
    ("    this.peekMode = Boolean(p.peek);\n",
     "    this.peekMode = Boolean(p.peek);\n"
     "    // %s: this chat is open, so it is not a closed one.\n"
     "    if (!this.sub && (shared(CLOSED) ?? []).some((r) => r.chat === this.chat)) setShared(CLOSED, dropChat(shared(CLOSED), this.chat));\n" % MARK),
    ("    cx.timer.every(400, (cx) => this.tick(cx));\n",
     "    cx.timer.every(400, (cx) => this.tick(cx));\n"
     "    // %s: what is on screen, and what left it (also from another tab, where close() isn't called).\n"
     "    if (!this.sub && !this.peekMode) cx.timer.every(1000, () => trackChat({ chat: this.chat, tab: this.findPlace()?.tab, provider: this.providerId(), session: this.store.state.sessionFile, cwd: this.cwd }));\n" % MARK),
    ("    owners.delete(this.uid);\n",
     "    owners.delete(this.uid);\n"
     "    // %s: the sessions mod's \"Recently closed\", at once.\n"
     "    if (!this.sub && !this.peekMode) setShared(CLOSED, addClosed(shared(CLOSED), { chat: this.chat, provider: this.providerId(), session: this.store?.state.sessionFile, cwd: this.cwd }, Date.now()));\n" % MARK),
]

# Both mods are worked out before either is written: a lost anchor changes nothing.
todo = []
if (mod / "main.js").exists() and MARK not in (mod / "main.js").read_text():
    todo.append(("sessions", mod, {"sessions.js": edit(mod / "sessions.js", SESSIONS_JS), "main.js": edit(mod / "main.js", MAIN_JS)}, ("closed.js", "local.js", "track.js")))
if (chat / "main.js").exists() and (mod / "main.js").exists() and MARK not in (chat / "main.js").read_text():
    lines = edit(chat / "main.js", CHAT_JS).split("\n")
    last = max(i for i, line in enumerate(lines) if line.startswith("import "))
    lines[last + 1:last + 1] = ["// %s" % MARK, 'import { KEY as CLOSED, addClosed, dropChat } from "./closed.js";', 'import { trackChat } from "./track.js";']
    todo.append(("chat", chat, {"main.js": "\n".join(lines)}, ("closed.js", "track.js")))
for name, folder, files, copies in todo:
    for copy in copies:
        (folder / copy).write_text((here / copy).read_text())
    for file, text in files.items():
        (folder / file).write_text(text)
print("sessions: patched %s" % ", ".join(n for n, *_ in todo) if todo else "sessions: already patched (or not installed)")
