// A session's goal and the one function that decides its title (GLOSSARY: Goal; docs/adr/0001).
// Pure: no Herdr API, so the tab bar (tabs-tasks/names.js) and the sidebar (agent-sidebar/model.js) each get a copy and agree.
// Copied next to both by integrations/session-goal/patch-*.py.

// terminal address -> goal text (what I typed, not cut). Kept in Herdr's shared state, which survives a restart.
export const GOAL_KEY = "session-goal.set";
// Goals chosen in the launcher for sessions that have no terminal address yet: [{ cwd, goal, at }].
export const PENDING_KEY = "session-goal.pending";
export const GOAL_MAX = 40;
const PENDING_TTL_MS = 120000;

/** One line, at most `max` characters, "…" when cut. */
export function cutGoal(text, max = GOAL_MAX) {
  const one = String(text ?? "").replace(/\s+/g, " ").trim();
  return one.length > max ? one.slice(0, max - 1).trimEnd() + "…" : one;
}

/**
 * The title shown for a session, on the tab and in the sidebar.
 * manual: a name typed by hand (wins); goal: its goal; auto: what each place derives today (conversation title,
 * program or folder); conversation: the agent's own title, shown as a subtitle when a goal is the title.
 */
export function resolveTitle({ manual = "", goal = "", auto = "", conversation = "" } = {}) {
  const hand = String(manual ?? "").trim();
  if (hand) return { title: hand, subtitle: "", source: "manual" };
  const g = cutGoal(goal);
  if (g) {
    const sub = String(conversation ?? "").trim();
    return { title: g, subtitle: sub && sub !== g ? sub : "", source: "goal" };
  }
  return { title: auto, subtitle: "", source: "auto" };
}

/** The goal of the first pane of a tab that has one (a tab holds one session; the pane's terminal is its address). */
export function goalOfTab(panes, goals, tabId) {
  for (const p of panes ?? []) if (p.tab === tabId && p.terminal && goals?.[p.terminal]) return goals[p.terminal];
  return "";
}

/**
 * Gives each pending goal to the oldest new agent terminal in its folder that has no goal yet.
 * Returns { goals, pending } when something changed, else null.
 */
export function claimGoals(pending, goals, terminals, now = Date.now()) {
  const list = Array.isArray(pending) ? pending : [];
  if (!list.length) return null;
  const set = { ...(goals ?? {}) };
  const live = (terminals ?? []).filter(t => t.state === "live" && t.program?.agent && !set[t.address]);
  const cwdOf = t => t.foreground?.cwd ?? t.cwd ?? "";
  const taken = new Set();
  const keep = [];
  for (const p of [...list].sort((a, b) => a.at - b.at)) {
    if (now - p.at > PENDING_TTL_MS) continue;
    const hit = live
      .filter(t => !taken.has(t.address) && cwdOf(t) === p.cwd && (t.created_ms ?? 0) >= p.at - 3000)
      .sort((a, b) => (a.created_ms ?? 0) - (b.created_ms ?? 0))[0];
    if (hit) { taken.add(hit.address); set[hit.address] = p.goal; } else keep.push(p);
  }
  return keep.length === list.length && !taken.size ? null : { goals: set, pending: keep };
}
