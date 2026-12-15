---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

A context menu of a bar, and a button back to the tasks.

- **Context menu.** `contextMenu.render` (React: `renderContextMenu`) gives a bar a menu of your
  own items, opened by a right click, a long press and, on a focused bar, the ContextMenu key or
  Shift + F10. Items can be grouped (`group`), `disabled` and `destructive`; the arrow keys walk
  them. The bar is outlined while its menu is open (`data-menu-open`,
  `--gantt-bar-menu-color`, `--gantt-bar-menu-width`). With `selection.onClick` opening the menu
  also selects the task, unless the selection already holds it. Without the
  option the browser's own menu opens, as before.
- **Back to tasks, on by default.** While no task of the rows in view is in the visible range, a
  button now floats over the chart and scrolls back to the nearest of them.
  `display: { backToTasks: false }` draws none. Its text is `strings.backToTasks`, so a chart with
  translated strings wants the new key. A stylesheet of your own wants a rule for
  `.gantt__back`: without one the button sits under the chart.
- **Styling.** The items and the button follow the `--gantt-control-*` tokens of the other
  buttons; `--gantt-menu-*` and `--gantt-back-button-*` set them apart. A `disabled` action of any
  popover takes no hover look, and is faded by `--gantt-control-disabled-opacity`.
- **`onScroll`** reports `range: { start, end }`, the dates in view.
- A hovered highlighted day no longer replaces a popover that stays open (a menu, a click tooltip).
- A link menu drawn as a `Node` or `{ html }` takes clicks, and a menu that closes on its own (its
  link goes, the chart scrolls) gives the focus back instead of losing it.
