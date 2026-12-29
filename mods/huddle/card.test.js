import test from "node:test";
import assert from "node:assert/strict";
import { cardReply } from "./answers.js";

const quick = [{ question: "Merge agora?", options: [] }];
const reply = (other) => cardReply({ id: "C4" }, "Merge agora?", quick, { name: "submit", context: { answers: [{ selected: [], other }] } });

test("the panel's answer is the card form the chat closes a card with", () => {
  assert.deepEqual(reply("sim, pode "), { text: "[card C4] Merge agora?\n\nsim, pode", keep: false });
});

test("an answer ending in ? keeps the card", () => {
  assert.equal(reply("qual branch? ").keep, true);
  assert.equal(reply("sim? não").keep, false);
});
