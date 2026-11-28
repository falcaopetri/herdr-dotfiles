// Pure helpers of the markdown-pele mod (no Herdr API): split a document at its mermaid fences, hash a render
// request, and turn pele's SVG (CSS variables) into one that image() can draw. Tested by doc.test.js (node --test).

/** Bump when flatten() or the way colors are chosen changes: it is part of every cache key. */
export const RENDER_VERSION = 1;

/** The SVG loader resolves real family names and the generic sans-serif, but not system-ui. */
export const FONT = "'Helvetica Neue', 'Segoe UI', Arial, 'Noto Sans', sans-serif";
export const FONT_MONO = "Menlo, 'SF Mono', Consolas, monospace";

/**
 * Splits Markdown into [{ type: "md", text } | { type: "diagram", source, text }] at ```mermaid / ~~~mermaid fences.
 * `text` of a diagram is the whole fence (for showing the source when it fails). Other fenced blocks are left alone,
 * so a ```mermaid inside a ````md example stays text. An unclosed mermaid fence runs to the end of the document.
 */
export function splitDocument(text) {
  const lines = String(text).split("\n");
  const blocks = [];
  let md = [];
  const flush = () => { if (md.length) { const t = md.join("\n"); if (t.trim()) blocks.push({ type: "md", text: t }); md = []; } };
  let i = 0;
  while (i < lines.length) {
    const open = /^( {0,3})(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/.exec(lines[i]);
    if (!open) { md.push(lines[i++]); continue; }
    const fence = open[2], isMermaid = open[3].toLowerCase() === "mermaid";
    const closes = line => { const m = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line); return !!m && m[1][0] === fence[0] && m[1].length >= fence.length; };
    let j = i + 1;
    while (j < lines.length && !closes(lines[j])) j++;
    const end = Math.min(j, lines.length - 1);
    if (isMermaid) {
      flush();
      blocks.push({ type: "diagram", source: lines.slice(i + 1, j).join("\n"), text: lines.slice(i, end + 1).join("\n") });
    } else md.push(...lines.slice(i, end + 1));
    i = end + 1;
  }
  flush();
  return blocks;
}

/** Two 32-bit hashes plus the length: a file name, not a security measure. */
export function hash(s) {
  let h = 2166136261, other = 5381;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 16777619); other = Math.imul(other, 33) ^ s.charCodeAt(i); }
  return (h >>> 0).toString(36) + (other >>> 0).toString(36) + "-" + s.length;
}

/** The Herdr theme colors a diagram uses, as pele's variable names. */
export function paletteFor(t) {
  const ansi = i => t["ansi" + i] || t.accent;
  return {
    bg: t.background, fg: t.foreground, muted: t.muted, line: t.dim, surface: t.surface || t.background,
    "surface-alt": t.raised || t.border, border: t.border, accent: ansi(4), error: ansi(1), critical: ansi(1),
    "series-1": ansi(4), "series-2": ansi(2), "series-3": ansi(3), "series-4": ansi(5),
    "series-5": ansi(6), "series-6": ansi(1), "series-7": ansi(12), "series-8": ansi(10),
  };
}

/** Cache key (a file name) of one rendering: the source, the colors and the version of this code. */
export function cacheKey(source, palette) { return hash(JSON.stringify([RENDER_VERSION, source, palette, FONT])); }

const hex = c => {
  const m = /^#([0-9a-f]{3,8})$/i.exec(String(c).trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3 || h.length === 4) h = [...h].map(x => x + x).join("");
  if (h.length !== 6 && h.length !== 8) return null;
  return [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16));
};
const toHex = rgb => "#" + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

/** color-mix(in srgb, A p%, B) with hex colors, the only form pele writes. */
function mix(a, pa, b) {
  const x = hex(a), y = hex(b);
  if (!x || !y) return a;
  const p = pa === undefined ? 0.5 : Math.max(0, Math.min(1, +pa / 100));
  return toHex(x.map((v, k) => v * p + y[k] * (1 - p)));
}

/**
 * pele's SVG draws with CSS variables (`var(--pele-bg, #fff)`, a chain of `--_x` helpers, color-mix); the SVG loader of
 * image() reads none of that. Replaces each by a literal color of `palette` (or pele's own fallback) and the fonts by
 * sans-serif / monospace families it can resolve.
 */
export function flattenSvg(svg, palette, font = FONT) {
  svg = svg.replace(/var\(--pele-([\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_, k, fb) =>
    k === "font" ? font.replace(/"/g, "'") : k === "font-mono" ? FONT_MONO : (palette[k] ?? ((fb ?? "").trim() || palette.accent)));
  const vars = {};
  for (const m of svg.matchAll(/(--_\w+):([^;"]+)/g)) vars[m[1]] = m[2].trim();
  for (let i = 0; i < 6; i++) svg = svg.replace(/var\((--_\w+)(?:\s*,\s*[^)]*)?\)/g, (_, k) => vars[k] ?? "currentColor");
  for (let i = 0; i < 3; i++) svg = svg.replace(/color-mix\(\s*in srgb\s*,\s*(#[0-9a-f]{3,8})(?:\s+([\d.]+)%)?\s*,\s*(#[0-9a-f]{3,8})(?:\s+[\d.]+%)?\s*\)/gi, (_, a, p, b) => mix(a, p, b));
  // Helper definitions refer to each other and to color-mix; resolve the definitions' own text first, then drop them.
  svg = svg.replace(/--_\w+:[^;"]+;?/g, "");
  return svg;
}

/** width and height of the root <svg>, or null. */
export function svgSize(svg) {
  const num = name => +(new RegExp(`<svg[^>]*\\s${name}="([\\d.]+)"`).exec(svg)?.[1] ?? 0);
  const width = num("width"), height = num("height");
  return width > 0 && height > 0 && width <= 32768 && height <= 32768 ? { width, height } : null;
}
