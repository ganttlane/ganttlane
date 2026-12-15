---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

The handles, the progress, new links and the links of a task from the keyboard.

- **Parts of a bar.** With `keyboard.barFocus`, `F2` (or `E`) on a focused bar enters its parts and
  `Tab` walks them: a `role="slider"` for the start, the end and the progress, a button for a new
  link at each end and the links of the task. `Escape` goes back to the bar. A new link is chosen
  with the arrows, all four types, with the checks and hooks of a link drawn with the pointer; a
  link opens its menu with Enter and is removed with Delete. The live region says what happens.
- **Tooltip on focus.** With `keyboard.barFocus` the bar with the keyboard focus opens its tooltip
  and `Escape` closes it, also with the default `tooltip.trigger: 'hover'`; `trigger: 'focus'` now
  works. The arrows walk a link menu, and it closes when the selection changes.
- **Methods.** `nudge(id, 'progress', -1 | 1, { toLimit })` changes the progress with the reason
  `'progress'`; `canConnect(link)` and `connect(link)` create a link with the permissions of the
  user's gesture and resolve a `ConnectResult`.
- **Task list.** A list beside the chart no longer takes the focus back from a part of a bar or an
  open popover when the chart draws again.
- **Strings.** `partsLabel`, `startHandle`, `endHandle`, `progressHandle`, `linkFromStart`,
  `linkFromEnd`, `linkName`, `linkStarted`, `linkTarget`, `linkRefused`, `linkFailed`,
  `linkCreated`, `linkRemoved` and `linkCancelled`: a chart with translated strings wants them.
- **Styling.** The parts are `g.gantt__parts` with `.gantt__part[data-part]`; the knobs follow the
  link-handle and focus-ring tokens. A stylesheet of your own needs rules for them: without one
  the focusable copy of a link's path is filled black.

A chart without `keyboard.barFocus` does not change.
