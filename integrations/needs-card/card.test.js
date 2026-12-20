import { test } from "node:test";
import assert from "node:assert/strict";
import { cardText } from "./card.js";

test("a hook ask that is a question cards with its full text", () => {
  const x = { kind: "ask", id: "t1.1.2", terminal: "t1" };
  const ask = { kind: "questions", questions: [{ text: "Which database should I use?", options: [] }, { text: "And where does it run?", options: [] }] };
  assert.equal(cardText(x, ask, "Question for you"), "Which database should I use?\nAnd where does it run?");
});

test("a permission or plan ask stays a row", () => {
  const x = { kind: "ask", id: "t1.1.2", terminal: "t1" };
  assert.equal(cardText(x, { kind: "permission", title: "Run: npm test" }, "Run: npm test"), null);
  assert.equal(cardText(x, { kind: "plan", title: "Plan to approve" }, "Plan to approve"), null);
  assert.equal(cardText(x, null, "Question for you"), null); // not read yet
});

test("a question ask with no question text stays a row", () => {
  assert.equal(cardText({ kind: "ask" }, { kind: "questions", questions: [] }, "Question for you"), null);
  assert.equal(cardText({ kind: "ask" }, { kind: "questions", questions: [{ text: "  " }] }, "Question for you"), null);
});

test("a worker whose why is a question cards; anything else stays a row", () => {
  assert.equal(cardText({ kind: "waiting", why: "Which folder should the report go in?" }, null, "Which folder should the report go in?"),
    "Which folder should the report go in?");
  assert.equal(cardText({ kind: "blocked", why: "Run: npm test" }, null, "Run: npm test"), null);
  assert.equal(cardText({ kind: "blocked" }, null, "Run: echo $?"), null);
  assert.equal(cardText({ kind: "blocked" }, null, "Use postgres or sqlite?"), "Use postgres or sqlite?");
  assert.equal(cardText({ kind: "waiting" }, null, "Waits for your reply"), null);
  assert.equal(cardText({ kind: "waiting" }, null, "Needs a go to screenshot the menu"), null);
  assert.equal(cardText({ kind: "waiting" }, null, null), null);
});

test("problems and automations never card", () => {
  for (const kind of ["check", "stopped", "provider", "auto", "merge"]) {
    assert.equal(cardText({ kind, why: "What do you think?" }, null, "What do you think?"), null, kind);
  }
});
