import { test } from "node:test";
import assert from "node:assert/strict";
import { dropSide, mergeTabs } from "./merge.js";

const block = (id, content, extra) => ({ id, type: "block", content, ...extra });
const doc = () => ({ spaces: [{ id: "sp1", tabs: [
  { id: "tbA", name: "a", root: { id: "tbA", type: "row", children: [block("p1", { terminal: "t1" })] } },
  { id: "tbB", name: "b", root: { id: "tbB", type: "row", children: [
    block("p2", { mod: "chat", props: { chat: "c" } }, { size: { weight: 3 } }), block("p3", { terminal: "t3" }, { hidden: true })] } },
] }, { id: "sp2", tabs: [{ id: "tbC", root: { id: "tbC", type: "row", children: [block("p4", { terminal: "t4" })] } }] }] });
const newId = () => { let n = 0; return () => `s${++n}`; };
const merge = (from, into, side) => mergeTabs(doc(), { from, into, side, newId: newId() });

test("moves the whole tab beside the other one, keeping pane ids and hidden hosts", () => {
  const { doc: d, terminals, mods, space } = merge("tbB", "tbA", "right");
  assert.deepEqual(mods, ["chat"]);
  assert.equal(space, "sp1");
  assert.deepEqual(terminals, ["t3"]);
  assert.deepEqual(d.spaces[0].tabs.map((t) => t.id), ["tbA"]);
  const root = d.spaces[0].tabs[0].root;
  assert.deepEqual([root.id, root.type, root.children.map((c) => c.id)], ["tbA", "row", ["p1", "s2"]]);
  assert.deepEqual(root.children[1].children.map((c) => [c.id, c.hidden ?? false]), [["p2", false], ["p3", true]]);
});

test("side picks the direction and the order", () => {
  for (const [side, type, first] of [["left", "row", "s2"], ["up", "column", "s2"], ["down", "column", "p1"]]) {
    const root = merge("tbB", "tbA", side).doc.spaces[0].tabs[0].root;
    assert.deepEqual([root.type, root.children[0].id], [type, first], side);
  }
});

test("refuses the same tab, another space and unknown tabs, and leaves the input alone", () => {
  assert.equal(merge("tbA", "tbA", "right"), null);
  assert.equal(merge("tbC", "tbA", "right"), null);
  assert.equal(merge("nope", "tbA", "right"), null);
  const d = doc();
  mergeTabs(d, { from: "tbB", into: "tbA", side: "right", newId: newId() });
  assert.deepEqual(d, doc());
});

test("drop side is the nearest edge, null outside", () => {
  const r = { x: 100, y: 40, width: 1000, height: 600 };
  assert.equal(dropSide(1050, 300, r), "right");
  assert.equal(dropSide(150, 300, r), "left");
  assert.equal(dropSide(600, 60, r), "up");
  assert.equal(dropSide(600, 620, r), "down");
  assert.equal(dropSide(600, 20, r), null);
  assert.equal(dropSide(50, 300, r), null);
});
