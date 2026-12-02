// cmd+w (agent-sidebar.close) takes a session's pane away but leaves it running. The list takes a session that lost its
// pane for one that is ending and holds its row back (dropLeaving, LEAVE_MS): the row blinked out and came back. These are
// the sessions being put away, which must not be held back.
// Pure (no "herdr" import), so `node --test` checks it. patch-putaway.py copies it into the mod.

/** How long a put-away session may take to lose its pane (a chat's host parks itself a moment after its chat closes). */
export const AWAY_MS = 10000;

/**
 * The addresses to keep listed in this render. `away`: address -> when cmd+w was pressed (changed here: an entry goes once
 * its pane is gone, which this render has then been told about, or after AWAY_MS). `placed`: terminals with a pane now.
 */
export function stayingAway(away, placed, now) {
  const staying = [];
  for (const [address, at] of away) {
    if (now - at > AWAY_MS) { away.delete(address); continue; }
    staying.push(address);
    if (!placed.has(address)) away.delete(address);
  }
  return staying;
}
