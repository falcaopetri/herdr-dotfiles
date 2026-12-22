# Mod runtime gotchas

Found by trying things in the window; the guide in `~/.config/herdr-app/AGENTS.md` does not say them.

- **Write a file under the app home in two steps:** `import { mkdir } from "fs/promises"` (it is not exported by `herdr`), `await mkdir(dir, { recursive: true })`, then `writeTextFile(path, text, null)`. Without the `mkdir` the write never settles and nothing reports an error.
- **`image()` takes a path relative to the app home** (`mods/<name>/.cache/x.svg`) and reads presentation attributes only: replace every `var(--x, fallback)` and `color-mix()` in an SVG by literal colors first.
- **Never keep the `cx` from `init()` for use after an `await`:** `cx.notify()` on it does not reach the view. Run async work inside `cx.spawn(async cx => …)` and use the `cx` it hands over (as `preview-plus` and `markdown-pele` do). pele's `render()` is synchronous, so notify and do a real `await` (a file read) before each diagram so the placeholder paints first.
- **A big ES module imports fine** (`await import("./x.js")`, 729 KB worked); pele renders in the runtime with no DOM.
- **Debug with the window, not guesses:** a status line in the view plus `bin/shot` shows where an async mod stopped.
- **`bin/playground open` runs `rsync --delete` from the real home:** a test mod created in `~/.config/herdr-app-<name>/mods/` before it is wiped. Open the playground first, then write the mod.
- **`mod.open` toggles** (`herdr-app do mod.open '{"name":"x"}'` again closes it); an overlay mod's size is `"overlay": {"width", "height"}` in `mod.json`.
- **`TextView` comes from `"gpui-base"`**, not `"gpui-kit"` (`import { TextView } from "gpui-base"`); `div`, `View` come from `"gpui-kit"`.
- **The playground shares `~/.config/shepherdr`** with the main window (`docs/agents/shepherdr-fork.md`).

## Feeding a playground chat without typing

Never type into a window (osascript keystrokes go to whichever app is frontmost). Instead:
- In the playground home's `mods/chat/config.json` point `claude` at the fork's `tests/fake-claude/fake-claude.mjs` and, to test host changes, `host` at the worktree's `bin/herdr-chat-host`. Open the chat tab with `hostEnv` `{FAKE_CLAUDE_SCENARIO, CLAUDE_CONFIG_DIR, HC_CARDS_FILE}`.
- Send the first message with `bin/playground-send <data/herdr-chat/chats/<chat>.json> "<text>"`.
- `bin/try-worktree` diffs against the pin, so it fails on top of `mine`: `rsync -a --exclude config.json <worktree>/herdr-app/mods/chat/ $HERDR_APP_HOME/mods/chat/`. `try-worktree --revert` restores `config.json` too: re-point `claude`/`host` after.
- `herdr-app do chat.<cmd>` goes to the FOCUSED chat, which in a playground copy can be a view of a real session.
