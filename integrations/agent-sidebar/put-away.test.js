import { test } from "node:test";
import assert from "node:assert/strict";
import { AWAY_MS, stayingAway } from "./put-away.js";

test("a session put away is kept through the render where its pane goes, then forgotten", () => {
  const away = new Map([["t1", 0]]);
  assert.deepEqual(stayingAway(away, new Set(["t1"]), 100), ["t1"], "pane not gone yet");
  assert.deepEqual(stayingAway(away, new Set(), 400), ["t1"], "pane gone in this render");
  assert.deepEqual(stayingAway(away, new Set(), 500), []);
});

test("a session whose pane never goes is forgotten", () => {
  const away = new Map([["t1", 0]]);
  assert.deepEqual(stayingAway(away, new Set(["t1"]), AWAY_MS + 1), []);
  assert.equal(away.size, 0);
});
