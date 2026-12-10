import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// An app home whose chat hook answers `card` (a Claude-style decision, or "" for no answer); herdrChat adds the mod
// that marks herdr-chat as installed. herdr-ask.sh runs from a temp copy beside a stub herdr-status.sh that logs its
// arguments, so the test sees the status it sends (and the real status script never runs).
function run(t, { herdrChat, card = '{"hookSpecificOutput":{"decision":{"behavior":"allow"}}}' }) {
  const dir = mkdtempSync(join(tmpdir(), "devin-ask-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const app = join(dir, "app");
  mkdirSync(join(app, "mods/chat"), { recursive: true });
  writeFileSync(join(app, "mods/chat/ask-hook.sh"), card ? `echo '${card}'\n` : "exit 0\n");
  if (herdrChat) {
    mkdirSync(join(app, "mods/new-chat"), { recursive: true });
    writeFileSync(join(app, "mods/new-chat/mod.json"), "{}");
  }
  const log = join(dir, "status.log");
  copyFileSync(fileURLToPath(new URL("./herdr-ask.sh", import.meta.url)), join(dir, "herdr-ask.sh"));
  writeFileSync(join(dir, "herdr-status.sh"), `#!/bin/sh\necho "$1" >> "${log}"\n`);
  const r = spawnSync("sh", [join(dir, "herdr-ask.sh")], {
    input: "{}",
    encoding: "utf8",
    env: { PATH: process.env.PATH, HERDR_APP_HOME: app },
  });
  const statuses = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean) : [];
  return { ...r, statuses };
}

test("with Shepherdr's chat, the card's answer reaches Devin", (t) => {
  const r = run(t, { herdrChat: false });
  assert.deepEqual([r.status, r.stdout.trim()], [0, '{"decision":"approve"}']);
});

test("a decided card sends the worker back to working at once (ticket 31)", (t) => {
  const r = run(t, { herdrChat: false });
  assert.deepEqual(r.statuses, ["working"]);
});

test("a denial is also a decision: working again, and Devin gets the block", (t) => {
  const card = '{"hookSpecificOutput":{"decision":{"behavior":"deny","message":"no"}}}';
  const r = run(t, { herdrChat: false, card });
  assert.deepEqual([r.stdout.trim(), r.statuses], ['{"decision":"block","reason":"no"}', ["working"]]);
});

test("no card answer: nothing is decided, so the worker stays blocked and Devin asks in the terminal", (t) => {
  const r = run(t, { herdrChat: false, card: "" });
  assert.deepEqual([r.status, r.stdout, r.statuses], [0, "", []]);
});

test("with herdr-chat there is no Devin card, so nothing waits and Devin asks in the terminal", (t) => {
  const r = run(t, { herdrChat: true });
  assert.deepEqual([r.status, r.stdout, r.statuses], [0, "", []]);
});
