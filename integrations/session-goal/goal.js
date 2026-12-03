// A session's goal and the one function that decides its title (GLOSSARY: Goal; docs/adr/0001).
// Pure: no Herdr API, so the tab bar (tabs-tasks/names.js) and the sidebar (agent-sidebar/model.js) each get a copy and agree.
// Copied next to both by integrations/session-goal/patch-*.py.

// goalKey() -> goal text (what I typed, not cut). Kept in Herdr's shared state, which survives a restart.
export const GOAL_KEY = "session-goal.set";
// Goals chosen in the launcher for sessions that have no terminal address yet: [{ cwd, goal, at }].
export const PENDING_KEY = "session-goal.pending";
// The label herdr-chat puts on the host terminal of a chat opened on a goal (`tab.new {mod: "chat", props: {goal}}`, as Plate does).
export const GOAL_LABEL = "herdr-chat.goal";
// herdr-chat's other labels on a chat's host terminal.
const CHAT_LABEL = "herdr-chat.chat", ROLE_LABEL = "herdr-chat.role";
export const GOAL_MAX = 40;
const PENDING_TTL_MS = 120000;

const oneLine = text => String(text ?? "").replace(/\s+/g, " ").trim();
const has = (o, key) => Object.prototype.hasOwnProperty.call(o ?? {}, key);

/** One line, at most `max` characters, "…" when cut. */
export function cutGoal(text, max = GOAL_MAX) {
  const one = oneLine(text);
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

/** The goal its chat was opened on (the terminal's label), "" for none. */
export const openedGoal = terminal => oneLine(terminal?.labels?.[GOAL_LABEL]);

/** What a session's goal is set under: its chat, which outlives its host terminal (restart, reopen), else its address. */
export function goalKey(address, terminal) {
  const labels = terminal?.labels;
  return labels?.[CHAT_LABEL] && labels[ROLE_LABEL] === "host" ? `chat:${labels[CHAT_LABEL]}` : address;
}

/** A session's goal: what was set for it here ("": cleared by hand), else the one its chat was opened on. */
export function goalFor(goals, address, terminal) {
  const key = goalKey(address, terminal);
  if (has(goals, key)) return String(goals[key] ?? "");
  // A chat opened on a goal is only ever set under its chat: an entry for its address was another session's.
  return openedGoal(terminal) || String(goals?.[address] ?? "");
}

/** The goals with `text` for that session; empty clears it (kept as "" when the chat was opened on one, so that one stays gone). */
export function editGoal(goals, address, text, terminal) {
  const set = { ...(goals ?? {}) };
  const key = goalKey(address, terminal);
  delete set[address]; // a chat's goal set by address, before goals went by chat
  if (text || openedGoal(terminal)) set[key] = text; else delete set[key];
  return set;
}

// The terminals in a tab (a tab holds one session; a pane's terminal is its address).
const inTab = (panes, terminals, tabId) => (panes ?? []).filter(p => p.tab === tabId && p.terminal)
  .map(p => ({ address: p.terminal, terminal: terminals?.find(t => t.address === p.terminal) }));

/** The goal of the first terminal of a tab that has one. */
export function goalOfTab(panes, goals, tabId, terminals) {
  for (const { address, terminal } of inTab(panes, terminals, tabId)) {
    const g = goalFor(goals, address, terminal);
    if (g) return g;
  }
  return "";
}

/**
 * Whether a tab's name is the goal its chat was opened on, whole or cut with "…" (the caller names the tab, Plate at 40,
 * herdr-chat at 32): nobody typed it by hand, so the tab namer may replace it when the goal changes.
 */
export function namedByGoal(name, panes, terminals, tabId) {
  const n = String(name ?? "");
  const stem = n.endsWith("…") && n.length >= 24 ? n.slice(0, -1).trimEnd() : null;
  return inTab(panes, terminals, tabId).some(({ terminal }) => {
    const g = openedGoal(terminal);
    return Boolean(g) && (n === g || (stem !== null && g.startsWith(stem)));
  });
}

/**
 * Gives each pending goal to the oldest new agent terminal in its folder that has no goal yet.
 * Returns { goals, pending } when something changed, else null.
 */
export function claimGoals(pending, goals, terminals, now = Date.now()) {
  const list = Array.isArray(pending) ? pending : [];
  if (!list.length) return null;
  const set = { ...(goals ?? {}) };
  const live = (terminals ?? []).filter(t => t.state === "live" && t.program?.agent
    && !has(set, t.address) && !has(set, goalKey(t.address, t)) && !openedGoal(t));
  const cwdOf = t => t.foreground?.cwd ?? t.cwd ?? "";
  const taken = new Set();
  const keep = [];
  for (const p of [...list].sort((a, b) => a.at - b.at)) {
    if (now - p.at > PENDING_TTL_MS) continue;
    const hit = live
      .filter(t => !taken.has(t.address) && cwdOf(t) === p.cwd && (t.created_ms ?? 0) >= p.at - 3000)
      .sort((a, b) => (a.created_ms ?? 0) - (b.created_ms ?? 0))[0];
    if (hit) { taken.add(hit.address); set[goalKey(hit.address, hit)] = p.goal; } else keep.push(p);
  }
  return keep.length === list.length && !taken.size ? null : { goals: set, pending: keep };
}
