# cards-panel

Docks `mods/huddle` (the "Espera você" panel) in the `shepherdr-files` and `cockpit` layouts: a `cards` block in the
side panel's stack and a 0px `cards-watch` block that opens it when a card of the tab on screen arrives. Open it by hand
with the palette entry "Espera você: abrir o painel". See `mods/huddle/README.md`.

The cards only arrive with a herdr-chat pin that has `bin/hc-cards-panel.mjs`. Not covered: `cockpit-chat`; a cockpit
update rewrites `layouts/cockpit.json`, so run `./install.sh` again.
