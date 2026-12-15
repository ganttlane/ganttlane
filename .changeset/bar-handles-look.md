---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

The resize, progress and link handles of a bar are redrawn, and their whole look is tokens.

- **New look.** A resize handle is a narrow mark beside the bar (3 px wide, as tall as the
  bar, in the middle between the bar and the link handle), no longer a strip inside its edge, so the ends of the bar body are for dragging the
  whole bar. The progress handle is the same width, 14 px tall, centred on the bar's bottom border
  at the end of the done part, drawn above the label and moved down off the label's line. It stays in its row: where
  there is little room under the bar, it is shorter. The link handles sit further out than before
  (18 px, they were 10). All of them show on hover, selection and drag, as
  before, and the keyboard knobs of `F2` match them. A bar widened by `zoom.minBarWidth` still has
  no resize or progress handle.
- **Two nodes per handle.** `rect.gantt__handle[data-handle]` is the zone the pointer finds
  (transparent, at least 8 px wide, no dead gap between the bar and a link handle);
  `rect.gantt__grip[data-grip]` is the mark drawn in it and takes no pointer. A stylesheet of your
  own needs a rule for `.gantt__grip`, and the rule that hid `.gantt__handle` until hover now hides
  `.gantt__grip`.
- **Link handles and the progress knob are `rect`, not `circle`.** A circle is what the default
  radius makes of them; `--gantt-link-handle-radius: 0` makes squares.
- **Grey at rest, the colour of the text in use.** The handles are drawn in the colour of the links
  (`--gantt-link-color`), no longer in the blue of a selected link. The one under the pointer, or
  being dragged, has `data-active` and is filled with `--gantt-foreground-color`: near white on a
  dark chart, near black on a light one.
- **Tokens.** New optional tokens, none declared by the sheet: `--gantt-handle-size`,
  `--gantt-handle-gap`, `--gantt-resize-handle-height`, `--gantt-progress-handle-height`,
  `--gantt-progress-handle-offset`, `--gantt-handle-background-color`, `--gantt-handle-width`,
  `--gantt-link-handle-size`, `--gantt-link-handle-radius`, `--gantt-link-handle-gap`,
  `--gantt-handle-hover-color`, `--gantt-handle-hover-background-color`,
  `--gantt-link-handle-hover-color` and `--gantt-link-handle-hover-background-color`. The two gaps are
  between what is seen, lines included: `--gantt-handle-gap` (3 px) is both of them, unless
  `--gantt-link-handle-gap` gives the second one.
  `--gantt-handle-radius` now defaults to half the handle's width, and `0` makes square handles.
  The Planner and Signal example themes use them for square handles.
- **`--gantt-handle-color` changes meaning.** It was the fill of the resize and progress handles
  (a translucent white); it is now their line, and the fill is `--gantt-handle-background-color`.
  The sheet no longer declares it, so unset it falls back to the link-handle colour, which falls back to that of the links. A theme that
  set it to a fill colour sets `--gantt-handle-background-color` instead.
- **The renderer reads the size tokens** (lengths in `px`, or numbers) from the chart's computed
  style, when it is mounted and at every `setOptions`, and gives them to the core as
  `interaction.handles`, so the pointer finds a handle where the theme draws it. A size given in
  `interaction.handles` wins over its token. After changing a class or a variable by hand, call
  `gantt.setOptions({})`. A renderer made with `mountRenderer` alone, without `createGantt`, does
  not read them.
- **Core.** `interaction.handles` takes `gripWidth`, `gripGap`, `gripLine`, `resizeHeight`, `progressHeight`,
  `progressOffset` and `labelHeight`. The defaults of the old fields change: `resize` 12 (outside the
  bar, it was 8 inside), `progress` 7 (was 6), `linkOffset` 18 (was 10). `BarGeometry` has
  `clearance`, the room between a bar and the edge of its row. `barHandles` returns the
  boxes as before with a new `grips` (type `BarGrips`), all of them plain boxes, and the link
  handles are found by their box. A label beside the bar starts 8 px further out. A group's toggle no longer yields to a resize zone inside the bar.
- **Fewer pointer surprises.** A press on the edge of the bar body, which used to start a resize,
  now moves the bar; a resize starts only from the handle beside it.
