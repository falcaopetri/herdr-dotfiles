// Writes merge.js's edit: read the layout document, edit, write with the version read (a conflict reads again),
// then point the moved terminals' herdr.tab label at their new tab.
import { exec, run, notify } from "herdr";
import { mergeTabs } from "./merge.js";

const HELLO = '{"jsonrpc":"2.0","id":1,"method":"hello","params":{"generation":1}}';
const q = (s) => `'${String(s).replace(/'/g, "'\\''")}'`;

async function rpc(method, params) {
  const req = JSON.stringify({ jsonrpc: "2.0", id: 2, method, params });
  const r = await exec("/bin/sh", ["-c", `printf '%s\\n' ${q(HELLO)} ${q(req)} | hc connect`]);
  const res = r.stdout.trim().split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((x) => x?.id === 2);
  if (!res || res.error) throw Object.assign(new Error(res?.error?.message ?? (r.stderr.trim() || `${method}: no answer`)), { kind: res?.error?.data?.kind });
  return res.result;
}

const newId = () => "s" + Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

export async function moveTab(from, into, side) {
  try {
    for (let i = 0; ; i++) {
      const { value, version } = await rpc("doc.get", { name: "herdr-app" });
      const edit = mergeTabs(value, { from, into, side, newId });
      if (!edit) throw new Error("the two tabs are not in this space's layout");
      try { await rpc("doc.set", { name: "herdr-app", value: edit.doc, version }); }
      catch (e) { if (e.kind === "conflict" && i < 3) continue; throw e; }
      for (const t of edit.terminals) await exec("hc", ["label", t, `herdr.space=${edit.space}`, `herdr.tab=${into}`]);
      run("tab.select", { id: into });
      return;
    }
  } catch (e) {
    notify({ title: "Couldn't split the tab", body: String(e?.message ?? e), level: "error" });
  }
}
