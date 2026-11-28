// Node module-loader hook, registered by keepalive.mjs. It rewrites herdr-chat's host/panewatch.ts as it is loaded (the clone is
// never edited): when the chat's pane has left the layout, the host still closes its own hidden pane (and the tab with it),
// but no longer exits. The terminal is kept by the core (`hc run --keep`), so the session runs on, parked, and its row stays in
// the sidebar. The watch re-arms when a chat view for the chat is back in the layout (clicking the row, cmd+shift+t).
// Anchored: if the text is not found the host is left exactly as it is (the old behavior: it exits with its pane).
export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  if (!/\/host\/panewatch\.(ts|js)$/.test(url) || r.source == null) return r;
  let s = String(r.source);
  const A = "if (!this.armed) return;\n    this.stop();\n";
  const B = "    this.o.onGone();\n  }\n}";
  const C = /const \[cmd, args\] = w\.host\?\.alone\n\s+\? \["tab\.close", \{ id: w\.host\.tab, confirmed: true \}\]\n\s+: \["pane\.close", \{ pane: w\.host\?\.pane \}\];/;
  const D = "await appDo(this.o.appHome, cmd, args);";
  if (s.split(A).length !== 2 || s.split(B).length !== 2 || !C.test(s) || s.split(D).length !== 2) {
    process.stderr.write("herdr-dotfiles chat-keepalive: panewatch anchors not found; the host exits with its pane\n");
    return r;
  }
  s = s.replace(A, "if (!this.armed) return;\n    this.armed = false; // chat-keepalive: stay alive, parked\n")
    .replace(B, "  }\n}")
    // tab.close and pane.close end the terminal; terminal.park takes its pane away and leaves it running.
    .replace(C, 'const [cmd, args] = ["terminal.park", { terminal: this.o.terminal }];')
    // park turns the core's keep off, and a terminal without a pane or keep is reaped: turn it on again.
    .replace(D, D + ' await new Promise<void>((done) => execFile(this.o.hc, ["keep", this.o.terminal], () => done()));');
  return { ...r, source: s };
}
