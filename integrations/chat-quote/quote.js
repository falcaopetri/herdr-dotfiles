// Pure helpers of the chat-quote patch (no Herdr API): copied to mods/chat/quote.js by patch-quote.py, tested by quote.test.js.

// The text to quote for a TextView selection { text, range? } made in `src`, the Markdown the view was given:
// the source slice of `range` (UTF-16 offsets, markup included), else the rendered `text`. "" when there is nothing.
export function pickQuote(src, sel) {
  if (!sel) return "";
  const r = sel.range;
  if (r && Number.isInteger(r.start) && Number.isInteger(r.end) && r.end > r.start && r.start >= 0 && r.end <= (src ?? "").length) {
    const s = src.slice(r.start, r.end).trim();
    if (s) return s;
  }
  return String(sel.text ?? "").trim();
}

// Adds a quote to a list, unless it is empty or already there.
export function addQuote(list, q) {
  return !q || list.includes(q) ? list : [...list, q];
}

// One message: each quote as `> ` blockquote lines, a blank line between quotes, then the typed text.
export function withQuotes(quotes, text) {
  if (!quotes?.length) return text;
  const q = quotes.map((s) => s.split("\n").map((l) => (l ? "> " + l : ">")).join("\n")).join("\n\n");
  return text.trim() ? q + "\n\n" + text : q;
}

// A one-line snippet for a chip.
export const oneLine = (s) => s.replace(/\s+/g, " ").trim();
