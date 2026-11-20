import { test } from "node:test";
import assert from "node:assert/strict";
import { refLinks, resolveLink } from "./links.js";

test("ref_file becomes a link, a path with spaces stays whole", () => {
  assert.equal(refLinks('see <ref_file file="/a b/review.md" />'), "see [review.md](</a b/review.md>)");
});
test("ref_snippet keeps its lines in the label", () => {
  assert.equal(refLinks('<ref_snippet file="/x/y.py" lines="3-9" />'), "[y.py:3-9](</x/y.py>)");
});
test("a tag without file is left alone; other text is untouched", () => {
  assert.equal(refLinks('<ref_file nothing="1" /> plain'), '<ref_file nothing="1" /> plain');
});

const R = (u) => resolveLink(u, "/w/proj/", "/home/me");
test("web and custom schemes", () => {
  assert.deepEqual(R("https://x.dev/a"), { kind: "web", url: "https://x.dev/a" });
  assert.deepEqual(R("mailto:a@b.c"), { kind: "ignore" });
});
test("relative path resolves against cwd; fragment and :line are dropped", () => {
  const r = R("./docs/a.md#top");
  assert.equal(r.abs, "/w/proj/docs/a.md");
  assert.equal(r.folder, "/w/proj");
  assert.equal(r.file, "docs/a.md");
  assert.equal(R("src/b.js:12:3").abs, "/w/proj/src/b.js");
});
test("absolute path outside cwd opens in its own folder", () => {
  const r = R("/etc/hosts");
  assert.equal(r.folder, "/etc");
  assert.equal(r.file, "hosts");
});
test("file:// URL, ~/ and percent-encoding", () => {
  assert.equal(R("file:///w/proj/a%20b.md").abs, "/w/proj/a b.md");
  assert.equal(R("~/n.md").abs, "/home/me/n.md");
});
