// markdown-pele: a Markdown file shown rendered, with every ```mermaid block drawn as a diagram of any Mermaid type.
// Open: herdr-app do tab.new '{"mod":"markdown-pele","props":{"file":"/abs/path.md"}}'  (same props as file-editor).
// Diagrams are rendered by pele (obsidianmd/pele, MIT; ./pele.js is fetched by install.sh, not versioned), recolored with
// the Herdr theme and drawn with image(). Reads: the file shown and ./pele.js. Writes: its own .cache/ (SVG per hash of
// source + colors), and for cmd+shift+t its tab (localStorage; shared state once closed: closed-tabs.js). Never the file.
import { View, div, image } from "gpui-kit";
import { v_flex, TextView } from "gpui-base";
import { theme, props, appHome, readTextFile, writeTextFile, watchFolder, exec, spaces, panes, shared, setShared } from "herdr";
import { mkdir } from "fs/promises";
import { splitDocument, paletteFor, cacheKey, flattenSvg, svgSize, FONT } from "./doc.js";
import { KEY, TabNote } from "./closed-tabs.js";

const CACHE_DIR = "mods/markdown-pele/.cache";   // relative to the app home, as image() wants
const MAX_SOURCE = 60000;                        // characters of one diagram

export default class MarkdownPele extends View {
  init(_props, cx) {
    this.file = String(props()?.file || "");
    this.blocks = [];          // [{ type: "md", text } | { type: "diagram", source, text, key, state: "pending" | "ready" | "error", ... }]
    this.done = new Map();     // cache key -> { path, width, height } | { error }: kept across reloads, no flicker on edit
    this.text = null; this.textSig = null; this.sig = null;
    this.error = null; this.loading = !!this.file; this.token = 0; this.closed = false; this.watching = null;
    this.note = new TabNote("markdown-pele", localStorage, spaces(), panes(), Date.now());   // the tab this copy sits in, for cmd+shift+t
    if (!this.file) { this.error = 'No file: open with props {"file": "/path/to/file.md"}.'; return; }
    this.sig = JSON.stringify(paletteFor(theme()));
    this.watch(cx);
    this.load(cx);
  }

  async close() {
    const kept = this.note.close(shared(KEY), [], { file: this.file }, spaces(), Date.now());
    if (kept) setShared(KEY, kept);
    this.closed = true; this.watching?.cancel?.();
  }

  /** Re-reads the file and draws what changed. `cx` is always the one of the current callback (never kept). */
  load(cx) {
    const token = ++this.token, sig = this.sig = JSON.stringify(paletteFor(theme()));
    // Every async step goes through cx.spawn and uses the cx it hands over: a cx kept from init() does not reach the view.
    cx.spawn(async cx => {
      const stale = () => this.closed || token !== this.token;
      try {
        const text = await readTextFile(this.file);
        if (stale()) return;
        if (text === null) throw new Error(`Cannot read ${this.file}`);
        if (text === this.text && sig === this.textSig) { this.loading = false; cx.notify(); return; }
        this.text = text; this.textSig = sig; this.error = null;
        const palette = paletteFor(theme());
        this.blocks = splitDocument(text).map(b => {
          if (b.type !== "diagram") return b;
          const key = cacheKey(b.source, palette);
          return { ...b, key, ...(this.done.get(key) ? this.state(this.done.get(key)) : { state: "pending" }) };
        });
        this.loading = false;
        cx.notify();                                   // text and placeholders first, then one diagram at a time
        await mkdir(`${appHome()}/${CACHE_DIR}`, { recursive: true });
        await exec("find", [`${appHome()}/${CACHE_DIR}`, "-name", "*.svg", "-mtime", "+30", "-delete"]).catch(() => {});   // the disk cache would grow forever
        for (const b of this.blocks) {
          if (b.type !== "diagram" || b.state !== "pending") continue;
          if (stale()) return;
          const result = await this.diagram(b.source, b.key, palette).catch(e => ({ error: String(e?.message || e) }));
          if (stale()) return;
          if (!result.error) this.done.set(b.key, result);   // errors are not kept: fixing pele.js or the source must retry
          Object.assign(b, this.state(result));
          cx.notify();
        }
        if (this.done.size > 200) for (const k of [...this.done.keys()].slice(0, 100)) this.done.delete(k);
      } catch (e) {
        if (!stale()) { this.error = String(e?.message || e); this.loading = false; cx.notify(); }
      }
    });
  }

  state(result) { return result.error ? { state: "error", error: result.error } : { state: "ready", ...result }; }

  /** Cache first (one file read); otherwise pele, flattened to theme colors, written to the cache. */
  async diagram(source, key, palette) {
    if (source.length > MAX_SOURCE) throw new Error(`The diagram is too large (${MAX_SOURCE} characters).`);
    if (!source.trim()) throw new Error("The diagram is empty.");
    const path = `${CACHE_DIR}/${key}.svg`, full = `${appHome()}/${path}`;
    let svg = await readTextFile(full);
    let size = svg && svgSize(svg);
    if (!size) {
      let pele;
      try { pele = await (this.pele ??= import("./pele.js")); }
      catch (e) { this.pele = null; throw new Error("pele.js is missing from this mod: run ./install.sh in herdr-dotfiles."); }
      svg = flattenSvg(pele.render(source).svg, palette, FONT);
      size = svgSize(svg);
      if (!size) throw new Error("The diagram has no usable size.");
      await writeTextFile(full, svg, null).catch(async e => { if (await readTextFile(full) === null) throw e; });
    }
    return { path, width: size.width, height: size.height };
  }

  /** Reload when the file changes (an atomic save shows up as an event on the folder). */
  watch(cx) {
    const dir = this.file.replace(/\/[^/]*$/, "") || "/", base = this.file.slice(this.file.lastIndexOf("/") + 1);
    cx.spawn(async cx => {
      try {
        while (!this.closed) {
          this.watching = watchFolder(dir);
          const changed = await this.watching;
          if (this.closed || !changed.length) return;
          if (changed.some(p => p === this.file || p.endsWith("/" + base) || p === "/" || p === dir)) this.load(cx);
        }
      } catch (e) {
        if (!this.closed) { this.error = `Cannot watch ${dir}: ${String(e?.message || e)}`; cx.notify(); }
      }
    });
  }

  render(cx) {
    const t = theme();
    if (this.file && this.sig && !this.loading && JSON.stringify(paletteFor(t)) !== this.sig) this.load(cx);   // theme changed: re-color
    const root = v_flex().id("markdown-pele").size_full().min_h(0).min_w(0).bg(t.background).text_color(t.foreground)
      .overflow_y_scrollbar().p(16).gap(12);
    if (this.error) root.child(div().flex_none().text_size(13).text_color(t.ansi1).child(this.error));
    if (this.loading) root.child(div().flex_none().text_size(13).text_color(t.muted).child("Loading..."));
    this.blocks.forEach((b, i) => {
      if (b.type === "md") {
        root.child(TextView.markdown(`mp-md-${i}`, b.text).selectable(true).scrollable(false).w_full().flex_none()
          .text_size(13).text_color(t.foreground));
      } else if (b.state === "ready") {
        // The scrollbar wrapper otherwise takes the full available height.
        root.child(div().id(`mp-diagram-${i}`).w_full().h(b.height).flex_none().overflow_x_scrollbar()
          .child(image(b.path).w(b.width).h(b.height)));
      } else if (b.state === "error") {
        root.child(v_flex().gap(6).flex_none().text_size(12)
          .child(div().text_color(t.ansi1).child(`Mermaid: ${b.error}`))
          .child(TextView.markdown(`mp-src-${i}`, b.text).selectable(true).scrollable(false).w_full()));
      } else {
        root.child(div().flex_none().h(48).flex().items_center().text_size(12).text_color(t.muted).child("Drawing diagram..."));
      }
    });
    // Painted, so on screen: the only moment the tab on screen is known to be this view's.
    return v_flex().id("reopen-paint").size_full().min_h(0).min_w(0)
      .on_size_change(() => this.note.painted(spaces(), panes()))
      .child(root);
  }
}
