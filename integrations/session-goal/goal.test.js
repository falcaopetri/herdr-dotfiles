import test from "node:test";
import assert from "node:assert/strict";
import { cutGoal, resolveTitle, goalKey, goalFor, editGoal, goalOfTab, namedByGoal, claimGoals } from "./goal.js";

test("cutGoal keeps one line and cuts at 40", () => {
  assert.equal(cutGoal("  Revisar\n PR  #12 "), "Revisar PR #12");
  const cut = cutGoal("x".repeat(60));
  assert.equal(cut.length, 40);
  assert.ok(cut.endsWith("…"));
});

test("resolveTitle: manual, then goal (conversation title as subtitle), then the automatic title", () => {
  assert.deepEqual(resolveTitle({ manual: "mine", goal: "g", auto: "a", conversation: "c" }), { title: "mine", subtitle: "", source: "manual" });
  assert.deepEqual(resolveTitle({ goal: "g", auto: "a", conversation: "c" }), { title: "g", subtitle: "c", source: "goal" });
  assert.deepEqual(resolveTitle({ goal: "g", conversation: "g" }), { title: "g", subtitle: "", source: "goal" });
  assert.deepEqual(resolveTitle({ goal: "  ", auto: "a", conversation: "c" }), { title: "a", subtitle: "", source: "auto" });
});

test("tab and sidebar agree: same inputs, same title", () => {
  const input = { goal: "Revisar o PR do carrinho com muita calma e atenção", conversation: "Fix cart" };
  assert.equal(resolveTitle(input).title, resolveTitle({ ...input, auto: "other" }).title);
});

test("goalOfTab reads the goal of the terminal in the tab", () => {
  const panes = [{ tab: "t1", terminal: "a" }, { tab: "t2", terminal: "b" }, { tab: "t2" }];
  assert.equal(goalOfTab(panes, { b: "B" }, "t2"), "B");
  assert.equal(goalOfTab(panes, { b: "B" }, "t1"), "");
});

test("claimGoals gives a pending goal to the new agent terminal in that folder, once", () => {
  const term = (address, cwd, created_ms, agent = true) => ({ address, state: "live", cwd, created_ms, program: { agent } });
  const pending = [{ cwd: "/p", goal: "G", at: 10000 }];
  assert.equal(claimGoals(pending, {}, [term("old", "/p", 1000)], 11000), null);
  assert.equal(claimGoals(pending, {}, [term("sh", "/p", 10500, false)], 11000), null);
  const r = claimGoals(pending, {}, [term("old", "/p", 1000), term("new", "/p", 10500)], 11000);
  assert.deepEqual(r, { goals: { new: "G" }, pending: [] });
  assert.deepEqual(claimGoals(pending, {}, [], 10000 + 130000), { goals: {}, pending: [] });
});

const opened = (address, goal) => ({ address, labels: { "herdr-chat.goal": goal } });

test("a chat opened on a goal has it until one is set or cleared here", () => {
  const t = opened("a", "Revisar PR #12");
  assert.equal(goalFor({}, "a", t), "Revisar PR #12");
  assert.equal(goalFor(undefined, "a", t), "Revisar PR #12");
  assert.equal(goalFor({ a: "mine" }, "a", t), "mine");
  assert.equal(goalFor({ a: "" }, "a", t), "");
  assert.equal(goalFor({}, "b", { address: "b" }), "");
  assert.equal(goalOfTab([{ tab: "t1" }, { tab: "t1", terminal: "a" }], {}, "t1", [t]), "Revisar PR #12");
});

test("editGoal: clearing the goal a chat was opened on keeps it gone; any other cleared goal is dropped", () => {
  assert.deepEqual(editGoal({}, "a", "", opened("a", "G")), { a: "" });
  assert.deepEqual(editGoal({ a: "x", b: "B" }, "a", "", { address: "a" }), { b: "B" });
  assert.deepEqual(editGoal(undefined, "a", "new", opened("a", "G")), { a: "new" });
});

test("namedByGoal: the goal a tab was opened on, whole or cut by the caller, is nobody's manual name", () => {
  const goal = "Revisar o PR do carrinho com muita calma e atenção";
  const panes = [{ tab: "t1", terminal: "a" }], terminals = [opened("a", goal)];
  for (const name of [goal, goal.slice(0, 39) + "…", cutGoal(goal), cutGoal(goal, 32)])
    assert.equal(namedByGoal(name, panes, terminals, "t1"), true, name);
  for (const name of ["carrinho", "Revisar o…", "Revisar o PR do carrinho", cutGoal("Outra coisa bem comprida que digitei à mão aqui")])
    assert.equal(namedByGoal(name, panes, terminals, "t1"), false, name);
  assert.equal(namedByGoal(goal, panes, [{ address: "a" }], "t1"), false);
});

test("claimGoals leaves alone a chat opened on a goal, and one whose goal was cleared", () => {
  const term = (address, labels) => ({ address, state: "live", cwd: "/p", created_ms: 10500, program: { agent: true }, labels });
  const pending = [{ cwd: "/p", goal: "G", at: 10000 }];
  assert.equal(claimGoals(pending, {}, [term("plate", { "herdr-chat.goal": "P" })], 11000), null);
  assert.equal(claimGoals(pending, { x: "" }, [term("x")], 11000), null);
});

const host = (address, chat, labels = {}) => ({ address, state: "live", cwd: "/p", created_ms: 10500, program: { agent: true },
  labels: { "herdr-chat.chat": chat, "herdr-chat.role": "host", ...labels } });

test("a chat's goal, set or cleared here, follows it to a new host terminal", () => {
  const before = host("a", "c-1", { "herdr-chat.goal": "G" }), after = host("b", "c-1", { "herdr-chat.goal": "G" });
  const edited = editGoal({}, "a", "mine", before);
  assert.deepEqual(edited, { "chat:c-1": "mine" });
  assert.equal(goalFor(edited, "b", after), "mine");
  assert.equal(goalFor(editGoal(edited, "b", "", after), "c", host("c", "c-1", { "herdr-chat.goal": "G" })), "");
  const plain = editGoal({}, "a", "set later", host("a", "c-2"));
  assert.equal(goalFor(plain, "b", host("b", "c-2")), "set later");
  assert.deepEqual(editGoal(plain, "b", "", host("b", "c-2")), {});
});

test("goals by address: still read for a chat without an opened goal, never over an opened one, moved on edit", () => {
  const goals = { a: "older" };
  assert.equal(goalFor(goals, "a", host("a", "c-1")), "older");
  assert.equal(goalFor(goals, "a", host("a", "c-1", { "herdr-chat.goal": "G" })), "G");
  assert.deepEqual(editGoal(goals, "a", "new", host("a", "c-1")), { "chat:c-1": "new" });
  assert.deepEqual(editGoal(goals, "a", "", host("a", "c-1")), {});
});

test("goalKey: a sub-agent's terminal or any other one keeps its own address", () => {
  assert.equal(goalKey("a", host("a", "c-1", { "herdr-chat.role": "subagent" })), "a");
  assert.equal(goalKey("a", { address: "a" }), "a");
  assert.equal(goalKey("a", undefined), "a");
});

test("claimGoals gives a chat's pending goal to the chat", () => {
  const pending = [{ cwd: "/p", goal: "G", at: 10000 }];
  assert.deepEqual(claimGoals(pending, {}, [host("a", "c-1")], 11000), { goals: { "chat:c-1": "G" }, pending: [] });
  assert.equal(claimGoals(pending, { "chat:c-1": "" }, [host("a", "c-1")], 11000), null);
});
