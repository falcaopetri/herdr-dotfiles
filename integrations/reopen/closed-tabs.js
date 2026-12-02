// A tab of a file viewer (file-editor, markdown-pele) has no terminal, so herdr-core keeps nothing of it once closed and
// reopen-tab (cmd+shift+t) cannot see it. Each viewer notes the tab it sits in and, when its view closes, leaves a record in
// shared state; reopen-tab reads the records beside the finished terminals.
// Pure functions (no "herdr" import), so `node --test` checks them. This file is copied into reopen-tab and file-editor by
// patch-files.py; mods/markdown-pele/closed-tabs.js is a committed copy (closed-tabs.test.js fails if they differ).

export const KEY = "reopen-tab.closed-files"; // shared: records, oldest first
export const DROPPED = "reopen-tab.dropped-tabs"; // shared: tabs a viewer closed by itself (a replaced preview)
export const KEEP = 25;
/** How long after it starts a viewer may still take the tab on screen for its own (spaces() can lag its first render). */
export const FIND_MS = 5000;

const whereOf = (space, tab) => `${space.name} / ${tab.name}`;

/**
 * The tab the viewer of `mod` sits in. A pane's view is made the first time it shows, so it is the tab on screen then.
 * Once found it stays; only its names are read again. Null until found.
 */
export function seeTab(seen, mod, spaces, panes, started, now) {
  if (seen) {
    for (const space of spaces) {
      const tab = space.tabs.find((t) => t.id === seen.tab);
      if (tab) return { ...seen, space: space.id, where: whereOf(space, tab) };
    }
    return seen;
  }
  if (now - started > FIND_MS) return null;
  const space = spaces.find((s) => s.active);
  const tab = space?.tabs.find((t) => t.active);
  if (!tab || !panes.some((p) => p.tab === tab.id && p.mod === mod)) return null;
  return { tab: tab.id, space: space.id, where: whereOf(space, tab), created: started };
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
    cwd: r.props.folder || null,
    view: { mod: r.mod, props: r.props },
  }));
}
