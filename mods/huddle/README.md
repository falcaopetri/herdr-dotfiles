# huddle: the "Espera você" panel

One docked panel with the open `decision` cards of all herdr-chat chats. Vendored from
[jotafurtado/herdr-huddle](https://github.com/jotafurtado/herdr-huddle) at commit `2afde5d`, `mods/huddle` only, by
**Jota Furtado**, MIT (`LICENSE`; icons: Lucide, `icons/LICENSE-lucide`). Its CLI, hooks and Claude plugin are not here
(they need Bun). What feeds it is the herdr-chat fork's `post_card` server (`bin/hc-cards-panel.mjs`), and
`integrations/cards-panel/` puts it in the layouts.

The first commit of this folder is upstream's, unchanged: `git log -p mods/huddle` shows everything below.

## Changes from upstream

- A card's answer goes to the chat as `[card C4] title`, then the answer (`cardReply` in `answers.js`), which closes the
  card there. An answer ending in `?` keeps it open and it waits here again, with its first age and no new sound.
- A card's Dismiss only takes it out of the panel (`data/huddle/dismissed/`): nothing is sent, it stays open in the chat.
- One list for all chats (no subtabs); All tabs is the default scope, and the panel stays open while any card waits.
- An answer is also delivered to a herdr-chat host with no tab (its terminal's `herdr-chat.chat` label), which
  upstream's "is an agent running there" guard would refuse.
- Each card is labelled with the chat's name (a rename, else its goal, else its title).
- No toast per question; no "Comment in Huddle" button on selections (`config.json` `commentChip: true` brings it back).
- Visible text in Portuguese; named "Espera você". Palette: "Espera você: abrir o painel".
- `props {quiet}` / `{role: "watch"}`: Herdr starts a mod's copy only when its block first shows, so a 0px watcher block
  opens the panel, sets the Dock badge and plays the sound.
