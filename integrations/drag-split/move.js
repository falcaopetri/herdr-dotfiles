// Writes merge.js's edit: read the layout document, edit, write with the version read (a conflict reads again),
// then point the moved terminals' herdr.tab label at their new tab.
import { exec, run, notify, panes, appHome, readTextFile } from "herdr";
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

// herdr-chat restarts a moved chat's host (cutting a running turn) unless it has this line of my fork.
const CHAT_GUARD = "this.hostPane()?.tab === this.place.tab";

const newId = () => "s" + Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

export async function moveTab(from, into, side) {
  try {
    for (let i = 0; ; i++) {
      const { value, version } = await rpc("doc.get", { name: "herdr-app" });
      const edit = mergeTabs(value, { from, into, side, newId });
      if (!edit) throw new Error("the two tabs are not in this space's layout");
      if (edit.mods.includes("chat") && !(await readTextFile(`${appHome()}/mods/chat/main.js`))?.includes(CHAT_GUARD))
        throw new Error("this herdr-chat would restart the chat: move the herdr-chat pin first");
      try { await rpc("doc.set", { name: "herdr-app", value: edit.doc, version }); }
      catch (e) { if (e.kind === "conflict" && i < 3) continue; throw e; }
      for (const t of edit.terminals) {
        const r = await exec("hc", ["label", t, `herdr.space=${edit.space}`, `herdr.tab=${into}`]);
        if (r.code !== 0) throw new Error(`moved, but ${t} keeps its old label: ${(r.stderr || r.stdout).trim()}`);
      }
      run("tab.select", { id: into });
      // A zoomed pane would hide what just arrived.
      const zoomed = panes().find((p) => p.tab === into && p.zoomed);
      if (zoomed) run("pane.zoom", { pane: zoomed.pane });
      return;
    }
  } catch (e) {
    notify({ title: "Couldn't split the tab", body: String(e?.message ?? e), level: "error" });
  }
}
