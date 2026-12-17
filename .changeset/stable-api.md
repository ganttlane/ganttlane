---
'@ganttlane/core': major
'@ganttlane/dom': major
'@ganttlane/react': major
---

The API is stable. From here a breaking change comes only with a new major version; what that covers, down
to class names, `data-*` attributes and tokens, is in
[Versioning and stability](https://ganttlane.github.io/ganttlane/guides/versioning/).

- **Breaking: a click on a bar selects its task by default,** and a click on an empty part of the chart
  clears the selection. `selection: { onClick: false }` brings back a chart that selects only from your
  code; the context menu follows the same option.
- **Breaking: bars take the keyboard focus by default,** with one tab stop for all of them, a name with
  the dates and the progress, and the keys of `keyboard.barFocus`. `keyboard: { barFocus: false }` turns it
  off. `keyboard.edit`, `announce` and `undo` stay off until you ask for them.
- **Breaking: the context of `renderBar`** has `isSelected` and `isDragging` in place of `selected` and
  `dragging`, as `useGanttBar` does.
- **Breaking: Node 22 or newer** (it was 20) for `@ganttlane/core` on a server. TypeScript 5.2 is the oldest
  one the declarations are checked with.
- A small scroll no longer rewrites `aria-keyshortcuts` on the bars it leaves in view.
- A press on a bar that takes the focus no longer draws the ring Chromium has for elements of an SVG.
