import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// An app home whose chat hook allows at once; herdrChat adds the mod that marks herdr-chat as installed.
function run(t, { herdrChat }) {
  const app = mkdtempSync(join(tmpdir(), "devin-ask-"));
  t.after(() => rmSync(app, { recursive: true, force: true }));
  mkdirSync(join(app, "mods/chat"), { recursive: true });
  writeFileSync(join(app, "mods/chat/ask-hook.sh"), `echo '{"hookSpecificOutput":{"decision":{"behavior":"allow"}}}'\n`);
  if (herdrChat) {
    mkdirSync(join(app, "mods/new-chat"), { recursive: true });
    writeFileSync(join(app, "mods/new-chat/mod.json"), "{}");
  }
  const hook = fileURLToPath(new URL("./herdr-ask.sh", import.meta.url));
  return spawnSync("sh", [hook], { input: "{}", encoding: "utf8", env: { PATH: process.env.PATH, HERDR_APP_HOME: app } });
}

test("with Shepherdr's chat, the card's answer reaches Devin", (t) => {
  const r = run(t, { herdrChat: false });
  assert.deepEqual([r.status, r.stdout.trim()], [0, '{"decision":"approve"}']);
});

test("with herdr-chat there is no Devin card, so nothing waits and Devin asks in the terminal", (t) => {
  const r = run(t, { herdrChat: true });
  assert.deepEqual([r.status, r.stdout], [0, ""]);
});
