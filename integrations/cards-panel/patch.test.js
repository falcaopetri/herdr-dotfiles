import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const patch = fileURLToPath(new URL("patch.py", import.meta.url));
const block = (id) => ({ id, type: "block" });
const node = (id, type, ...children) => ({ id, type, children });

test("docks the panel in panel-body and the watcher where it always shows, once", () => {
  const app = mkdtempSync(join(tmpdir(), "cards-layout-"));
  mkdirSync(join(app, "layouts"));
  const file = join(app, "layouts", "cockpit.json");
  const panel = node("panel", "row", node("panel-body", "stack", block("show")));
  writeFileSync(file, JSON.stringify(node("root", "row", node("main-area", "column", node("center", "stack", node("work", "row", panel))))));
  const run = () => execFileSync("python3", ["-I", patch, app], { encoding: "utf8" });
  run();
  const after = readFileSync(file, "utf8");
  const area = JSON.parse(after).children[0];
  assert.deepEqual(area.children.map((c) => c.id), ["center", "cards-watch"]);
  assert.deepEqual(area.children[0].children[0].children[0].children[0].children.map((c) => c.id), ["show", "cards"]);
  assert.match(run(), /already patched/);
  assert.equal(readFileSync(file, "utf8"), after);
});

test("shepherdr-files: the watcher goes in the outer frame column, outside the panel", () => {
  const app = mkdtempSync(join(tmpdir(), "cards-layout-"));
  mkdirSync(join(app, "layouts"));
  const file = join(app, "layouts", "shepherdr-files.json");
  writeFileSync(file, JSON.stringify(node("frame", "column", node("body", "row", node("panel-body", "stack", block("files"))))));
  execFileSync("python3", ["-I", patch, app]);
  const frame = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(frame.children.map((c) => c.id), ["body", "cards-watch"]);
  assert.deepEqual(frame.children[0].children[0].children.map((c) => c.id), ["files", "cards"]);
});
