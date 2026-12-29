import test from "node:test";
import assert from "node:assert/strict";
import { addClosed, chatPlan, dropChat, headless, noteOpen, sweep, withRecent, KEEP } from "./closed.js";

const claude = (id, extra = {}) => ({ agent: "claude", id, path: `/h/.claude/projects/p/${id}.jsonl`, cwd: "/w", ...extra });
const devin = (id) => ({ agent: "devin", id, path: `devin:${id}`, cwd: "/w" });

test("ledger: newest first, one entry per chat, nothing without a session", () => {
  let l = addClosed([], { chat: "a", session: "s1" }, 1);
  l = addClosed(l, { chat: "b", session: "s2" }, 2);
  l = addClosed(l, { chat: "a", session: "s3" }, 3);
  assert.deepEqual(l.map((r) => [r.chat, r.session, r.closed]), [["a", "s3", 3], ["b", "s2", 2]]);
  assert.equal(addClosed(l, { chat: "c", session: null }, 4), l);
  assert.deepEqual(dropChat(l, "a").map((r) => r.chat), ["b"]);
  let big = [];
  for (let i = 0; i < KEEP + 5; i++) big = addClosed(big, { chat: `c${i}`, session: "s" }, i);
  assert.equal(big.length, KEEP);
});

test("recently closed: closing order on top, open chats left out, no duplicates", () => {
  const rows = [claude("one"), claude("two"), devin("puck"), claude("three")];
  const ledger = [
    { chat: "c3", session: "/w/puck", closed: 30 }, // herdr-chat's resolved Devin ref
    { chat: "c2", session: rows[0].path, closed: 20 },
    { chat: "open", session: rows[1].path, closed: 10 },
    { chat: "gone", session: "/nowhere.jsonl", closed: 5 },
  ];
  const r = withRecent(rows, ledger, new Set(["open"]));
  assert.equal(r.recent, 2);
  assert.deepEqual(r.rows.map((s) => [s.id, s.closed]), [["puck", 30], ["one", 20], ["two", undefined], ["three", undefined]]);
  assert.equal(withRecent(rows, ledger, new Set(), 1).recent, 1);
});

test("headless: only SDK runs that are no chat's and are temporary or unanswered", () => {
  const s = claude("x", { sdk: true, replied: true });
  assert.equal(headless(s, []), false); // herdr-chat's own chats are SDK runs
  assert.equal(headless({ ...s, cwd: "/private/tmp/a" }, []), true);
  assert.equal(headless({ ...s, cwd: "/private/tmp/a" }, [s.path]), false);
  assert.equal(headless({ ...s, replied: false }, []), true);
  assert.equal(headless({ ...s, sdk: false, replied: false, cwd: "/tmp" }, []), false);
});

test("chat plan: select the open tab, else reuse its chat, else a new one on the session", () => {
  const s = devin("puck");
  const chats = [{ chat: "old", provider: "devin", sessionFile: "puck", startedAt: 1 }, { chat: "new", provider: "devin", sessionFile: "/w/puck", startedAt: 2 }];
  assert.deepEqual(chatPlan(s, chats, new Map([["old", "tb1"]]), "c-1"), { tab: "tb1" });
  assert.deepEqual(chatPlan(s, chats, new Map(), "c-1"), { chat: "new" });
  assert.deepEqual(chatPlan(s, [], new Map(), "c-1"), { chat: "c-1", session: "puck" });
  const c = claude("y");
  assert.deepEqual(chatPlan(c, chats, new Map(), "c-2"), { chat: "c-2", session: c.path });
});

test("a chat whose tab is gone is noted as closed, even without its view's close()", () => {
  const n = noteOpen({}, [{ chat: "a", session: "s", closed: 1 }], { chat: "a", tab: "t1", provider: "claude", session: "s" });
  assert.deepEqual(n.ledger, []);
  assert.equal(noteOpen(n.open, n.ledger, { chat: "a", tab: "t1", session: "s" }), null);
  assert.equal(sweep(n.open, new Set(["t1"]), [], 5), null);
  const s = sweep(n.open, new Set(["t2"]), [], 5);
  assert.deepEqual([s.open, s.ledger.map((r) => [r.chat, r.session, r.closed])], [{}, [["a", "s", 5]]]);
  assert.equal(sweep(n.open, new Set(), [{ chat: "a", session: "s", closed: 3 }], 5).ledger[0].closed, 3);
});
