// Pure helpers of the cockpit-sidebar patch (no "herdr" imports, so `node --test` checks them). Copied by the patch into
// mods/cockpit and mods/reopen-tab. `plan` is reopen-tab's plan.js ({unwrap, start, chatOf, base}), passed in.

/** How each agent is told which conversation to resume. `drop`: flags that would name another one. */
const AGENTS = {
  claude: { drop: { "-c": 0, "--continue": 0, "-r": 1, "--resume": 1, "--session-id": 1, "--from-pr": 1 }, resume: (cmd, id) => [...cmd, "--resume", id] },
  codex: { drop: {}, resume: (cmd, id) => (cmd.includes("resume") ? cmd : [cmd[0], "resume", id, ...cmd.slice(1)]) },
  devin: { drop: { "-c": 0, "--continue": 0, "-r": 1, "--resume": 1 }, resume: (cmd, id) => [...cmd, "-r", id] },
};

const SESSION_ID = /^[A-Za-z0-9_-]{6,128}$/;
export const KEEP = 300;

/** Adds what cockpit's hub notes while agents run (resume/agents.json: {agents: {"app:t3": {session, created}}}) to
 *  `saved` ({t3: {session, created}}): the hub forgets a terminal once it is closed. Returns `saved` when nothing is new. */
export function noteSessions(saved, text) {
  let agents;
  try {
    agents = JSON.parse(text).agents ?? {};
  } catch (_) {
    return saved;
  }
  let next = saved;
  for (const [handle, a] of Object.entries(agents)) {
    if (!handle.startsWith("app:") || !SESSION_ID.test(a?.session ?? "")) continue;
    const address = handle.slice(4);
    if (next[address]?.session === a.session && next[address]?.created === a.created) continue;
    if (next === saved) next = { ...saved };
    delete next[address];
    next[address] = { session: a.session, created: a.created };
  }
  return next === saved ? saved : Object.fromEntries(Object.entries(next).slice(-KEEP));
}

/** Claude Code's own note of each running session (~/.claude/sessions/<pid>.json), there at once where the hub takes up
 *  to a minute: `lines` are "pid ppid sessionId"; `live` are herdr-core records ({address, pid, created_ms}), whose pid is
 *  the shell claude runs under (or claude itself). */
export function noteClaude(saved, lines, live) {
  const agents = {};
  for (const line of String(lines ?? "").split("\n")) {
    const [pid, ppid, session] = line.trim().split(/\s+/);
    const t = live.find((r) => r.pid && (String(r.pid) === ppid || String(r.pid) === pid));
    if (t && session) agents[`app:${t.address}`] = { session, created: t.created_ms };
  }
  return noteSessions(saved, JSON.stringify({ agents }));
}

/** The closed terminal's record, its agent told to resume its own conversation (not the folder's newest one). */
export function withSession(record, saved, plan) {
  const s = saved?.[record?.address];
  // The same address is another terminal when it was made at another time.
  if (!s || s.created !== record.created_ms || plan.chatOf(record)) return record;
  const { folder, argv } = plan.start(record);
  const { shell, cmd } = plan.unwrap(argv);
  const agent = cmd && AGENTS[plan.base(cmd[0])];
  if (!agent) return record;
  // Herdr appends a first message (task) as the last argument: don't send it twice.
  const last = cmd[cmd.length - 1];
  const bare = cmd.length > 1 && !last.startsWith("-") && /\s/.test(last) ? cmd.slice(0, -1) : cmd;
  const kept = [];
  for (let i = 0; i < bare.length; i++) {
    const n = i ? agent.drop[bare[i]] : undefined;
    if (n === undefined) {
      if (!(i && agent.drop[bare[i].split("=")[0]] !== undefined)) kept.push(bare[i]);
    } else if (n && bare[i + 1] && !bare[i + 1].startsWith("-")) i++;
  }
  const next = agent.resume(kept, s.session);
  return { ...record, cwd: folder ?? record.cwd, argv: shell ? [...shell, ...next] : next };
}

/** The closed tabs (plan.js `closedTabs`) that held an agent session, newest first, as the sidebar lists them. */
export function closedRows(tabs, plan, limit = 6) {
  const rows = [];
  for (const g of tabs) {
    const t = g.terminals.find((r) => plan.chatOf(r) || AGENTS[plan.base(plan.unwrap(plan.start(r).argv).cmd?.[0])]);
    if (!t) continue;
    const i = g.where.indexOf(" / ");
    const space = i < 0 ? g.where : g.where.slice(0, i);
    const tab = i < 0 ? "" : g.where.slice(i + 3);
    const folder = plan.base(plan.start(t).folder);
    rows.push({ tab: g.tab, title: (tab && !/^\d+$/.test(tab) ? tab : t.title || folder) || "Session", space, closed: g.closed });
    if (rows.length === limit) break;
  }
  return rows;
}

/** The terminals on screen: the focused one, or, for a chat pane (a mod, no terminal), the chat hosts of its tab. */
export function onScreen(focused, panes, terminals) {
  if (focused?.terminal) return new Set([focused.terminal]);
  if (!focused?.pane || panes.find((p) => p.pane === focused.pane)?.mod !== "chat") return new Set();
  return new Set(terminals.filter((t) => t.state === "live" && t.labels?.["herdr-chat.role"] === "host" && t.labels["herdr.tab"] === focused.tab).map((t) => t.address));
}
