// What a Needs-you item's card asks, as its main line (HD-43, ticket 36): the question's own
// words, never a generic reason. null: the item stays the one-line row every Needs-you item was.
// x: an inbox item (inbox.js items()); ask: an "ask" item's hook request as words() read it
// (core/asks.js), once mods/tasks readAsks() has it; reason: reasonOf(x), its short why.
// Only a real question cards: a hook ask that is a question (AskUserQuestion), or a task worker
// whose why holds a question (its own status line or its last words, ending in "?"). A worker
// waiting on its reviewer, a shell or anything else that isn't a question keeps the plain row.
const PERMISSION = /^(Run: |Write |Edit |Read |Fetch |Search for |Search the web: |Use [^ ]+: )/;

export function cardText(x, ask = null, reason = null) {
  if (x?.kind === "ask") {
    if (ask?.kind !== "questions") return null;
    const qs = (Array.isArray(ask.questions) ? ask.questions : []).map((q) => String(q?.text ?? "").trim()).filter(Boolean);
    return qs.length ? qs.join("\n") : null;
  }
  if (x?.kind === "waiting" || x?.kind === "blocked") {
    const r = String(reason ?? "").trim();
    // A blocked agent's reason can be its permission ("Run: echo $?"): not a question.
    if (x.kind === "blocked" && PERMISSION.test(r)) return null;
    return r.includes("?") ? r : null;
  }
  return null;
}
