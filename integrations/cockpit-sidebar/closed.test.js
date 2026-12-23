import test from "node:test";
import assert from "node:assert/strict";
import { noteSessions, noteClaude, withSession, closedRows, onScreen } from "./closed.js";

// The few plan.js functions closed.js takes, as reopen-tab has them for these records.
const plan = {
  chatOf: (r) => (r.argv.includes("serve") ? { chat: "c-1" } : null),
  start: (r) => ({ folder: r.cwd, argv: r.argv }),
  unwrap: (a) => (a[1] === "-lic" ? { shell: a.slice(0, 4), cmd: a.slice(4) } : { shell: null, cmd: a }),
  base: (p) => String(p ?? "").split("/").pop(),
};
const shell = ["/bin/zsh", "-lic", '"$@"; exec "$0" -li', "/bin/zsh"];
const rec = (cmd, over = {}) => ({ address: "t1", created_ms: 5, cwd: "/w/demo", argv: [...shell, ...cmd], ...over });
const saved = { t1: { session: "abcdef-123", created: 5 } };

test("noteSessions keeps local ids and returns the same object when nothing is new", () => {
  const text = JSON.stringify({ agents: { "app:t1": { session: "abcdef-123", created: 5 }, "w1-2": { session: "zzzzzz1", created: 1 }, "app:t2": { session: "no; rm", created: 1 } } });
  const one = noteSessions({}, text);
  assert.deepEqual(one, saved);
  assert.equal(noteSessions(one, text), one);
  assert.equal(noteSessions(one, "not json"), one);
});

test("claude resumes its own session, without the first message or other session flags", () => {
  const out = withSession(rec(["claude", "--model", "haiku", "--continue", "say hi"]), saved, plan);
  assert.deepEqual(out.argv, [...shell, "claude", "--model", "haiku", "--resume", "abcdef-123"]);
  assert.deepEqual(withSession(rec(["claude", "--resume", "old-one"]), saved, plan).argv.slice(4), ["claude", "--resume", "abcdef-123"]);
  assert.deepEqual(withSession(rec(["claude", "--resume=old-one"]), saved, plan).argv.slice(4), ["claude", "--resume", "abcdef-123"]);
});

test("codex and devin take their own resume form", () => {
  assert.deepEqual(withSession(rec(["codex"]), saved, plan).argv.slice(4), ["codex", "resume", "abcdef-123"]);
  assert.deepEqual(withSession(rec(["devin"]), saved, plan).argv.slice(4), ["devin", "-r", "abcdef-123"]);
});

test("left alone: another terminal at the same address, a shell, a chat host, no saved session", () => {
  for (const r of [rec(["claude"], { created_ms: 6 }), rec(["vim"]), rec(["x", "serve"]), rec(["claude"], { address: "t9" })]) assert.equal(withSession(r, saved, plan), r);
});

test("closedRows lists only tabs that held an agent", () => {
  const tabs = [
    { tab: "tb1", where: "demo / alpha", closed: 2, terminals: [rec(["claude"])] },
    { tab: "tb2", where: "demo / sh", closed: 1, terminals: [rec(["vim"])] },
    { tab: "tb3", where: "demo / 2", closed: 1, terminals: [rec(["codex"], { title: "Fix it" })] },
  ];
  assert.deepEqual(closedRows(tabs, plan).map((r) => [r.tab, r.title, r.space]), [["tb1", "alpha", "demo"], ["tb3", "Fix it", "demo"]]);
  assert.equal(closedRows(tabs, plan, 1).length, 1);
});

test("onScreen: the focused terminal, or a chat pane's host", () => {
  const host = (address, tab, state = "live") => ({ address, state, labels: { "herdr-chat.role": "host", "herdr.tab": tab } });
  const panes = [{ pane: "p1", mod: "chat" }, { pane: "p2", mod: "files" }];
  const terminals = [host("t1", "tb1"), host("t2", "tb2"), host("t3", "tb1", "finished")];
  assert.deepEqual([...onScreen({ terminal: "t9", pane: "p1", tab: "tb1" }, panes, terminals)], ["t9"]);
  assert.deepEqual([...onScreen({ terminal: null, pane: "p1", tab: "tb1" }, panes, terminals)], ["t1"]);
  assert.equal(onScreen({ terminal: null, pane: "p2", tab: "tb1" }, panes, terminals).size, 0);
  assert.equal(onScreen(null, panes, terminals).size, 0);
});

test("noteClaude maps a claude session to the terminal whose shell it runs under", () => {
  const live = [{ address: "t1", pid: 100, created_ms: 5 }, { address: "t2", pid: 200, created_ms: 7 }];
  assert.deepEqual(noteClaude({}, "101 100 abcdef-123\n999 1 zzzzzz-999\n", live), saved);
  assert.deepEqual(noteClaude({}, "200 1 abcdef-456", live), { t2: { session: "abcdef-456", created: 7 } });
  assert.equal(noteClaude(saved, "101 100 abcdef-123", live), saved);
});
