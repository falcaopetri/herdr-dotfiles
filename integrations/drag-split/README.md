# drag-split: drag a tab onto the panes to split it with the shown tab (HD-52)

Herdr 0.1.21 has no command that moves a pane or a tab into another tab (`pane.swap` stays inside one tab, the
top-centre grip too). This patch adds the gesture to Shepherdr's tab bar (`tabs-tasks`): drag a tab down onto the
panes and release. The nearest edge of the panes picks the side (left, right, above, below); the bar says which while
you drag. The whole tab moves, splits and mod panes included, and its programs keep running. Dragging along the bar
still reorders.

- `merge.js` (pure, `merge.test.js`): the drop side and the edit of the core's layout document (`herdr-app`).
- `move.js`: writes it with `hc connect` (`doc.get`, `doc.set` with the version read, as herdr-chat's `hostpane.js`
  does), then relabels the moved terminals `herdr.tab`.
- `patch-tabs.py`: copies both into `tabs-tasks` and adds the drag.

The drop counts from 40 px below the bar, so a slip while reordering splits nothing. Refused, with the reason in the bar: the shown tab onto itself, the Assistant's tab as the one dragged, and tabs of
another machine (their layout is in that machine's core).

A chat tab moves only with the herdr-chat fork commit "a chat whose tab moved into another keeps its host":
without it the host is sometimes restarted on the same session (seen 1 time in 5), cutting a running turn, so
`move.js` refuses the drag and says to move the pin.
