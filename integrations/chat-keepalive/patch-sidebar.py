#!/usr/bin/env python3
"""agent-sidebar and herdr-chat's kept-alive hosts (see patch-keepalive.py). After cmd+w a chat session has no pane but its
host runs on, so its row stays. Two edits to the borrowed mod's main.js:
 - open(row): a row whose terminal is a herdr-chat host (labels herdr-chat.chat, role host) with no pane opens the chat tab again
   (tab.new {mod: "chat", props: {chat, provider, cwd}}, the same chat id: the view reattaches to the live host and its
   conversation), instead of the session-peek overlay or a bare terminal pane.
 - close(row) (the second click of the x): a Devin chat is archived by the session id the chat registry records
   (data/herdr-chat/chats/<chat>.json sessionFile), which is exact; no guess from the folder. A chat with no session yet (nothing to archive) is just closed.
   Before the kill the host terminal is labelled as a closed tab (herdr.tab, a fresh id), because cmd+w took the real label away
   (the park); reopen-tab lists a killed terminal only with herdr.tab and herdr.space, so without it cmd+shift+t could not undo the x.
Needs patch-close.py applied first (install.sh runs them in that order). Idempotent; exact anchors, nothing changes if one is gone.
Usage: patch-sidebar.py <app home>"""
import sys, pathlib

f = pathlib.Path(sys.argv[1]) / "mods/agent-sidebar/main.js"
s = f.read_text()
if "chat-keepalive" in s:
    print("chat keepalive sidebar: already patched"); sys.exit(0)

O_OLD = "  open(row) {\n    const action = openAction(row);\n"
O_NEW = '''  // herdr-dotfiles chat-keepalive: the host of a chat whose tab was closed runs on without a pane: open the chat again.
  chatHost(row) {
    const t = row && !row.inner ? terminals().find(x => x.address === row.address) : null;
    const chat = t?.labels?.["herdr-chat.chat"];
    if (!chat || t.labels?.["herdr-chat.role"] !== "host") return null;
    // The host's own argv names its provider and folder (the row's program key is the agent's, e.g. claude-code).
    const arg = name => { const i = (t.argv ?? []).indexOf(name); return i >= 0 ? t.argv[i + 1] : null; };
    return { chat, provider: arg("--provider") ?? row.program?.key ?? "claude", cwd: arg("--cwd") ?? row.cwd };
  }

  open(row) {
    const host = !row?.pane && this.chatHost(row);
    if (host && row.available !== false) { run("tab.new", { name: host.provider, mod: "chat", props: { chat: host.chat, provider: host.provider, ...(host.cwd ? { cwd: host.cwd } : {}) } }); return; }
    const action = openAction(row);
'''
C_OLD = '    if (row.inner || row.program?.key !== "devin" || !row.cwd) return finish();\n'
C_NEW = '''    // chat-keepalive: a Devin chat names its session in the chat registry.
    const host = this.chatHost(row);
    if (host?.provider === "devin") {
      const sh = `sid=$(jq -r '.sessionFile // empty' "$1/data/herdr-chat/chats/$2.json" 2>/dev/null); if [ -n "$sid" ]; then "$HOME/.local/bin/devin-archive" "$sid"; else exit 3; fi`;
      exec("sh", ["-c", sh, "sh", appHome(), host.chat]).then(r => { if (r.code === 0) finish(); else if (r.code === 3) finish(); else console.log(`archive: ${r.stderr}`); });
      return;
    }
    if (row.inner || row.program?.key !== "devin" || !row.cwd) return finish();
'''
K_OLD = '      run("terminal.kill", { terminal: row.terminal ?? row.address });\n'
K_NEW = '''      // chat-keepalive: a parked host has lost herdr.tab; give the kill a tab id so reopen-tab can list it (cmd+shift+t).
      const kill = () => run("terminal.kill", { terminal: row.terminal ?? row.address });
      const lost = this.chatHost(row) && !tab;
      if (lost) {
        const t = terminals().find(x => x.address === row.address);
        const space = t?.labels?.["herdr.space"] ?? focused()?.space;
        hc(["label", row.address, `herdr.tab=tbkeep${Date.now().toString(36)}`, ...(space ? [`herdr.space=${space}`] : [])]).then(kill, kill);
      } else kill();
'''
if s.count(O_OLD) != 1 or s.count(C_OLD) != 1 or s.count(K_OLD) != 1 or "// Ends the session:" not in s:
    sys.exit("patch-sidebar.py: anchor not found in %s (patch-close.py first?); nothing changed (update the patch)" % f)
f.write_text(s.replace(O_OLD, O_NEW).replace(C_OLD, C_NEW).replace(K_OLD, K_NEW))
print("chat keepalive sidebar: a parked chat row reopens its chat; a Devin chat is archived by its session id")
