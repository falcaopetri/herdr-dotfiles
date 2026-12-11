// Pure helpers of the omnisearch mod (no Herdr API): the shell listing of the session's folder, its
// parse, the match on file names and the order (newest modified first). Tested by search.test.js (node --test).

// Run in the folder (exec with cwd). Every regular file below it, as "<mtime epoch> <path>" lines
// (paths start with "./"), newest first, at most 20000. Hidden folders and node_modules are skipped.
// Hidden files stay; a Library folder at the top is skipped too (macOS's, in a home folder). Names with a newline
// come out as two lines and are dropped by parseListing (a limit). BSD stat (macOS) and GNU stat (Linux) take different options, so the script picks one.
export const LIST_SCRIPT = [
  'if stat -c %Y . >/dev/null 2>&1; then',
  '  find . \\( -type d \\( -name ".?*" -o -name node_modules \\) -o -type d -path ./Library \\)  -prune -o -type f -exec stat -c "%Y %n" {} + 2>/dev/null',
  'else',
  '  find . \\( -type d \\( -name ".?*" -o -name node_modules \\) -o -type d -path ./Library \\)  -prune -o -type f -exec stat -f "%m %N" {} + 2>/dev/null',
  'fi | sort -rn | head -n 20000; true',
].join("\n");

// The listing's text -> [{ path, name, mtime }], path relative to the folder ("sub/a.md"), mtime in ms.
export function parseListing(text) {
  const out = [];
  for (const line of String(text ?? "").split("\n")) {
    const m = /^(\d+) (\.\/.+)$/.exec(line.replace(/\r$/, ""));
    if (!m) continue;
    const path = m[2].slice(2);
    out.push({ path, name: path.split("/").pop(), mtime: Number(m[1]) * 1000 });
  }
  return out;
}

// Every word typed must be in the file's NAME (not its folders, not its contents), any case. Newest
// modified first; equal times by path. An empty query lists every file.
export function findFiles(entries, query) {
  const words = String(query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return entries
    .filter((e) => words.every((w) => e.name.toLowerCase().includes(w)))
    .sort((a, b) => b.mtime - a.mtime || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

// "now", "5m ago", "3h ago", "2d ago", else the date.
export function relativeTime(mtime, now = Date.now()) {
  const m = Math.floor((now - mtime) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  if (m < 10080) return `${Math.floor(m / 1440)}d ago`;
  return new Date(mtime).toLocaleDateString();
}
