// Drag a tab onto the panes to split it with the shown tab (HD-52). Pure: the drop zone and the edit of the
// core's layout document ("herdr-app"). Herdr has no command that moves a pane to another tab, but the document
// is what every client draws, so the source tab's whole tree moves in one write: its splits, mod panes and
// hidden chat hosts keep their ids, and no program is touched.

// The side of `rect` ({x, y, width, height}) nearest to (x, y), or null outside it.
export function dropSide(x, y, rect) {
  const fx = (x - rect.x) / rect.width, fy = (y - rect.y) / rect.height;
  if (!(fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1)) return null;
  const near = { left: fx, right: 1 - fx, up: fy, down: 1 - fy };
  return Object.keys(near).reduce((a, b) => (near[b] < near[a] ? b : a), "right");
}

// A tab's root as one side of the new split: its only child, or itself under a new id (the root's is the tab's).
function half(root, id) {
  const node = root.children?.length === 1 ? root.children[0] : root.children ? { ...root, id } : root;
  const { size, ...rest } = node; // half and half
  return rest;
}

// The document with tab `from` moved into tab `into`, on its `side` ("left", "right", "up", "down"), and the
// terminals and mod panes that moved. Null when the two are not different tabs of the same space. `newId()`: a node id.
export function mergeTabs(doc, { from, into, side, newId }) {
  const next = JSON.parse(JSON.stringify(doc));
  const space = next?.spaces?.find((s) => s.tabs?.some((t) => t.id === into));
  const source = space?.tabs.find((t) => t.id === from);
  const target = space?.tabs.find((t) => t.id === into);
  if (from === into || !source?.root || !target?.root) return null;
  const terminals = [], mods = [];
  const walk = (n) => {
    if (n.content?.terminal) terminals.push(n.content.terminal);
    if (n.content?.mod) mods.push(n.content.mod);
    n.children?.forEach(walk);
  };
  walk(source.root);
  const kept = half(target.root, newId()), moved = half(source.root, newId());
  target.root = {
    id: target.root.id,
    type: side === "left" || side === "right" ? "row" : "column",
    children: side === "left" || side === "up" ? [moved, kept] : [kept, moved],
  };
  space.tabs = space.tabs.filter((t) => t !== source);
  return { doc: next, space: space.id, terminals, mods };
}
