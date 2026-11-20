// Pure helpers of the chat-links patch (copied to mods/chat/links.js; tested by links.test.js, no Herdr API in here).

// Devin cites files as <ref_file file="..."/> and <ref_snippet file="..." lines="..."/>: turned into Markdown links.
// The angle brackets keep a path with spaces in one piece.
const REF_TAG = /<ref_(?:file|snippet)\s+([^>]*?)\/?>/g;
export const refLinks = (text) => text.replace(REF_TAG, (m, attrs) => {
  const file = /file="([^"]*)"/.exec(attrs)?.[1];
  if (!file) return m;
  const lines = /lines="([^"]*)"/.exec(attrs)?.[1];
  return `[${file.slice(file.lastIndexOf("/") + 1)}${lines ? `:${lines}` : ""}](<${file}>)`;
});

// A link's URL, read as: {kind: "web", url} | {kind: "ignore"} | {kind: "file", path, abs, folder, file}.
// A file is a file:// URL, ~/..., an absolute path or one relative to cwd; a #fragment, ?query or :line is dropped.
// `folder` is cwd when the file is under it (then `file` is relative), else the file's own directory.
export function resolveLink(url, cwd, home) {
  if (/^https?:\/\//i.test(url)) return { kind: "web", url };
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !/^file:/i.test(url)) return { kind: "ignore" }; // mailto:, custom schemes
  let path = url.replace(/^file:\/\//i, "").replace(/[?#].*$/, "");
  try { path = decodeURIComponent(path); } catch {}
  path = path.replace(/:\d+(?::\d+)?$/, "");
  if (path.startsWith("~/")) path = `${home}/${path.slice(2)}`;
  const base = cwd.replace(/\/+$/, "");
  const abs = path.startsWith("/") ? path : `${base}/${path.replace(/^\.\//, "")}`;
  const folder = abs.startsWith(base + "/") ? base : abs.slice(0, abs.lastIndexOf("/")) || "/";
  return { kind: "file", path, abs, folder, file: abs.slice(folder.length).replace(/^\//, "") };
}
