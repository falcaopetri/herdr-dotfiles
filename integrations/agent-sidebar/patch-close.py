#!/usr/bin/env python3
"""The second click of a session row's Close (the first turns the x into "Close") ends the session on purpose in the borrowed
agent-sidebar mod: a Devin session is archived first (like Devin Desktop; ~/.local/bin/devin-archive from integrations/devin, run on
the live session that holds the row's folder, newest first, by session_locks), then its process is killed and its tab closed (only
when the session is alone in the tab; otherwise just its pane), and the row goes. If devin-archive fails nothing is closed; a Devin
session with nothing to archive (no message yet) is just closed. Claude Code and the rest have nothing to archive. cmd+w is unchanged
(it parks). Replaces the old hover Archive button.
Re-applied by install.sh; idempotent; exact anchor, and it changes nothing if it is gone (fix it after a pin bump).
Usage: patch-close.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar/main.js"
s = f.read_text()
if "// Ends the session:" in s:
    print("agent-sidebar: Close already ends sessions"); sys.exit(0)

OLD = '''  close(row) {
    const action = closeAction(row);
    if (!action) return;
    this.leaving.set(row.address, Date.now());
    run(action.name, action.args);
  }
'''
NEW = r'''  // Ends the session: Devin is archived first, then the process is killed and the tab (or just the pane) closed.
  close(row) {
    const action = closeAction(row);
    if (!action) return;
    const finish = () => {
      const pane = panes().find(p => p.pane === row.pane);
      const tab = pane?.tab ?? agents().find(a => a.address === row.address)?.tab;
      this.leaving.set(row.address, Date.now());
      run("terminal.kill", { terminal: row.terminal ?? row.address });
      if (tab && panes().filter(p => p.tab === tab).length <= 1) run("tab.close", { id: tab });
      else if (row.pane) run("pane.close", { pane: row.pane });
    };
    if (row.inner || row.program?.key !== "devin" || !row.cwd) return finish();
    const cwd = row.cwd.replace(/'/g, "''");
    // The live Devin whose process sits in the row's folder (session_locks has pid per session), else the live session the
    // database lists for it. A session with no message yet is in neither list: nothing to archive, the row is just closed.
    const script = `d="$HOME/.local/share/devin/cli"; sid=""; for l in "$d"/session_locks/*.lock; do pid=$(cat "$l" 2>/dev/null); kill -0 "$pid" 2>/dev/null || continue; c=$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'); if [ "$c" = "$1" ]; then sid=$(basename "$l" .lock); break; fi; done; [ -n "$sid" ] || sid=$(sqlite3 -readonly "$d/sessions.db" "select id from sessions where working_directory='${cwd}' order by last_activity_at desc limit 25" | while read -r id; do pid=$(cat "$d/session_locks/$id.lock" 2>/dev/null) && kill -0 "$pid" 2>/dev/null && echo "$id" && break; done); [ -n "$sid" ] || { echo "nothing to archive" >&2; exit 0; }; "$HOME/.local/bin/devin-archive" "$sid"`;
    exec("sh", ["-c", script, "sh", row.cwd]).then(r => { if (r.code === 0) finish(); else console.log(`archive: ${r.stderr}`); });
  }
'''
if s.count(OLD) != 1:
    sys.exit("patch-close.py: anchor not found in %s; nothing changed (update the patch)" % f)
f.write_text(s.replace(OLD, NEW))
print("agent-sidebar: Close ends the session (Devin: archived first)")
