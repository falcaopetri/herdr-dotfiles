import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// An app home with the installed wrapper and, in chat.orig, a stand-in for Shepherdr's script that echoes its input.
function run(t, env, { orig = true } = {}) {
  const app = mkdtempSync(join(tmpdir(), "ask-hook-"));
  t.after(() => rmSync(app, { recursive: true, force: true }));
  mkdirSync(join(app, "mods/chat"), { recursive: true });
  mkdirSync(join(app, "mods/chat.orig"), { recursive: true });
  copyFileSync(new URL("./ask-hook.sh", import.meta.url), join(app, "mods/chat/ask-hook.sh"));
  if (orig) writeFileSync(join(app, "mods/chat.orig/ask-hook.sh"), "printf 'orig:'; cat\n");
  return spawnSync("sh", [join(app, "mods/chat/ask-hook.sh")], { input: "request", encoding: "utf8", env: { PATH: process.env.PATH, ...env } });
}

test("a terminal agent's request goes to Shepherdr's script, input and all", (t) => {
  const r = run(t, { HC_TERMINAL_ID: "t1" });
  assert.deepEqual([r.status, r.stdout], [0, "orig:request"]);
});

test("a herdr-chat chat's agent is left to herdr-chat's own card", (t) => {
  const r = run(t, { HC_TERMINAL_ID: "t1", HERDR_CHAT_HOST: "1" });
  assert.deepEqual([r.status, r.stdout], [0, ""]);
});

test("a task worker's chain still gets its card", (t) => {
  const r = run(t, { HC_TERMINAL_ID: "t1", HERDR_CHAT_HOST: "1", HERDR_ASK_CHAINED: "1" });
  assert.equal(r.stdout, "orig:request");
});

test("a Devin agent's approval is left to Devin's own prompt, even for a task worker's chain", (t) => {
  const r = run(t, { HC_TERMINAL_ID: "t1", DEVIN_PROJECT_DIR: "/work", HERDR_ASK_CHAINED: "1" });
  assert.deepEqual([r.status, r.stdout], [0, ""]);
});

test("without Shepherdr's script there is no decision and no error", (t) => {
  const r = run(t, { HC_TERMINAL_ID: "t1" }, { orig: false });
  assert.deepEqual([r.status, r.stdout, r.stderr], [0, "", ""]);
});
