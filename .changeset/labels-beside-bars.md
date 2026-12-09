---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

Bar labels that do not fit their bars: reachable by the pointer, and placed by their real width.

- A label drawn beside its bar (`data-placement="outside"`) acts as the bar for the pointer in two
  ways. Hovering it opens the task's tooltip as hovering the bar does (a `tooltip.trigger` of
  `'click'` opens it with a click), and clicking it selects or focuses the task as a click on the
  bar does, so a bar too small to aim at is reached by its
  name. No drag starts from it (a press and a move on it moves nothing and starts no link), its
  cursor is the pointer, and a touch that starts on it scrolls the chart. A label inside a bar still
  takes no pointer events, and a control in a custom label (`a`, `button`, `input`, an element
  with a `role` of button or link or a `tabindex`) keeps its own press. To let the pointer through outside labels too, set
  `.gantt__bar-label[data-placement='outside'] { pointer-events: none }`. A renderer of your own
  reports such a label as `{ kind: 'task', id, part: 'label' }`: `TaskPart` has the new value, so an
  exhaustive `switch` over it needs one more case.
- `display.barLabel: 'auto'` places a custom label by its real width. A node returned by
  `renderBarLabel` (plain, or a `DisposableNode`, which `auto` used to put inside the bar whatever
  its width) is read once it is drawn, and again when what is in it changes size, so an avatar
  counts and a framework that renders later is waited for. Scrolling and zooming read nothing (a node as wide as its bar is read again when the bar
  resizes), the labels of one report are read together, and a label is never seen moving from one place to the
  other. A sheet that replaces `styles.css` copies
  `.gantt__bar-label-content[data-measure] { width: max-content }`; without it custom labels are
  placed by an estimate.
- In React, a string or a number that `renderBarLabel` returns is text, measured at once, exactly
  as in vanilla; a React node is read after it has rendered.
