---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

Right-to-left charts with a mirrored time scale.

- `direction: 'rtl'` runs time from the right edge to the left one: the header, grid, today line,
  markers, highlights, bars with their progress, handles and grips, links and arrows, labels (sticky
  ones too), the group toggle, the button back to tasks, `<TaskList>` and `<Toolbar>` are mirrored,
  and an arrow key goes the way it points (`ArrowLeft` is a later date). `direction: 'auto'` takes the
  direction from `locale` and never from the page; the default stays `'ltr'`. `setOptions({ direction })`
  turns a chart over at run time and keeps the date at the start edge. `direction: 'rtl'` is no longer an
  `unsupported-option` issue.
- `getLocaleDirection(locale)` in `@ganttlane/core` and the type `DirectionOption`.
- The numbers of the core do not mirror: `x` is measured from the inline-start edge and grows with time
  in both directions, so `dateToX`, `getBarRect`, link routes and `scrollLeft` are the same for both.
  `useGanttBar(id).box.left` stays the physical distance from the left edge (`left: box.left` works in
  both directions); `box.inlineStart` is the logical one, for `inset-inline-start`.
- `inlineScrollOf`, `scrollInlineTo`, `isInlineRtl` and `inlineKey` in `@ganttlane/dom/dom-utils`:
  a native scroller counts `scrollLeft` from the right, down to negative numbers.
- A chart that runs left to right is drawn exactly as before and has no `dir` attribute.
