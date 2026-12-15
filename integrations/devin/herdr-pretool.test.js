import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// herdr-pretool.sh runs from a temp copy beside a stub herdr-status.sh that logs its argument,
// so the test sees the status the hook reports (and the real status script never runs).
function run(t, input) {
  const dir = mkdtempSync(join(tmpdir(), "devin-pretool-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const log = join(dir, "status.log");
  copyFileSync(fileURLToPath(new URL("./herdr-pretool.sh", import.meta.url)), join(dir, "herdr-pretool.sh"));
  writeFileSync(join(dir, "herdr-status.sh"), `#!/bin/sh\necho "$1" >> "${log}"\n`);
  const r = spawnSync("sh", [join(dir, "herdr-pretool.sh")], { input, encoding: "utf8" });
  const statuses = readFileSync(log, "utf8").trim().split("\n").filter(Boolean);
  return { ...r, statuses };
}

test("ask_user_question reports blocked: the worker waits on the person (HD-30)", (t) => {
  const r = run(t, '{"hook_event_name":"PreToolUse","tool_name":"ask_user_question","tool_input":{"questions":[]}}');
  assert.deepEqual([r.status, r.statuses], [0, ["blocked"]]);
});

test("any other tool reports working", (t) => {
  const r = run(t, '{"tool_name":"exec","tool_input":{"command":"ls"}}');
  assert.deepEqual([r.status, r.statuses], [0, ["working"]]);
});

test("spacing in the JSON still finds tool_name", (t) => {
  const r = run(t, '{ "tool_name" :  "ask_user_question" }');
  assert.deepEqual(r.statuses, ["blocked"]);
});

test("no tool_name (empty or foreign input) reports working", (t) => {
  for (const input of ["", "not json", '{"tool_input":{}}']) {
    const r = run(t, input);
    assert.deepEqual([r.status, r.statuses], [0, ["working"]]);
  }
});
