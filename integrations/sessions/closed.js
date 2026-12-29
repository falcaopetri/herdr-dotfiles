// Pure rules of my patch to the sessions mod (no "herdr" import, so `node --test` checks them). Copied into mods/sessions
// (closed.js) and, for the ledger, into herdr-chat's chat mod (closed-sessions.js).

export const KEY = "sessions.closed"; // shared (persisted): closed chat tabs, newest first
export const KEEP = 200;
export const RECENT = 8; // rows of "Recently closed" when nothing is typed

/** The ledger with this chat on top; unchanged without a chat or a session (a chat nobody wrote in). */
export function addClosed(list, { chat, provider, session, cwd }, now) {
  if (!chat || !session) return list ?? [];
  return [{ chat, provider, session, cwd, closed: now }, ...dropChat(list, chat)].slice(0, KEEP);
}

/** The ledger without this chat: it is open again. */
export const dropChat = (list, chat) => (list ?? []).filter((r) => r.chat !== chat);

const base = (p) => String(p).replace(/^.*\//, "");

/** Whether a session reference (a registry's sessionFile, a ledger's session) names this row of the list. */
export function sameSession(row, ref) {
  if (!ref) return false;
  // Devin's ids are bare words, and herdr-chat may keep them as `<folder>/<id>`.
  if (row.agent === "devin") return base(ref) === row.id;
  return ref === row.path || ref === row.id;
}

/**
 * `rows` with the closed ones first, latest closed first, each with its `closed` time. A chat in `openChats` is on screen,
 * so it isn't closed. Returns { rows, recent }: how many of the first rows are the "Recently closed" section.
 */
export function withRecent(rows, ledger, openChats, max = Infinity) {
  const top = [];
  const taken = new Set();
  for (const r of ledger ?? []) {
    if (top.length >= max) break;
    if (openChats?.has(r.chat)) continue;
    const row = rows.find((s) => !taken.has(s.path) && sameSession(s, r.session));
    if (!row) continue;
    taken.add(row.path);
    top.push({ ...row, closed: r.closed });
  }
  return { rows: [...top, ...rows.filter((s) => !taken.has(s.path))], recent: top.length };
}

export const tempFolder = (cwd) => /^(\/private)?(\/tmp|\/var\/folders)(\/|$)/.test(cwd ?? "");

/**
 * A scripted run nobody sat in. herdr-chat's own chats are SDK runs too, so `sdk` alone says nothing: only one that is no
 * chat's session and either ran in a temporary folder or never got a reply.
 */
export function headless(s, chatRefs) {
  if (!s.sdk || chatRefs.some((ref) => sameSession(s, ref))) return false;
  return tempFolder(s.cwd) || !s.replied;
}

export const CHAT_PROVIDERS = ["claude", "codex", "devin", "pi"];

/** The `session` prop herdr-chat's chat takes to resume this row. */
export const sessionRef = (s) => (s.agent === "devin" ? s.id : s.path);

/**
 * How to show this session as a chat. `chats`: the registry's entries; `tabs`: chat id → the tab its running host is in.
 *   { tab }           it is on screen already: select that tab
 *   { chat }          its own chat (same id, so the host is reused and its cards stay)
 *   { chat, session } a new chat resuming it
 */
export function chatPlan(s, chats, tabs, newId) {
  const own = chats.filter((c) => c.provider === s.agent && sameSession(s, c.sessionFile))
    .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
  for (const c of own) if (tabs.has(c.chat)) return { tab: tabs.get(c.chat) };
  return own.length ? { chat: own[0].chat } : { chat: newId, session: sessionRef(s) };
}
