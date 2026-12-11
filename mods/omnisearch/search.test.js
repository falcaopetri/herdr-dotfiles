import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { LIST_SCRIPT, parseListing, findFiles, relativeTime } from "./search.js";

const run = promisify(execFile);
const T = 1_700_000_000; // seconds; file times are set relative to it

// A folder with files of known mtimes: a tree, a hidden folder, node_modules, and a file whose
// contents (not its name) holds the query.
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "omnisearch-"));
  const put = (rel, body, age) => {
    const p = join(dir, rel);
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, body);
    utimesSync(p, T - age, T - age);
  };
  put("notes.md", "plan: release", 300);          // oldest of the top level
  put("todo.txt", "buy milk", 10);                // newest
  put("docs/plan-q3.md", "nothing here", 60);      // a folder named docs, a name with "plan"
  put("docs/Release Notes.md", "x", 120);          // spaces and capitals
  put("src/app/plan.ts", "const plan = 1", 200);   // deep, name matches "plan"
  put(".hidden/plan-secret.md", "x", 1);           // hidden folder: skipped
  put("node_modules/pkg/plan.js", "x", 1);         // node_modules: skipped
  put(".env", "plan=1", 5);                        // hidden file in the folder: kept
  return dir;
}

test("the listing holds files only, relative paths, hidden folders and node_modules left out", async () => {
  const dir = fixture();
  try {
    const { stdout } = await run("sh", ["-c", LIST_SCRIPT], { cwd: dir });
    const files = parseListing(stdout).map((f) => f.path).sort();
    assert.deepEqual(files, [".env", "docs/Release Notes.md", "docs/plan-q3.md", "notes.md", "src/app/plan.ts", "todo.txt"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the listing gives each file's modified time in milliseconds", async () => {
  const dir = fixture();
  try {
    const { stdout } = await run("sh", ["-c", LIST_SCRIPT], { cwd: dir });
    const todo = parseListing(stdout).find((f) => f.path === "todo.txt");
    assert.equal(todo.name, "todo.txt");
    assert.equal(todo.mtime, (T - 10) * 1000);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("parseListing reads the name after the last slash and skips junk lines", () => {
  const files = parseListing("1700 ./a/b c.md\nnot a line\n\n1600 ./top.txt\n");
  assert.deepEqual(files, [
    { path: "a/b c.md", name: "b c.md", mtime: 1700000 },
    { path: "top.txt", name: "top.txt", mtime: 1600000 },
  ]);
});

test("matches the file name only: not a folder's name, not the contents", () => {
  const files = [
    { path: "docs/plan-q3.md", name: "plan-q3.md", mtime: 1 },
    { path: "plan/readme.md", name: "readme.md", mtime: 2 },   // "plan" is only in the folder
    { path: "notes.md", name: "notes.md", mtime: 3 },          // "plan" would be in its contents
  ];
  assert.deepEqual(findFiles(files, "plan").map((f) => f.path), ["docs/plan-q3.md"]);
});

test("every word typed must be in the name, any case, in any order", () => {
  const files = [
    { path: "Release Notes.md", name: "Release Notes.md", mtime: 1 },
    { path: "notes-release.txt", name: "notes-release.txt", mtime: 2 },
    { path: "release.md", name: "release.md", mtime: 3 },
  ];
  assert.deepEqual(findFiles(files, "  RELEASE   notes ").map((f) => f.path), ["notes-release.txt", "Release Notes.md"]);
  assert.deepEqual(findFiles(files, "md").map((f) => f.path), ["release.md", "Release Notes.md"]);
  assert.deepEqual(findFiles(files, "zzz"), []);
});

test("newest modified first; equal times ordered by path", () => {
  const files = [
    { path: "b/x.md", name: "x.md", mtime: 500 },
    { path: "a/y.md", name: "y.md", mtime: 900 },
    { path: "c/z.md", name: "z.md", mtime: 500 },
    { path: "d/w.md", name: "w.md", mtime: 100 },
  ];
  assert.deepEqual(findFiles(files, "").map((f) => f.path), ["a/y.md", "b/x.md", "c/z.md", "d/w.md"]);
  assert.deepEqual(findFiles(files, "md").map((f) => f.mtime), [900, 500, 500, 100]);
});

test("the order holds on a real folder: the file touched last is first", async () => {
  const dir = fixture();
  try {
    const { stdout } = await run("sh", ["-c", LIST_SCRIPT], { cwd: dir });
    const ordered = findFiles(parseListing(stdout), "");
    assert.equal(ordered[0].path, ".env");       // age 5, the newest
    assert.equal(ordered[1].path, "todo.txt");   // age 10
    assert.equal(ordered.at(-1).path, "notes.md"); // age 300, the oldest
    const plans = findFiles(parseListing(stdout), "plan").map((f) => f.path);
    assert.deepEqual(plans, ["docs/plan-q3.md", "src/app/plan.ts"]); // notes.md says "plan" only in its contents
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("relativeTime: now, minutes, hours, days, then the date", () => {
  const now = 10_000_000_000;
  assert.equal(relativeTime(now - 20_000, now), "now");
  assert.equal(relativeTime(now - 5 * 60_000, now), "5m ago");
  assert.equal(relativeTime(now - 3 * 3_600_000, now), "3h ago");
  assert.equal(relativeTime(now - 2 * 86_400_000, now), "2d ago");
  assert.equal(relativeTime(now - 30 * 86_400_000, now), new Date(now - 30 * 86_400_000).toLocaleDateString());
});

test("a Library folder below the top is still listed (only the top one is skipped)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "omnisearch-"));
  try {
    mkdirSync(join(dir, "Library/a"), { recursive: true });
    mkdirSync(join(dir, "src/Library"), { recursive: true });
    writeFileSync(join(dir, "Library/a/top.md"), "x");
    writeFileSync(join(dir, "src/Library/nested.md"), "x");
    const { stdout } = await run("sh", ["-c", LIST_SCRIPT], { cwd: dir });
    assert.deepEqual(parseListing(stdout).map((f) => f.path), ["src/Library/nested.md"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a name with trailing spaces keeps them", () => {
  const files = parseListing("1700 ./a/b.txt \n");
  assert.equal(files[0].name, "b.txt ");
});
