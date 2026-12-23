#!/usr/bin/env python3
"""cockpit's sidebar (mods/cockpit, installed by cockpit itself) and reopen-tab (HD-53):
  1. the session on screen is marked, also when it is a herdr-chat tab (a mod pane: focused().terminal is null) or a
     "Needs you" card;
  2. a "Closed" list of closed agent tabs, a click reopens one through reopen-tab (its request.json);
  3. reopen-tab resumes the closed agent's own conversation (cockpit's hub notes the ids while it runs).
Anchored edits, all-or-nothing per run: a missing or duplicated anchor changes nothing. Idempotent.
Usage: patch.py <app home>"""
import pathlib, shutil, sys

app = pathlib.Path(sys.argv[1])
here = pathlib.Path(__file__).resolve().parent
sidebar = app / "mods/cockpit/sidebar.js"
reopen = app / "mods/reopen-tab/main.js"
plan = app / "mods/reopen-tab/plan.js"
MARK = "herdr-dotfiles cockpit-sidebar"


# Herdr starts agents as `zsh -lic '"$@"; exec "$0" -li' ...` (login shell); reopen-tab only knows `-ic ... -i`, so it took
# the whole line for the agent's command and reran it, first message and all, instead of resuming.
PLAN = [('(a[1] === "-ic" || a[1] === "-c") && /exec .*-i$/', '["-ic", "-lic", "-c", "-lc"].includes(a[1]) && /exec .*-l?i$/')]


def edit(path, pairs):
    s = path.read_text()
    if MARK in s:
        return None
    for old, new in pairs:
        if s.count(old) != 1:
            sys.exit(f"patch.py: anchor found {s.count(old)} times in {path}; nothing changed: {old[:70]!r}")
        s = s.replace(old, new)
    return s


IMPORT = 'import { tokens, alpha, TEXT, RADIUS, '
SIDEBAR = [
    (IMPORT, f'''// {MARK}: the session on screen, and closed agent sessions (integrations/cockpit-sidebar).
import {{ appHome, checking, readTextFile }} from "herdr";
import * as fs from "fs/promises";
import * as reopenPlan from "./reopen-plan.js";
import {{ noteSessions, closedRows, parkedChats, onScreen }} from "./closed.js";
''' + IMPORT),
    ('''    this.agents = new AgentsModel();
''', '''    this.closed = [];
    this.closedRecords = new Map();
    this.liveRecords = new Map();
    this.sessions = null;
    cx.spawn((cx) => this.refreshClosed(cx));
    cx.timer.every(3000, (cx) => cx.spawn((cx) => this.refreshClosed(cx)));
    this.agents = new AgentsModel();
'''),
    ('''    const place = f ? `${f.space}/${f.tab}` : null;
''', '''    this.frame.onScreen = onScreen(f, panes(), terminals() ?? []);
    const place = f ? `${f.space}/${f.tab}` : null;
'''),
    ('''...this.agentRows(k, rows, band, cx, order), ...this.spaceRows''', '''...this.agentRows(k, rows, band, cx, order), ...this.closedList(k, rows), ...this.spaceRows'''),
    ('''    const focusedNow = this.frame.focused?.terminal === r.address;
''', '''    const focusedNow = this.frame.onScreen.has(r.address);
'''),
    ('''      ...shown.map((r) =>
        QuestionCard(`band-${r.terminal}`, r, this.agents, {''', '''      ...shown.map((r) =>
        div().rounded(RADIUS.lg).border_2().border_color(this.frame.onScreen.has(r.address) ? k.ring : "#00000000").child(QuestionCard(`band-${r.terminal}`, r, this.agents, {'''),
    ('''            .child(div().flex_none().text_size(TEXT.xs).text_color(k.blocked).child(dur(now - (r.since ?? now)))),
        }),
      ),''', '''            .child(div().flex_none().text_size(TEXT.xs).text_color(k.blocked).child(dur(now - (r.since ?? now)))),
        })),
      ),'''),
    ('''  /** The Needs you band:''', '''  /** Closed agent tabs, from herdr-core's records as reopen-tab reads them; also notes the running agents' session ids. */
  async refreshClosed(cx) {
    // `herdr-app check` runs init() for real: no files written there.
    if (this.reading || checking()) return;
    this.reading = true;
    try {
      const data = `${appHome()}/data/cockpit-sidebar`;
      if (this.sessions === null) {
        await exec("mkdir", ["-p", data]);
        try {
          this.sessions = JSON.parse((await readTextFile(`${data}/sessions.json`)) || "{}");
        } catch {
          this.sessions = {};
        }
      }
      const ls = await hc(["ls", "--all", "--json"]);
      if (ls.code !== 0) return;
      const all = JSON.parse(ls.stdout).terminals || [];
      const noted = await exec("sh", ["-c", 'cat "${XDG_CACHE_HOME:-$HOME/.cache}/cockpit/resume/agents.json" 2>/dev/null']);
      // A live terminal's pid and creation time never change: read each once.
      const running = all.filter((t) => t.state === "live" && !t.address.includes("/"));
      await this.readRecords(this.liveRecords, running);
      const claude = await exec("sh", ["-c", '{ ps -A -o pid=,ppid=; jq -r \\'"S \\\\(.pid) \\\\(.sessionId)"\\' "${CLAUDE_CONFIG_DIR:-$HOME/.claude}"/sessions/*.json; } | awk \\'$1 == "S" { s[$2] = $3; next } { pp[$1] = $2 } END { for (p in s) if (p in pp) print p, pp[p], s[p] }\\'']);
      const next = noteSessions(this.sessions, terminals() ?? [], noted.stdout, claude.stdout, running.map((t) => this.liveRecords.get(t.address)).filter(Boolean));
      if (next !== this.sessions) {
        this.sessions = next;
        await fs.writeFile(`${data}/sessions.json`, JSON.stringify(next));
      }
      const listed = all.filter((t) => t.state === "finished" && t.reason === "killed" && t.where);
      // A finished record never changes either.
      await this.readRecords(this.closedRecords, listed);
      const records = listed.map((t) => this.closedRecords.get(t.address)).filter(Boolean);
      const open = new Set(spaces().flatMap((s) => (s.tabs ?? []).map((t) => t.id)));
      const ledger = reopenPlan.readLedger(await readTextFile(`${appHome()}/data/reopen-tab/ledger.json`).catch(() => ""));
      const closed = closedRows(reopenPlan.closedTabs(records, open, new Set(ledger.tabs), ledger.born), reopenPlan);
      if (JSON.stringify(closed) !== JSON.stringify(this.closed)) {
        this.closed = closed;
        cx.notify();
      }
    } catch (e) {
      console.log(`cockpit-sidebar: closed sessions: ${e?.message ?? e}`);
    } finally {
      this.reading = false;
    }
  }

  /** `hc get` of the listed terminals not in `known` yet. */
  async readRecords(known, listed) {
    const unread = listed.filter((t) => !known.has(t.address));
    for (let i = 0; i < unread.length; i += 16) {
      await Promise.all(unread.slice(i, i + 16).map(async (t) => {
        const r = await hc(["get", t.address, "--json"]);
        if (r.code === 0) known.set(t.address, { ...JSON.parse(r.stdout), address: t.address });
      }));
    }
  }

  /** reopen-tab does the reopening (same place, same panes): asked through its request file. */
  reopenClosed(cx, tab) {
    cx.spawn(async (cx) => {
      try {
        await exec("mkdir", ["-p", `${appHome()}/data/reopen-tab`]);
        await fs.writeFile(`${appHome()}/data/reopen-tab/request.json`, JSON.stringify({ id: `cockpit-${Date.now()}`, at: Date.now(), tab }));
        run("mod.open", { name: "reopen-tab" });
        showWork();
      } catch (e) {
        notify({ title: "Couldn't reopen the session", body: String(e?.message ?? e), level: "error" });
      }
    });
  }

  /** A parked chat opens its own chat tab again (the view reattaches to the running host). */
  openParked(c) {
    const space = spaces().find((s) => s.name === c.space)?.id ?? focused()?.space;
    run("tab.new", { ...(space ? { space } : {}), name: c.title, mod: "chat", props: c.chat });
    if (space) run("space.select", { id: space });
    showWork();
  }

  closedList(k, rows) {
    const closed = [...parkedChats(terminals() ?? [], new Set(rows.map((r) => r.address))), ...this.closed];
    if (!closed.length) return [];
    const now = Date.now();
    return [
      SectionHeader("Closed", { count: closed.length }),
      ...closed.map((c) =>
        h_flex()
          .id(`closed-${c.tab}`)
          .h(30)
          .px(8)
          .gap(8)
          .items_center()
          .rounded(RADIUS.md)
          .cursor_pointer()
          .hover((s) => s.bg(k.accent))
          .tooltip(c.chat ? `Open ${c.title} again · still running` : `Reopen ${c.title} · ${c.space}`)
          .on_click((_e, cx) => {
            if (c.chat) return this.openParked(c);
            // Gone from the list at once: a second click would toggle reopen-tab shut halfway.
            this.closed = this.closed.filter((x) => x.tab !== c.tab);
            this.reopenClosed(cx, c.tab);
            cx.notify();
          })
          .child(h_flex().w(14).flex_none().justify_center().child(Icon("undo", { size: 12, color: k.dim })))
          .child(div().flex_1().min_w(0).truncate().text_size(TEXT.base).text_color(k.mutedFg).child(c.title))
          .child(div().max_w(84).truncate().text_size(TEXT.xs).text_color(k.dim).child(c.space))
          .child(div().flex_none().text_size(TEXT.xs).text_color(k.dim).child(c.chat ? "running" : dur(now - c.closed))),
      ),
      div().h(8),
    ];
  }

  /** The Needs you band:'''),
]
REOPEN = [
    ('import { KEY, asRecords } from "./closed-tabs.js";\n', f'''import {{ KEY, asRecords }} from "./closed-tabs.js";
// {MARK}: a closed agent resumes its own conversation.
import * as reopenPlan from "./plan.js";
import {{ withSession }} from "./closed.js";
'''),
    ('''    const records = [...await closedRecords(), ...asRecords(shared(KEY))];
''', '''    const sessions = await readTextFile(`${appHome()}/data/cockpit-sidebar/sessions.json`).then((t) => JSON.parse(t || "{}"), () => ({})).catch(() => ({}));
    const records = [...(await closedRecords()).map((r) => withSession(r, sessions, reopenPlan)), ...asRecords(shared(KEY))];
'''),
]

new_sidebar, new_reopen = edit(sidebar, SIDEBAR), edit(reopen, REOPEN)
# plan.js keeps no marker: the new line says it is done (a pin with its own fix has neither, and stops here).
new_plan = None if PLAN[0][1] in plan.read_text() else edit(plan, PLAN)
if new_plan is not None:
    plan.write_text(new_plan)
# The copies are refreshed every run (the reopen-tab patches before this one add Devin to plan.js).
shutil.copy(plan, app / "mods/cockpit/reopen-plan.js")
shutil.copy(here / "closed.js", app / "mods/cockpit/closed.js")
shutil.copy(here / "closed.js", app / "mods/reopen-tab/closed.js")
for path, text in ((sidebar, new_sidebar), (reopen, new_reopen)):
    if text is not None:
        path.write_text(text)
print("cockpit sidebar: already patched" if new_sidebar is None and new_reopen is None and new_plan is None else "cockpit sidebar: patched")
