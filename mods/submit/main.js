// Submit a bug or feature request about this Herdr setup: appends a line to requests.md in the
// herdr-dotfiles repo (`- [ ] YYYY-MM-DD HH:MM · bug|feature · text`). The agent working in the repo reads the
// open entries as the backlog and ticks them. Same idea as the Submit button in Plate.
// The repo path comes from <app home>/dotfiles-path, written by install.sh.
// Based on Herdr's shipped `prompt` mod (Apache-2.0).

import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextareaState, Textarea } from "gpui-base";
import { appHome, closeOverlay, exec, notify, pickFiles, props, readTextFile, shared, theme, writeTextFile } from "herdr";

const pad = (n) => String(n).padStart(2, "0");
const stamp = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const IMAGE = /\.(png|jpe?g|gif|webp|bmp|heic|svg)$/i;

// A bug someone else must reproduce needs the same facts every time. The text field starts as a prompt for them,
// and a `ctx:` line (layout on screen, machine, macOS, app version, herdr-chat pin) is added on submit so "works here, not at work" is visible.
const PLACEHOLDER = {
  bug: "What did you do (steps)? What did you expect? What happened instead? Always or sometimes? Which screen: chat, sidebar, tasks...?",
  feature: "What should it do, and why? What do you do today instead?",
};
const sh = async (cmd, args) => {
  try { const r = await exec(cmd, args); return r?.code ? "" : String(r?.stdout ?? "").trim(); } catch { return ""; }
};
async function context(where) {
  const host = await sh("scutil", ["--get", "ComputerName"]);
  const mac = await sh("sw_vers", ["-productVersion"]);
  const app = (await sh("herdr-app", ["--version"])) || (await sh("/Users/falcaopetri/.local/bin/herdr-app", ["--version"]));
  const pinText = (await readTextFile(`${where}/herdr-chat.pin`)) ?? "";
  const pin = (pinText.split("\n").filter((l) => l && !l.startsWith("#")).pop() ?? "").split(/\s+/)[1] ?? "";
  const layout = shared("layout");
  return [layout && `layout ${layout}`, host && `host ${host}`, mac && `macOS ${mac}`, app, pin && `herdr-chat pin ${pin.slice(0, 7)}`].filter(Boolean).join(" · ");
}
const baseName = (p) => p.split("/").pop();

export default class Submit extends View {
  init(_props, cx) {
    this.kind = "bug";
    this.error = "";
    this.images = []; // absolute source paths, copied into <repo>/requests-assets/ on submit
    this.input = TextareaState.new({ placeholder: PLACEHOLDER.bug });
    this.input.set_auto_grow(2, 8);
    this.inputFocused = true;
    this.input.on("submit", (e, cx) => { if (e?.shift) { this.input.replace("\n"); cx.notify(); } else this.submit(cx); });
    this.input.on("focus", (_e, cx) => { this.inputFocused = true; cx.notify(); });
    this.input.on("blur", (_e, cx) => { this.inputFocused = false; cx.notify(); });
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    this.handle = cx.focus_handle();
  }

  // The text field takes text only (the mod API has no image clipboard read), so images come from a file picker
  // or from files dropped on the dialog.
  addImages(paths, cx) {
    const ok = (paths ?? []).filter((p) => IMAGE.test(p) && !this.images.includes(p));
    if ((paths ?? []).length && !ok.length) this.error = "Only image files can be attached.";
    else this.error = "";
    this.images.push(...ok);
    this.input.focus();
    cx.notify();
  }

  attach(cx) {
    cx.spawn(async (cx) => {
      try { this.addImages(await pickFiles({ prompt: "Attach", multiple: true }), cx); }
      catch (e) { this.error = String(e?.message ?? e); cx.notify(); }
    });
  }

  submit(cx) {
    // Keep line breaks: continuation lines are indented so they stay inside the list item.
    const text = this.input.value().replace(/[ \t]+\n/g, "\n").trim().replace(/\n{2,}/g, "\n").replace(/\n/g, "\n  ");
    if (!text && !this.images.length) return;
    const overlay = props()?.overlay;
    cx.spawn(async (cx) => {
      try {
        const where = (await readTextFile(`${appHome()}/dotfiles-path`))?.trim();
        if (!where) throw new Error("no dotfiles-path: run ./install.sh");
        const links = [];
        if (this.images.length) {
          const dir = `${where}/requests-assets`;
          await exec("mkdir", ["-p", dir]);
          const tag = stamp().replace(/[- :]/g, "").replace(/^(\d{8})(\d{4})$/, "$1-$2");
          for (const src of this.images) {
            const name = `${tag}-${this.images.indexOf(src) + 1}-${baseName(src).replace(/[^A-Za-z0-9._-]+/g, "-")}`;
            const r = await exec("cp", [src, `${dir}/${name}`]);
            if (r?.code) throw new Error(`could not copy ${baseName(src)}: ${(r.stderr ?? "").trim()}`);
            links.push(`![](requests-assets/${name})`);
          }
        }
        const ctx = await context(where);
        const entry = [text, links.join(" "), ctx && `ctx: ${ctx}`].filter(Boolean).join("\n  ");
        const file = `${where}/requests.md`;
        const old = await readTextFile(file);
        const head = old === null ? "# Requests\n\nBugs and feature requests about this setup, from the Submit dialog (`cmd+e` then `b`). Open ones are `- [ ]`.\n\n" : old.replace(/\n*$/, "\n");
        await writeTextFile(file, `${head}- [ ] ${stamp()} · ${this.kind} · ${entry}\n`, old);
        closeOverlay(overlay);
        notify({ title: "Submitted", body: `${this.kind}: ${(text || "image").replace(/\n\s*/g, " ")}`, level: "info", timeout: 3000 });
      } catch (e) {
        this.error = String(e?.message ?? e);
        cx.notify();
      }
    });
  }

  key(e, cx) {
    if (e.key === "escape") { closeOverlay(props()?.overlay); cx.stop_propagation(); }
  }

  render() {
    const t = theme();
    const button = (id, text, primary, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8)
      .border_1().border_color(primary ? t.solid : t.input).bg(primary ? t.solid : t.raised)
      .text_color(primary ? t.solid_foreground : t.foreground).text_size(12.5).font_medium().cursor_pointer()
      .hover(s => s.opacity(0.88)).on_click(action).child(text);
    const tab = (kind) => h_flex().id(`kind-${kind}`).h(28).px(12).items_center().rounded(7).cursor_pointer()
      .text_size(12.5).border_1()
      .border_color(this.kind === kind ? t.accent : t.input)
      .bg(this.kind === kind ? t.raised : t.background)
      .text_color(this.kind === kind ? t.foreground : t.dim)
      .on_click((_e, cx) => { this.kind = kind; this.input.set_placeholder?.(PLACEHOLDER[kind]); this.input.focus(); cx.notify(); }).child(kind);
    return v_flex().id("submit").track_focus(this.handle).on_key_down((e, cx) => this.key(e, cx))
      .on_drop((e, cx) => this.addImages(e.paths, cx))
      .w_full().min_h(0).p(18).bg(t.popover).text_color(t.foreground)
      .child(h_flex().items_center().child(div().flex_1().text_size(15).font_semibold().child("Submit a request"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(h_flex().pt(16).gap(8).child(tab("bug")).child(tab("feature")))
      .child(div().pt(12))
      .child(Textarea.new(this.input).px(10).py(8).rounded(9).border_1().border_color(this.inputFocused ? t.accent : t.input).bg(t.background).text_size(12.8).text_color(t.foreground))
      .child(h_flex().pt(8).gap(8).items_center().flex_wrap()
        .child(h_flex().id("attach").h(24).px(10).items_center().rounded(6).border_1().border_color(t.input).bg(t.raised)
          .text_size(11.5).cursor_pointer().hover(s => s.opacity(0.88)).on_click((_e, cx) => this.attach(cx)).child("Attach image…"))
        .children(this.images.map((p, i) => h_flex().id(`img-${i}`).h(24).px(8).gap(6).items_center().rounded(6).bg(t.raised)
          .text_size(11.5).text_color(t.dim).cursor_pointer().hover(s => s.opacity(0.7))
          .on_click((_e, cx) => { this.images.splice(i, 1); cx.notify(); }).child(`${baseName(p)}  ×`))))
      .child(div().pt(6).text_size(11.5).text_color(this.error ? t.danger ?? "#e5484d" : t.dim)
        .child(this.error || (this.kind === "bug" ? "A screenshot or the exact text helps. Say if you saw it only on the work machine. " : "") + "Enter: submit · Shift+Enter: new line. Layout, machine and versions are added automatically."))
      .child(h_flex().pt(20).gap(8).justify_end()
        .child(button("submit-cancel", "Cancel", false, () => closeOverlay(props()?.overlay)))
        .child(button("submit-ok", "Submit", true, (_e, cx) => this.submit(cx))));
  }
}
