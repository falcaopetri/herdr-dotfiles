import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { splitDocument, flattenSvg, paletteFor, svgSize, cacheKey, hash } from "./doc.js";

const theme = { background: "#101010", foreground: "#eeeeee", muted: "#888888", dim: "#666666", surface: "#181818", raised: "#222222", border: "#333333", ansi4: "#3366ff" };

test("splits at mermaid fences and keeps the rest as Markdown", () => {
  const b = splitDocument("# T\n\n```mermaid\nflowchart TD\n A-->B\n```\n\ntext\n\n~~~mermaid\npie\n~~~\n");
  assert.deepEqual(b.map(x => x.type), ["md", "diagram", "md", "diagram"]);
  assert.equal(b[1].source, "flowchart TD\n A-->B");
  assert.ok(b[1].text.startsWith("```mermaid") && b[1].text.endsWith("```"));
});

test("a mermaid fence inside another code block is not a diagram", () => {
  const b = splitDocument("````md\n```mermaid\nA-->B\n```\n````\n");
  assert.deepEqual(b.map(x => x.type), ["md"]);
  const c = splitDocument("```js\nconst x = 1;\n```\n```mermaid\npie\n```");
  assert.deepEqual(c.map(x => x.type), ["md", "diagram"]);
});

test("an unclosed mermaid fence runs to the end; a closing fence needs the same char", () => {
  assert.equal(splitDocument("```mermaid\nA-->B\nC-->D")[0].source, "A-->B\nC-->D");
  assert.equal(splitDocument("```mermaid\nA\n~~~\nB\n```")[0].source, "A\n~~~\nB");
});

test("no diagrams: the whole text is one Markdown block", () => {
  assert.deepEqual(splitDocument("a\n\nb"), [{ type: "md", text: "a\n\nb" }]);
  assert.deepEqual(splitDocument(""), []);
});

test("flattenSvg resolves pele variables, helpers and color-mix", () => {
  const p = paletteFor(theme);
  const svg = '<svg width="10" height="20" style="max-width:100%;--_bg:var(--pele-bg,#fff);--_a:var(--pele-accent,#00f)"><rect fill="var(--_bg)" stroke="color-mix(in srgb,var(--_a) 50%,var(--_bg))" font-family="var(--pele-font,sans-serif)"/></svg>';
  const out = flattenSvg(svg, p);
  assert.ok(!/var\(|--_|color-mix/.test(out), out);
  assert.match(out, /fill="#101010"/);
  assert.match(out, /stroke="#223b88"/);
  assert.match(out, /Helvetica/);
});

test("svgSize and cache keys", () => {
  assert.deepEqual(svgSize('<svg viewBox="0 0 1 1" width="64" height="160">'), { width: 64, height: 160 });
  assert.equal(svgSize("<svg>"), null);
  const p = paletteFor(theme);
  assert.notEqual(cacheKey("a", p), cacheKey("b", p));
  assert.notEqual(cacheKey("a", p), cacheKey("a", paletteFor({ ...theme, background: "#fff" })));
  assert.equal(hash("x"), hash("x"));
});

const live = process.env.PELE_JS || `${process.env.HOME}/.config/herdr-app/mods/markdown-pele/pele.js`;
test("real pele output flattens completely", { skip: !existsSync(live) }, async () => {
  const { render } = await import(live);
  const p = paletteFor(theme);
  for (const src of ["flowchart TD\n A[x] --> B{y}\n subgraph s\n C\n end", "sequenceDiagram\n A->>B: hi", "pie title t\n \"a\":3\n \"b\":2",
    "gantt\n dateFormat YYYY-MM-DD\n section s\n t1 :a1, 2026-01-01, 3d", "mindmap\n root\n  a\n  b", "classDiagram\n A <|-- B", "stateDiagram-v2\n [*] --> A", "erDiagram\n A ||--o{ B : has"]) {
    const out = flattenSvg(render(src).svg, p);
    assert.ok(!/var\(|--_|color-mix/.test(out), src + "\n" + (out.match(/.{40}(var\(|--_|color-mix).{40}/) || [])[0]);
    assert.ok(svgSize(out), src);
  }
  assert.throws(() => render("flowchart TD\n A-->"));
});
