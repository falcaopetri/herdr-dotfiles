// Builds layouts/cockpit-tasks.json (and its section of keys.json) from the installed cockpit and Shepherdr layouts.
// Usage: node build.js <app home> <repo keys.json>. Reads everything first: a missing node writes nothing.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const NAME = "cockpit-tasks";
/** Keys that only a layout's top node may carry: they move up when the root is wrapped. */
const ROOT_KEYS = ["titlebar", "traffic_lights", "terminal_padding", "background", "preview", "terminal_menu", "toast",
  "theme", "colors", "font", "font_size", "ui_font", "terminal_opacity", "link_handlers"];

const nodes = (n) => [n, ...[...(n.children ?? []), ...(n.floating ?? [])].flatMap(nodes)];
function one(tree, id) {
  const found = nodes(tree).filter((n) => n.id === id);
  if (found.length !== 1) throw new Error(`${id}: ${found.length} nodes in ${tree.id}, expected 1`);
  return found[0];
}

export function build(cockpit, shepherdr, filesMod) {
  const root = structuredClone(cockpit);
  const tasks = structuredClone(one(shepherdr, "tasks"));
  const artifacts = structuredClone(one(shepherdr, "artifacts"));
  const toasts = structuredClone(one(shepherdr, "toasts"));

  one(root, "tabs").content = { mod: "tabs-tasks" };

  // Shepherdr's footer is cockpit's plus the "Shepherdr" row, the only way into Shepherdr's settings.
  const footer = one(root, "sidebar-footer"), theirs = one(shepherdr, "sidebar-footer");
  footer.content = structuredClone(theirs.content);
  footer.size = structuredClone(theirs.size);

  // The side panel moves out of the Work screen, beside every screen: the tab bar's Tasks button works on Home too.
  const area = one(root, "main-area"), work = one(root, "work"), center = one(root, "center"), panel = one(root, "panel");
  work.children = work.children.filter((c) => c !== panel);
  const at = area.children.indexOf(center);
  area.children[at] = { id: "main-body", type: "row", resizable: false, padding: center.padding ?? 8, gap: 8, children: [center, panel] };
  center.padding = 0;
  panel.size = { px: 510 };

  // Without cockpit's project-files and project-changes, its Files and Changes buttons show the file editor and Changes.
  const body = one(root, "panel-body");
  body.children = body.children.filter((c) => c.id !== "project-files" && c.id !== "project-changes");
  one(body, "files").content = { mod: filesMod };
  body.children.push(tasks, artifacts);
  body.active = "tasks";

  root.floating = [...(root.floating ?? []), toasts];

  const frame = { id: "frame", type: "column" };
  for (const k of ROOT_KEYS) if (k in root) { frame[k] = root[k]; delete root[k]; }
  frame.link_handlers = [...new Set([...(frame.link_handlers ?? []), "editor-links"])];
  frame.cloned_from = { name: "cockpit", version: "0" };   // cockpit's mod treats the layout as its own `cockpit`; Herdr wants a version
  delete root.cloned_from;
  frame.children = [root, { id: "notifications", type: "block", content: { mod: "desktop-notifications" }, size: { px: 0 } }];
  return frame;
}

/** cockpit's keys, plus Shepherdr's tab bar commands, plus mine. */
export function keysFor(live, mine) {
  const tabs = Object.entries(live["layout:shepherdr"] ?? {}).filter(([, v]) => String(v).startsWith("tabs-tasks."));
  const own = (s) => Object.entries(mine[s] ?? {});
  return Object.fromEntries([...Object.entries(live["layout:cockpit"] ?? {}), ...tabs,
    ...own("layout:shepherdr").filter(([, v]) => String(v).startsWith("tabs-tasks.")), ...own(`layout:${NAME}`)]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [app, mineKeys] = process.argv.slice(2);
  const read = (p) => JSON.parse(readFileSync(p, "utf8"));
  const out = `${app}/layouts/${NAME}.json`, keysPath = `${app}/keys.json`;
  const files = existsSync(`${app}/mods/file-explorer/mod.json`) ? "file-explorer" : "file-editor";
  const layout = build(read(`${app}/layouts/cockpit.json`), read(`${app}/layouts/shepherdr.json`), files);
  const keys = existsSync(keysPath) ? read(keysPath) : {};
  const next = { ...keys, [`layout:${NAME}`]: keysFor(keys, read(mineKeys)) };
  let changed = false;
  for (const [path, value] of [[out, layout], [keysPath, next]]) {
    const text = `${JSON.stringify(value, null, 2)}\n`;
    if (existsSync(path) && JSON.stringify(read(path)) === JSON.stringify(value)) continue;
    writeFileSync(`${path}.tmp`, text);
    renameSync(`${path}.tmp`, path);
    changed = true;
  }
  console.log(changed ? `layout ${NAME}  (cockpit + Tasks, Assistant and file editor; ctrl+shift+l to switch)`
    : `layout ${NAME}: already patched`);
}
