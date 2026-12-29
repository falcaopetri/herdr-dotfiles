// My patch's side of the sessions mod that talks to Herdr: Devin's sessions (its CLI's sessions.db), herdr-chat's chat
// registry, the closed-chats ledger, and opening a session as a chat tab. The rules are in closed.js.
import { appHome, exec, home, notify, run, shared, spaces, terminals } from "herdr";
import { chatPlan, KEY, tempFolder } from "./closed.js";

const DB = () => `${home()}/.local/share/devin/cli/sessions.db`;
const quote = (s) => `'${String(s).replace(/'/g, "''")}'`;
// What the person typed (Devin also stores what tools and hooks injected as "user" messages).
const INPUT = "json_extract(m.chat_message,'$.role')='user' and json_extract(m.chat_message,'$.metadata.is_user_input')=1";

async function query(sql) {
  let r = await exec("sqlite3", ["-readonly", "-json", DB(), sql]);
  // With no Devin running the database has no -wal/-shm files, and a read-only connection can't create them. Then there is
  // nothing outside the file either, so it can be read as immutable.
  if (r.code !== 0 && (await exec("test", ["-e", `${DB()}-wal`])).code !== 0) r = await exec("sqlite3", ["-json", `file:${encodeURI(DB())}?immutable=1`, sql]);
  if (r.code !== 0) throw new Error(r.stderr.trim() || "sqlite3 failed");
  return r.stdout.trim() ? JSON.parse(r.stdout) : [];
}

// { rows, error }: every Devin session, shaped as the mod's own. `old` (the cached rows by path) spares reading the
// messages of a session that hasn't changed: that is the slow part of a large database.
export async function devinSessions(old, { clean, short }) {
  if ((await exec("test", ["-f", DB()])).code !== 0) return [];
  const list = await query("select id, title, working_directory as cwd, last_activity_at as t from sessions where hidden=0");
  const stale = list.filter((s) => old[`devin:${s.id}`]?.mtime !== s.t * 1000);
  const said = {};
  for (let i = 0; i < stale.length; i += 100) {
    const ids = stale.slice(i, i + 100).map((s) => quote(s.id)).join(",");
    for (const r of await query(`select m.session_id as id, count(distinct json_extract(m.chat_message,'$.content')) as turns, substr(json_extract(m.chat_message,'$.content'),1,240) as prompt, min(m.row_id) from message_nodes m where m.session_id in (${ids}) and ${INPUT} group by m.session_id`)) said[r.id] = r;
  }
  return list.map((s) => {
    const path = `devin:${s.id}`;
    const before = old[path];
    if (before?.mtime === s.t * 1000) return before;
    const u = said[s.id];
    const first = u ? clean(u.prompt) : null;
    const title = s.title && s.title !== "Untitled" ? s.title.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : null;
    return {
      agent: "devin", id: s.id, path, mtime: s.t * 1000, size: 0, cwd: s.cwd, branch: null, title,
      prompt: first ? first.text.replace(/\s+/g, " ").trim() : "", short: first ? short(first.text) : "",
      // A run in a temporary folder is a test or a script: hidden unless it is a chat's (closed.js, headless).
      turns: u?.turns ?? 0, hidden: !u, sdk: tempFolder(s.cwd), replied: true,
    };
  });
}

// The session a Devin in a terminal has open: its `--resume` argument, else the lock file holding its pid.
export async function devinLive(fg) {
  const argv = fg.argv ?? [];
  const i = argv.findIndex((a) => a === "--resume" || a === "-r");
  if (i >= 0 && /^[a-z0-9-]+$/.test(argv[i + 1] ?? "")) return argv[i + 1];
  const r = await exec("sh", ["-c", 'grep -lx "$1" "$2"/*.lock 2>/dev/null', "sh", String(fg.pid), `${home()}/.local/share/devin/cli/session_locks`]).catch(() => null);
  return r?.stdout.split("\n")[0].match(/([^/]+)\.lock$/)?.[1] ?? null;
}

// The last messages, oldest first: [{ who: "you" | "agent", text }].
export async function devinPreview(s) {
  const rows = await query(`select json_extract(m.chat_message,'$.role') as role, substr(json_extract(m.chat_message,'$.content'),1,4000) as text from message_nodes m where m.session_id=${quote(s.id)} and (${INPUT} or (json_extract(m.chat_message,'$.role')='assistant' and json_extract(m.chat_message,'$.content')<>'')) order by m.row_id desc limit 40`);
  const out = [];
  for (const r of rows.reverse()) {
    const who = r.role === "user" ? "you" : "agent", text = String(r.text ?? "").trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last?.who === who && last.text === text) continue; // Devin stores a retried message again
    if (who === "agent" && last?.who === "agent") last.text = text;
    else out.push({ who, text });
  }
  return out.slice(-6);
}

// The ids Devin Desktop has archived (the sidebar's x archives a Devin chat's session).
export async function archived() {
  const r = await exec("sh", ["-c", '[ -x "$HOME/.local/bin/devin-archive" ] && "$HOME/.local/bin/devin-archive" --list']).catch(() => null);
  return new Set((r?.code === 0 ? r.stdout : "").split("\n").map((x) => x.trim()).filter(Boolean));
}

// herdr-chat's registry: [{ chat, provider, sessionFile, startedAt }].
export async function chatRegistry() {
  const r = await exec("sh", ["-c", 'd="$1/data/herdr-chat/chats"; [ -d "$d" ] && find "$d" -name "*.json" -exec jq -c "{chat,provider,sessionFile,startedAt}" {} +', "sh", appHome()]).catch(() => null);
  const out = [];
  for (const line of r?.stdout.split("\n") ?? []) {
    try { out.push(JSON.parse(line)); } catch {}
  }
  return out;
}

// chat id → the tab its running host sits in, for the chats on screen.
export function chatTabs() {
  const tabs = new Set(spaces().flatMap((s) => s.tabs.map((t) => t.id)));
  const out = new Map();
  for (const t of terminals()) {
    const chat = t.labels?.["herdr-chat.chat"];
    const tab = t.labels?.["herdr.tab"];
    if (chat && t.labels["herdr-chat.role"] === "host" && t.state !== "finished" && tabs.has(tab)) out.set(chat, tab);
  }
  return out;
}

export const ledger = () => shared(KEY) ?? [];

// place: "tab" or "right".
export async function openChat(s, name, place) {
  const plan = chatPlan(s, await chatRegistry(), chatTabs(), `c-${Math.random().toString(16).slice(2, 10).padEnd(8, "0")}`);
  if (plan.tab) { run("tab.select", { id: plan.tab }); return; }
  if (s.agent === "devin") {
    const r = await exec("sh", ["-c", 'if [ -x "$HOME/.local/bin/devin-archive" ]; then "$HOME/.local/bin/devin-archive" --undo "$1"; fi', "sh", s.id]).catch((e) => ({ code: 1, stderr: String(e) }));
    if (r.code !== 0) notify({ title: "Could not un-archive the Devin session", body: r.stderr.trim(), level: "warning" });
  }
  const props = { chat: plan.chat, provider: s.agent, cwd: s.cwd, ...(plan.session ? { session: plan.session } : {}) };
  if (place === "right") { run("pane.split", { direction: "right", mod: "chat", props }); return; }
  const space = spaces().find((x) => !x.machine && x.folder === s.cwd);
  run("tab.new", { name, ...(space ? { space: space.id } : {}), mod: "chat", props });
}
