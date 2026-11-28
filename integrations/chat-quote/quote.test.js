import { test } from "node:test";
import assert from "node:assert/strict";
import { addQuote, oneLine, pickQuote, withQuotes } from "./quote.js";

test("quote is the markdown slice of range, trimmed", () => {
  const src = "Hello **big** world";
  assert.equal(pickQuote(src, { text: "big", range: { start: 6, end: 13 } }), "**big**");
});
test("no range, or one that does not fit the source: the rendered text", () => {
  assert.equal(pickQuote("abc", { text: " b " }), "b");
  assert.equal(pickQuote("abc", { text: "x", range: { start: 2, end: 99 } }), "x");
  assert.equal(pickQuote("abc", { text: "x", range: { start: 2, end: 2 } }), "x");
  assert.equal(pickQuote("abc", null), "");
});
test("addQuote skips empty and duplicates", () => {
  assert.deepEqual(addQuote(["a"], "a"), ["a"]);
  assert.deepEqual(addQuote(["a"], ""), ["a"]);
  assert.deepEqual(addQuote(["a"], "b"), ["a", "b"]);
});
test("two quotes plus text: > lines, blank line between", () => {
  assert.equal(withQuotes(["one\ntwo", "three"], "why?"), "> one\n> two\n\n> three\n\nwhy?");
});
test("blank line inside a quote stays a quote line; no quotes: text as is", () => {
  assert.equal(withQuotes(["a\n\nb"], "x"), "> a\n>\n> b\n\nx");
  assert.equal(withQuotes([], "x"), "x");
  assert.equal(withQuotes(["a"], "  "), "> a");
});
test("oneLine", () => assert.equal(oneLine(" a\n b  c "), "a b c"));
