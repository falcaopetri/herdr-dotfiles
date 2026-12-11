// Omnisearch (⌘⇧O): a popup that finds a file by its NAME in the folder of the session it was opened
// over (the focused terminal's folder), newest modified first. Type to filter (every word typed must
// be in the name, any case); ↑/↓ move, Enter or a click opens the file in file-editor as a tab
// (tab.new with props {folder, file}, as the chat's file links do), Esc closes. Cloned from Shepherdr's
// jump popup (layout modelled on it), no code copied. Local folders only. Listing and order:
// search.js (tested by search.test.js).

import { View, div } from "gpui-kit";
import { h_flex, v_flex, InputState, Input, VirtualListScrollHandle, v_virtual_list, Scrollbar } from "gpui-base";
import { exec, focused, spaces, run, theme, props, closeOverlay, home } from "herdr";
import { LIST_SCRIPT, parseListing, findFiles, relativeTime } from "./search.js";

const SHOWN = 100; // rows drawn; the status line says how many match
const ROW = 44;

export default class Omnisearch extends View {
  init(_props, cx) {
    // The session's folder as the popup opens: the focused terminal's, else the shown space's.
    this.folder = focused()?.cwd ?? spaces().find((s) => s.active)?.folder ?? null;
    // Why nothing is listed, if so: a remote space (not supported yet), home or the root (too many files).
    const f = focused();
    const space = spaces().find((s) => s.id === f?.space) ?? spaces().find((s) => s.active);
    if (this.folder === "") this.folder = home(); // "" is the machine's home
    if (this.folder) this.folder = this.folder.replace(/\/+$/, "") || "/"; // no doubled slash in the file path
    const at = this.folder || null;
    this.blocked = !this.folder ? (space?.machine ? "Remote folders are not listed yet." : "No folder for this session.")
      : space?.machine ? "Remote folders are not listed yet."
      : at === "/" || at === home() || home().startsWith(at + "/") ? "Open a session in a project folder: home, the root and their parents are too big to list."
      : null;
    this.files = null; // null while the folder is read
    this.filtered = null; // the matches for the query, kept until it changes
    this.error = null;
    this.sel = 0;
    this.rows = [];
    this.scroll = VirtualListScrollHandle.new();
    this.input = InputState.new({ placeholder: "Find a file by name" });
    this.input.on("change", (_e, cx) => { this.sel = 0; this.filtered = null; cx.notify(); });
    this.input.on("submit", (_e, cx) => this.open(this.rows[this.sel], cx));
    this.input.focus();
    cx.timer.after(0, () => this.input.focus());
    cx.timer.after(600, () => this.input.focus());
    if (this.blocked) this.files = [];
    else cx.spawn(async (cx) => this.read(cx));
  }

  close() { this.input.release(); this.scroll.release(); }

  // The folder's file names, newest first (search.js LIST_SCRIPT). Local only.
  async read(cx) {
    try {
      const r = await exec("sh", ["-c", LIST_SCRIPT], { cwd: this.folder, timeout: 20000 });
      this.files = parseListing(r.stdout);
    } catch (e) {
      this.files = [];
      this.error = String(e?.message ?? e);
    }
    cx.notify();
  }

  // Opens the file in file-editor as a tab and closes the popup. file-editor reuses a tab already on it.
  open(r, cx) {
    if (!r || !this.folder) return;
    closeOverlay(props().overlay);
    run("tab.new", { mod: "file-editor", props: { folder: this.folder, file: `${this.folder}/${r.path}` } });
  }

  // Rows take no handlers: the list says which one was pressed (on_item_click).
  row(r, on, t) {
    return h_flex().w_full().h(ROW).px(6).child(
      h_flex().flex_1().min_w(0).h_full().px(8).gap(10).items_center().rounded(6).cursor_pointer()
      .when(on, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().min_w(0).truncate().text_size(13).text_color(t.foreground).child(r.name))
        .child(div().min_w(0).truncate().text_size(11).text_color(t.dim).child(r.dir || "./")))
      .child(div().flex_none().text_size(11).text_color(t.dim).child(relativeTime(r.mtime))));
  }

  draw() {
    const t = theme();
    const q = this.input.value().trim();
    if (!this.filtered && this.files) this.filtered = findFiles(this.files, q);
    const all = this.filtered ?? [];
    this.rows = all.slice(0, SHOWN).map((r) => ({ ...r, dir: r.path.includes("/") ? r.path.slice(0, r.path.lastIndexOf("/")) : "" }));
    if (this.sel >= this.rows.length) this.sel = Math.max(0, this.rows.length - 1);
    const move = (d, cx) => {
      if (!this.rows.length) return;
      this.sel = Math.max(0, Math.min(this.rows.length - 1, this.sel + d));
      this.scroll.scroll_to_item(this.sel);
      cx.notify();
    };
    let body;
    if (this.blocked) body = this.blocked;
    else if (this.error) body = `Could not read ${this.folder}: ${this.error}`;
    else if (this.files === null) body = "Reading file names…";
    else if (!this.rows.length) body = q ? "No file name matches." : "No files in this folder.";
    const status = this.blocked || this.error || this.files === null || !this.rows.length ? null
      : all.length > SHOWN ? `${SHOWN} of ${all.length} files, newest first` : `${all.length} file${all.length === 1 ? "" : "s"}, newest first`;
    return v_flex().id("omnisearch").w_full().bg(t.popover).text_size(13)
      .on_key_down((e, cx) => {
        if (e.key === "escape") { closeOverlay(props().overlay); cx.stop_propagation(); return; }
        if (e.key === "down") move(1, cx);
        else if (e.key === "up") move(-1, cx);
        else return;
        cx.stop_propagation();
      })
      .child(h_flex().h(48).flex_none().px(16).gap(10).items_center().border_b(1).border_color(t.border)
        .child(Input.new(this.input).flex_1().h_full().text_size(14).text_color(t.foreground)))
      .child(h_flex().h(22).flex_none().px(16).items_center().text_size(11).text_color(t.dim).child(status ?? ""))
      .child(body
        ? div().h(120).px(16).pt(12).text_color(t.dim).child(body)
        : div().relative().h(Math.min(360, this.rows.length * ROW) + 8).py(4)
        .child(v_virtual_list("omnisearch-list", this.rows.length, ROW,
          (i) => this.rows[i].path, (range) => this.rows.slice(range.start, range.end).map((r, k) => this.row(r, range.start + k === this.sel, t)))
          .track_scroll(this.scroll).size_full()
          .on_item_click((key, cx) => this.open(this.rows.find((r) => r.path === key), cx)))
        .child(Scrollbar.vertical("omnisearch-list").absolute().inset_0()));
  }

  render() {
    return this.draw();
  }
}
