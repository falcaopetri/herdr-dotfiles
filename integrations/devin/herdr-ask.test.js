import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// An app home whose chat hook answers `card` (a Claude-style decision, or "" for no answer); herdrChat adds the mod
// that marks herdr-chat as installed, noHook leaves the chat's ask-hook.sh out. herdr-ask.sh runs from a temp copy
// beside a stub herdr-status.sh that logs its arguments and a stub herdr-watch.sh, so the test sees the status it
// sends and whether the terminal-prompt watcher started (the real scripts never run). The watcher spawn is seen
// through the nonce mark file herdr-ask.sh writes synchronously in DEVIN_CONFIG_HOME.
function run(t, { herdrChat, card = '{"hookSpecificOutput":{"decision":{"behavior":"allow"}}}', noHook = false, terminal = "t1" }) {
  const dir = mkdtempSync(join(tmpdir(), "devin-ask-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const app = join(dir, "app");
  mkdirSync(join(app, "mods/chat"), { recursive: true });
  if (!noHook) writeFileSync(join(app, "mods/chat/ask-hook.sh"), card ? `echo '${card}'\n` : "exit 0\n");
  if (herdrChat) {
    mkdirSync(join(app, "mods/new-chat"), { recursive: true });
    writeFileSync(join(app, "mods/new-chat/mod.json"), "{}");
  }
  const log = join(dir, "status.log");
  const devin = join(dir, "devin");
  copyFileSync(fileURLToPath(new URL("./herdr-ask.sh", import.meta.url)), join(dir, "herdr-ask.sh"));
  writeFileSync(join(dir, "herdr-status.sh"), `#!/bin/sh\necho "$1" >> "${log}"\n`);
  writeFileSync(join(dir, "herdr-watch.sh"), "#!/bin/sh\nexit 0\n");
  const r = spawnSync("sh", [join(dir, "herdr-ask.sh")], {
    input: "{}",
    encoding: "utf8",
    env: { PATH: process.env.PATH, HERDR_APP_HOME: app, DEVIN_CONFIG_HOME: devin, ...(terminal ? { HC_TERMINAL_ID: terminal } : {}) },
  });
  const statuses = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean) : [];
  const marks = existsSync(devin) ? readdirSync(devin).filter((f) => f.startsWith(".herdr-watch")) : [];
  return { ...r, statuses, marks };
}

test("with Shepherdr's chat, the card's answer reaches Devin", (t) => {
  const r = run(t, { herdrChat: false });
  assert.deepEqual([r.status, r.stdout.trim()], [0, '{"decision":"approve"}']);
});

test("a decided card sends the worker back to working at once (ticket 31)", (t) => {
  const r = run(t, { herdrChat: false });
  assert.deepEqual([r.statuses, r.marks], [["working"], []]);
});

test("a denial is also a decision: working again, and Devin gets the block", (t) => {
  const card = '{"hookSpecificOutput":{"decision":{"behavior":"deny","message":"no"}}}';
  const r = run(t, { herdrChat: false, card });
  assert.deepEqual([r.stdout.trim(), r.statuses, r.marks], ['{"decision":"block","reason":"no"}', ["working"], []]);
});

test("no card answer: nothing is decided, the watcher watches Devin's terminal prompt (ticket 31)", (t) => {
  const r = run(t, { herdrChat: false, card: "" });
  assert.deepEqual([r.status, r.stdout, r.statuses, r.marks.length], [0, "", [], 1]);
});

test("with herdr-chat there is no Devin card: the watcher watches the terminal prompt", (t) => {
  const r = run(t, { herdrChat: true });
  assert.deepEqual([r.status, r.stdout, r.statuses, r.marks.length], [0, "", [], 1]);
});

test("no chat at all: the watcher watches the terminal prompt too", (t) => {
  const r = run(t, { herdrChat: false, noHook: true });
  assert.deepEqual([r.status, r.stdout, r.statuses, r.marks.length], [0, "", [], 1]);
});

test("no terminal id: no watcher (it could not read this terminal's screen)", (t) => {
  const r = run(t, { herdrChat: false, card: "", terminal: "" });
  assert.deepEqual([r.status, r.stdout, r.statuses, r.marks.length], [0, "", [], 0]);
});
