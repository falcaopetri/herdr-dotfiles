import test from "node:test";
import assert from "node:assert/strict";
import { cutGoal, resolveTitle, goalOfTab, claimGoals } from "./goal.js";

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
