// Pure helpers of the cockpit-sidebar patch (no "herdr" imports, so `node --test` checks them). Copied by the patch into
// mods/cockpit and mods/reopen-tab. `plan` is reopen-tab's plan.js ({unwrap, start, chatOf, base}), passed in.

/** How each agent is told which conversation to resume. `drop`: flags that would name another one; `skip`: one-shot and
 *  help runs, which reopen-tab reruns as they were. */
const AGENTS = {
  claude: { skip: ["-p", "--print", "-h", "--help", "-v", "--version"], drop: { "-c": 0, "--continue": 0, "-r": 1, "--resume": 1, "--session-id": 1, "--from-pr": 1 }, resume: (cmd, id) => [...cmd, "--resume", id] },
  codex: { skip: ["-h", "--help", "-V", "--version"], drop: { "--last": 0 }, resume: codexResume },
  devin: { skip: ["-p", "--print", "-h", "--help", "-V", "--version"], drop: { "-c": 0, "--continue": 0, "-r": 1, "--resume": 1 }, resume: (cmd, id) => [...cmd, "-r", id] },
};

/** `codex resume <id>`, in place of the id (or `--last`, dropped before) it was started with. */
function codexResume(cmd, id) {
  const i = cmd.indexOf("resume");
  if (i < 0) return [cmd[0], "resume", id, ...cmd.slice(1)];
  const old = /^[0-9a-f-]{30,}$/i.test(cmd[i + 1] ?? "") ? 1 : 0;
  return [...cmd.slice(0, i + 1), id, ...cmd.slice(i + 1 + old)];
}

const SESSION_ID = /^[A-Za-z0-9_-]{6,128}$/;
export const KEEP = 300;

function note(saved, entries) {
  let next = saved;
  for (const [address, a] of entries) {
    if (!SESSION_ID.test(a?.session ?? "")) continue;
    if (next[address]?.session === a.session && next[address]?.created === a.created) continue;
    if (next === saved) next = { ...saved };
    delete next[address];
    next[address] = { session: a.session, created: a.created };
  }
  return next === saved ? saved : Object.fromEntries(Object.entries(next).slice(-KEEP));
}

/** `claude` is Claude Code's own note of each running session (~/.claude/sessions/<pid>.json) as "pid ppid sessionId"
 *  lines, `pids` the herdr-core records ({address, pid, created_ms}) of the running terminals: pid is the shell claude runs
 *  under, or claude itself. */
function fromClaude(text, pids) {
  return String(text ?? "").split("\n").flatMap((line) => {
    const [pid, ppid, session] = line.trim().split(/\s+/);
    const t = pids.find((r) => r.pid && (String(r.pid) === ppid || String(r.pid) === pid));
    return t && session ? [[t.address, { session, created: t.created_ms }]] : [];
  });
}

/** Adds the sessions of the running local agents to `saved` ({t3: {session, created}}), for when their terminals are
 *  closed. `live`: the app's `terminals()`, whose `herdr.resume` label (not always set) names the session. `hubText`:
 *  cockpit's resume/agents.json ({agents: {"app:t3": {agent, session, created}}}), up to a minute behind, so for Claude it
 *  only fills a gap. `claude` and `pids` (see fromClaude) are there at once and win. Returns `saved` when nothing is new. */
export function noteSessions(saved, live, hubText, claude = "", pids = []) {
  const running = new Map(live.filter((t) => t.state === "live" && !String(t.address).includes("/")).map((t) => [t.address, t]));
  let hub = {};
  try {
    hub = JSON.parse(hubText).agents ?? {};
  } catch (_) {}
  const fromHub = Object.entries(hub)
    .map(([handle, a]) => [handle.startsWith("app:") ? handle.slice(4) : "", a])
    .filter(([address, a]) => running.has(address) && !(a?.agent === "claude" && saved[address]?.created === a.created));
  const fromLabels = [...running.values()].map((t) => {
    let resume;
    try {
      resume = JSON.parse(t.labels?.["herdr.resume"] ?? "null");
    } catch (_) {}
    return [t.address, resume && { session: resume.session, created: t.created_ms }];
  });
  return note(note(note(saved, fromHub), fromLabels), fromClaude(claude, pids.filter((r) => running.has(r.address))));
}

/** The closed terminal's record, its agent told to resume its own conversation (not the folder's newest one). */
export function withSession(record, saved, plan) {
  const s = saved?.[record?.address];
  // The same address is another terminal when it was made at another time.
  if (!s || s.created !== record.created_ms || plan.chatOf(record)) return record;
  const { folder, argv } = plan.start(record);
  const { shell, cmd } = plan.unwrap(argv);
  const agent = cmd && AGENTS[plan.base(cmd[0])];
  if (!agent || cmd.slice(1).some((a) => agent.skip.includes(a))) return record;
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

/** Chats put away without ending (cmd+w with the fork: the host runs on, its pane and tab label gone), as the sidebar
 *  lists them. `terminals`: the app's; `shown`: addresses the agent list already draws. */
export function parkedChats(terminals, shown) {
  return terminals.flatMap((t) => {
    const l = t.labels ?? {};
    if (t.state !== "live" || l["herdr-chat.role"] !== "host" || l["herdr.tab"] || l["shepherdr.task"] || !l["herdr-chat.chat"] || shown.has(t.address)) return [];
    const arg = (name) => {
      const i = (t.argv ?? []).indexOf(name);
      return i >= 0 ? t.argv[i + 1] : undefined;
    };
    const where = String(l.where ?? "");
    const i = where.indexOf(" / ");
    const space = i < 0 ? where : where.slice(0, i);
    const tab = i < 0 ? "" : where.slice(i + 3);
    const cwd = arg("--cwd") ?? t.cwd;
    const provider = arg("--provider") ?? "claude";
    return [{ tab: `chat-${l["herdr-chat.chat"]}`, title: (tab && !/^\d+$/.test(tab) ? tab : t.title) || provider, space, chat: { chat: l["herdr-chat.chat"], provider, ...(cwd ? { cwd } : {}) } }];
  });
}

/** The terminals on screen: the focused one, or, for a chat pane (a mod, no terminal), the chat hosts of its tab. */
export function onScreen(focused, panes, terminals) {
  if (focused?.terminal) return new Set([focused.terminal]);
  if (!focused?.pane || panes.find((p) => p.pane === focused.pane)?.mod !== "chat") return new Set();
  return new Set(terminals.filter((t) => t.state === "live" && t.labels?.["herdr-chat.role"] === "host" && t.labels["herdr.tab"] === focused.tab).map((t) => t.address));
}
