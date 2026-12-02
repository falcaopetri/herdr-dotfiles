import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KEEP, FIND_MS, seeTab, dropTab, closeRecord, asRecords } from "./closed-tabs.js";

const space = (tabs, extra = {}) => ({ id: "sp1", name: "repo", active: true, tabs, ...extra });
const file = { id: "tb2", name: "nota.md", active: true };
const shell = { id: "tb1", name: "1", active: false };
const panes = [{ tab: "tb1", mod: undefined }, { tab: "tb2", mod: "file-editor" }];
const seen = { tab: "tb2", space: "sp1", where: "repo / nota.md", created: 100 };
const props = { folder: "/repo", file: "/repo/nota.md" };

test("a viewer takes the tab on screen when that tab holds one of its panes", () => {
  assert.deepEqual(seeTab(null, "file-editor", [space([shell, file])], panes, 100, 100), seen);
  assert.equal(seeTab(null, "markdown-pele", [space([shell, file])], panes, 100, 100), null);
  assert.equal(seeTab(null, "file-editor", [space([shell, file], { active: false })], panes, 100, 100), null);
});

test("a viewer that did not find its tab soon after starting does not take a later one", () => {
  assert.equal(seeTab(null, "file-editor", [space([file])], panes, 100, 101 + FIND_MS), null);
});

test("a found tab stays, with its latest name", () => {
  const other = { id: "tb3", name: "x", active: true };
  const renamed = seeTab(seen, "file-editor", [space([{ ...file, name: "notes", active: false }, other])], panes, 100, 1e9);
  assert.deepEqual(renamed, { ...seen, where: "repo / notes" });
  assert.equal(seeTab(seen, "file-editor", [space([other])], panes, 100, 1e9), seen);
});

test("a closing view leaves a record, unless the viewer closed the tab itself or never found it", () => {
  assert.deepEqual(closeRecord(undefined, seen, undefined, "file-editor", props, 200), [{ ...seen, mod: "file-editor", props, closed: 200 }]);
  assert.equal(closeRecord([], seen, dropTab(undefined, "tb2"), "file-editor", props, 200), null, "replaced preview");
  assert.equal(closeRecord([], null, [], "file-editor", props, 200), null, "tab never found");
});

test("records are bounded and a pane is recorded once", () => {
  let list = [];
  for (let i = 0; i < KEEP + 5; i++) list = closeRecord(list, { ...seen, tab: `tb${i + 10}` }, [], "file-editor", props, i);
  assert.equal(list.length, KEEP);
  const again = closeRecord(list, { ...seen, tab: list.at(-1).tab }, [], "file-editor", props, 999);
  assert.equal(again.length, KEEP);
  assert.equal(again.at(-1).closed, 999);
});

test("a record reads like a killed terminal of that tab, on this machine and another", () => {
  const [here, there] = asRecords([
    { ...seen, mod: "file-editor", props, closed: 200 },
    { tab: "vps/tb9", space: "vps/sp9", where: "w / t", created: 1, mod: "markdown-pele", props: { file: "/a.md" }, closed: 2 },
  ]);
  assert.deepEqual(here, { address: "file-tb2", state: "finished", reason: "killed", labels: { "herdr.tab": "tb2", "herdr.space": "sp1", where: "repo / nota.md" }, created_ms: 100, finished_ms: 200, argv: [], cwd: "/repo", view: { mod: "file-editor", props } });
  assert.equal(there.address, "vps/file-tb9");
  assert.deepEqual(there.labels, { "herdr.tab": "tb9", "herdr.space": "sp9", where: "w / t" });
  assert.equal(there.cwd, null);
});

test("markdown-pele's copy is the same file", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.equal(read("../../mods/markdown-pele/closed-tabs.js"), read("./closed-tabs.js"));
});
