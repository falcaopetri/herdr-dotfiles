import { test } from "node:test";
import assert from "node:assert/strict";
import { build, keysFor } from "./build.js";

const block = (id, mod) => ({ id, type: "block", content: { mod } });
const cockpit = { id: "root", type: "row", titlebar: "none", link_handlers: ["cockpit"], floating: [block("queue", "cockpit")], children: [
  block("sidebar-footer", "workspace-chrome"), { id: "main-area", type: "column", children: [
    { id: "topbar", type: "row", children: [block("tabs", "tabs")] },
    { id: "center", type: "stack", padding: 8, children: [
      { id: "work", type: "row", children: [block("view", "x"), { id: "panel", type: "row", hidden: true, children: [
        { id: "panel-body", type: "stack", active: "show", children: ["show", "files", "project-files", "project-changes"].map((i) => block(i, i)) }] }] }] }] }] };
const shepherdr = { id: "root", type: "row", children: [{ ...block("sidebar-footer", "workspace-chrome-shepherdr"), size: { px: 97 } }, block("toasts", "toasts"),
  block("tasks", "tasks"), block("artifacts", "artifacts")] };
const ids = (n) => [n.id, ...[...(n.children ?? []), ...(n.floating ?? [])].flatMap(ids)];
const find = (n, id) => (n.id === id ? n : [...(n.children ?? []), ...(n.floating ?? [])].map((c) => find(c, id)).find(Boolean));

test("cockpit with Shepherdr's tab bar, Tasks, Artifacts and file editor", () => {
  const before = JSON.stringify(cockpit);
  const out = build(cockpit, shepherdr, "file-explorer");
  assert.equal(JSON.stringify(cockpit), before);
  assert.deepEqual(find(out, "tabs").content, { mod: "tabs-tasks" });
  assert.deepEqual(find(out, "sidebar-footer").content, { mod: "workspace-chrome-shepherdr" });
  assert.deepEqual(find(out, "files").content, { mod: "file-explorer" });
  assert.deepEqual(find(out, "panel-body").children.map((c) => c.id), ["show", "files", "tasks", "artifacts"]);
  assert.deepEqual(find(out, "main-body").children.map((c) => c.id), ["center", "panel"]);
  assert.equal(ids(find(out, "work")).includes("panel"), false);
  assert.deepEqual(find(out, "root").floating.map((c) => c.id), ["queue", "toasts"]);
  assert.deepEqual(out.link_handlers, ["cockpit", "editor-links"]);
  assert.equal(out.titlebar, "none");
  assert.equal(find(out, "root").titlebar, undefined);
  assert.equal(out.cloned_from.name, "cockpit");
});

test("a layout without an expected node stops the build", () => {
  assert.throws(() => build({ id: "root", type: "row", children: [] }, shepherdr, "file-editor"), /tabs: 0 nodes/);
});

test("keys: cockpit's, the tab bar's and mine", () => {
  const live = { "layout:cockpit": { "cmd-j": "cockpit.next-waiting" }, "layout:shepherdr": { f2: "tabs-tasks.rename-tab", "cmd-n": "agent-sidebar.new" } };
  assert.deepEqual(keysFor(live, { "layout:cockpit-tasks": { "cmd-y": "x" } }),
    { "cmd-j": "cockpit.next-waiting", f2: "tabs-tasks.rename-tab", "cmd-y": "x" });
});
