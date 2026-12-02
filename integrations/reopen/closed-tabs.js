// A tab of a file viewer (file-editor, markdown-pele) has no terminal, so herdr-core keeps nothing of it once closed and
// reopen-tab (cmd+shift+t) cannot see it. Each viewer notes the tab it sits in and, when its view closes, leaves a record in
// shared state; reopen-tab reads the records beside the finished terminals.
// Pure functions (no "herdr" import), so `node --test` checks them. This file is copied into reopen-tab and file-editor by
// patch-files.py; mods/markdown-pele/closed-tabs.js is a committed copy (closed-tabs.test.js fails if they differ).

export const KEY = "reopen-tab.closed-files"; // shared: records, oldest first
export const DROPPED = "reopen-tab.dropped-tabs"; // shared: tabs a viewer closed by itself (a replaced preview)
export const KEEP = 100; // an app quit or a reload also closes views, so open tabs take places here too
export const SEEN = "reopen-tab.seen"; // the viewer's own localStorage (one per mod and props)

const whereOf = (space, tab) => `${space.name} / ${tab.name}`;
const holds = (panes, tab, mod) => panes.some((p) => p.tab === tab && p.mod === mod);

/**
 * The tab on screen, for a view that was just painted: only then is it known to be in that tab. A view that merely runs
 * (a hidden copy after a reload) must not take it. `prev` is what the view had; it stays when the tab holds no pane of `mod`.
 */
export function claimTab(prev, mod, spaces, panes, started) {
  const space = spaces.find((s) => s.active);
  const tab = space?.tabs.find((t) => t.active);
  if (!tab || !holds(panes, tab.id, mod)) return prev;
  return { tab: tab.id, space: space.id, where: whereOf(space, tab), created: prev?.tab === tab.id ? prev.created : started };
}

/** `seen` with its tab's latest names; as it is when the tab is not listed. */
export function renameTab(seen, spaces) {
  for (const space of seen ? spaces : []) {
    const tab = space.tabs.find((t) => t.id === seen.tab);
    if (tab) return { ...seen, space: space.id, where: whereOf(space, tab) };
  }
  return seen;
}

/**
 * The tab one viewer sits in, kept in its storage too: any save in a mod's folder (install.sh) and an app restart start
 * the view again, and a hidden one is not painted. The stored tab counts only while it still holds a pane of `mod`.
 */
export class TabNote {
  constructor(mod, storage, spaces, panes, started) {
    this.mod = mod;
    this.storage = storage;
    this.started = started;
    let stored = null;
    try { stored = JSON.parse(storage.getItem(SEEN)); } catch { /* unreadable: claimed again when painted */ }
    this.seen = stored && holds(panes, stored.tab, mod) ? renameTab(stored, spaces) : null;
  }

  painted(spaces, panes) {
    const seen = claimTab(this.seen, this.mod, spaces, panes, this.started);
    if (JSON.stringify(seen) === JSON.stringify(this.seen)) return;
    this.seen = seen;
    this.storage.setItem(SEEN, JSON.stringify(seen));
  }

  /** The records with this closing view added, or null (closeRecord). */
  close(list, dropped, props, spaces, now) {
    return closeRecord(list, renameTab(this.seen, spaces), dropped, this.mod, props, now);
  }
}

export function dropTab(dropped, id) {
  return [...(dropped ?? []), id].slice(-KEEP * 2);
}

/**
 * The records with this closing view's tab added, or null when there is nothing to keep: its tab was never found, or the
 * viewer closed it itself. Whether the tab is really gone is not asked here: inside a view's close() spaces() still lists
 * it. reopen-tab's closedTabs() leaves out every tab that is open (the app quit, only a pane of the tab closed).
 */
export function closeRecord(list, seen, dropped, mod, props, now) {
  if (!seen || !props?.file || (dropped ?? []).includes(seen.tab)) return null;
  const others = (list ?? []).filter((r) => !(r.tab === seen.tab && r.mod === mod && r.props.file === props.file));
  return [...others, { ...seen, mod, props, closed: now }].slice(-KEEP);
}

const folderOf = (file) => (file.startsWith("/") ? file.slice(0, file.lastIndexOf("/")) || "/" : null);

/** The records shaped as the finished terminals reopen-tab's closedTabs() reads; `view` says what to open. */
export function asRecords(list) {
  const local = (id) => id.slice(id.indexOf("/") + 1);
  return (list ?? []).map((r) => ({
    // `machine/...` for another machine's tab, like a terminal's address.
    address: `${r.tab.slice(0, r.tab.indexOf("/") + 1)}file-${local(r.tab)}`,
    state: "finished",
    reason: "killed",
    labels: { "herdr.tab": local(r.tab), "herdr.space": local(r.space), where: r.where },
    created_ms: r.created,
    finished_ms: r.closed,
    argv: [],
    cwd: r.props.folder || folderOf(r.props.file),
    view: { mod: r.mod, props: r.props },
  }));
}
