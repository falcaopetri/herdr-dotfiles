import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// the real card, captured from a live Devin (t256, exec permission for curl)
const PROMPT = [
  "⏺ Running command",
  "  └ $ curl -sI https://example.com",
  "",
  "❭ 1 Yes  (Approve once)",
  "· 2 Yes, allow `curl` commands",
  "· 3 Yes, always allow `curl` commands in `hd38-probe`",
  "· 4 No",
  "↑↓ select · ↵ confirm · esc cancel",
  "",
].join("\n");
const QUOTED = [
  "The plan says: pick one. 1 Yes, run it. 2 No, skip it.",
  "Do you want to proceed with the refactor? (the user asked)",
  "❭ Guide Devin while it works",
].join("\n");
const CLEAN = "⠋ Running tools · 1m 2s (esc to interrupt)\n❭ Guide Devin while it works\n";

// herdr-watch.sh runs from a temp copy beside a stub herdr-status.sh that logs its argument. A fake `hc`
// on PATH answers `hc read` from a sequence of screen files (the last one repeats), so the test sees
// the approval prompt come and go. The nonce mark file lives in a temp DEVIN_CONFIG_HOME.
function setup(t, { screens = [CLEAN], nonce = "n1", mark = null } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "devin-watch-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, "bin"), screensDir = join(dir, "screens"), cfg = join(dir, "devin");
  mkdirSync(bin); mkdirSync(screensDir); mkdirSync(cfg);
  const count = join(dir, "count");
  writeFileSync(join(bin, "hc"), `#!/bin/sh\nc=$(cat "${count}" 2>/dev/null || echo 0); c=$((c + 1)); echo "$c" > "${count}"\nf="${screensDir}/$c"; [ -f "$f" ] || f="${screensDir}/last"\ncat "$f"\n`);
  chmodSync(join(bin, "hc"), 0o755);
  screens.forEach((s, i) => writeFileSync(join(screensDir, String(i + 1)), s));
  writeFileSync(join(screensDir, "last"), screens[screens.length - 1]);
  const log = join(dir, "status.log");
  copyFileSync(fileURLToPath(new URL("./herdr-watch.sh", import.meta.url)), join(dir, "herdr-watch.sh"));
  writeFileSync(join(dir, "herdr-status.sh"), `#!/bin/sh\necho "$1" >> "${log}"\n`);
  writeFileSync(join(cfg, ".herdr-watch-t1"), mark ?? nonce);
  const child = spawn("sh", [join(dir, "herdr-watch.sh"), nonce], {
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      HC_TERMINAL_ID: "t1",
      DEVIN_CONFIG_HOME: cfg,
      HERDR_WATCH_INTERVAL: "1",
      HERDR_WATCH_GRACE: "2",
      HERDR_WATCH_FAILS: "3",
    },
    stdio: "ignore",
  });
  t.after(() => child.kill("SIGKILL"));
  const statuses = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean) : []);
  const done = new Promise((resolve) => child.on("exit", resolve));
  return { child, done, statuses };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = fn();
    if (v) return v;
    await sleep(100);
  }
  return fn();
}

test("the approval prompt keeps the worker blocked; once it is answered the worker works again", async (t) => {
  const { done, statuses } = setup(t, { screens: [PROMPT, PROMPT, CLEAN, CLEAN] });
  await done;
  assert.deepEqual(statuses(), ["blocked", "working"]);
});

test("no prompt ever (Devin auto-approved): working after the grace period, nothing blocked", async (t) => {
  const { done, statuses } = setup(t, { screens: [CLEAN] });
  await done;
  assert.deepEqual(statuses(), ["working"]);
});

test("a newer permission request took over: this watcher exits without reporting", async (t) => {
  const { done, statuses } = setup(t, { screens: [PROMPT], mark: "someone-else" });
  await done;
  assert.deepEqual(statuses(), []);
});

test("the screen cannot be read (no Herdr): gives up quietly", async (t) => {
  const { done, statuses } = setup(t, { screens: [""] });
  await done;
  assert.deepEqual(statuses(), []);
});

test("output that quotes the card's words is not a prompt: working after the grace period", async (t) => {
  const { done, statuses } = setup(t, { screens: [QUOTED] });
  await done;
  assert.deepEqual(statuses(), ["working"]);
});

test("herdr-status.sh retires the watcher's nonce on any report but blocked", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "devin-status-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cfg = join(dir, "devin"), data = join(dir, "data");
  mkdirSync(cfg); mkdirSync(data);
  copyFileSync(fileURLToPath(new URL("./herdr-status.sh", import.meta.url)), join(dir, "herdr-status.sh"));
  const mark = join(cfg, ".herdr-watch-t1");
  const env = { PATH: process.env.PATH, DEVIN_CONFIG_HOME: cfg, DEVIN_DATA_HOME: data, HC_TERMINAL_ID: "t1" };
  const run = (state) => spawnSync("sh", [join(dir, "herdr-status.sh"), state], { env });
  writeFileSync(mark, "n1");
  assert.equal(run("working").status, 0);
  assert.equal(existsSync(mark), false, "working retires the watcher");
  writeFileSync(mark, "n1");
  assert.equal(run("blocked").status, 0);
  assert.equal(existsSync(mark), true, "blocked keeps the watcher");
  assert.equal(run("done").status, 0);
  assert.equal(existsSync(mark), false, "done retires the watcher");
});

test("a prompt that stays up keeps reporting blocked and never working", async (t) => {
  const { child, statuses } = setup(t, { screens: [PROMPT] });
  await waitFor(() => statuses().includes("blocked"));
  await sleep(2500);
  assert.deepEqual(statuses(), ["blocked"]);
  child.kill("SIGKILL");
});
