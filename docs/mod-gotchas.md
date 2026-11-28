# Mod runtime gotchas

Found by trying things in the window; the guide in `~/.config/herdr-app/AGENTS.md` does not say them.

- **Write a file under the app home in two steps:** `import { mkdir } from "fs/promises"` (it is not exported by `herdr`), `await mkdir(dir, { recursive: true })`, then `writeTextFile(path, text, null)`. Without the `mkdir` the write never settles and nothing reports an error.
- **`image()` takes a path relative to the app home** (`mods/<name>/.cache/x.svg`) and reads presentation attributes only: replace every `var(--x, fallback)` and `color-mix()` in an SVG by literal colors first.
- **A view may not redraw after a long `await`.** A prototype set `this.status`, called `cx.notify()` and the screen stayed on the first value although the work had finished (open question, see the Mermaid ticket). Show progress from a short step, not only from after the heavy one.
- **A big ES module imports fine** (`await import("./x.js")`, 729 KB worked); pele renders in the runtime with no DOM.
- **Debug with the window, not guesses:** a status line in the view plus `bin/shot` shows where an async mod stopped.
