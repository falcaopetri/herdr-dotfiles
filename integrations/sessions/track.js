// Which chats are on screen, so a closed one can be noted. A view's close() isn't called for a tab that isn't on screen
// (the app's docs), so every running chat view (and the popup) also looks for chats whose tab is gone.
import { setShared, shared, spaces } from "herdr";
import { KEY, OPEN, noteOpen, sweep } from "./closed.js";

/** Notes chats whose tab is gone as closed now. Does nothing while the layout isn't there yet. */
export function sweepClosed() {
  const local = spaces().filter((s) => !s.machine);
  if (!local.length) return;
  const next = sweep(shared(OPEN), new Set(local.flatMap((s) => s.tabs.map((t) => t.id))), shared(KEY), Date.now());
  if (!next) return;
  setShared(OPEN, next.open);
  setShared(KEY, next.ledger);
}

/** One chat view's turn: keep its own entry current, then sweep the others. */
export function trackChat(entry) {
  if (entry) {
    const next = noteOpen(shared(OPEN), shared(KEY), entry);
    if (next) { setShared(OPEN, next.open); setShared(KEY, next.ledger); }
  }
  sweepClosed();
}
