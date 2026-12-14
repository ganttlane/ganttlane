---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

Markers and a toolbar.

- **Markers:** the `markers` option (a prop in React) draws a line at a date with a label in the
  header, for deadlines and releases.
- **Toolbar:** `createToolbar` of the new entry `@ganttlane/dom/toolbar` and `<Toolbar>` of
  `@ganttlane/react` draw Today, a view mode switcher, zoom out and in, and fit.
- **Zoom steps:** `zoomIn()`, `zoomOut()`, `canZoomIn` and `canZoomOut`.
- `strings` gains `toolbarLabel` and `zoomToFit`, and `getAppearance()` returns the `strings` in use.

Breaking:

- The reserved `toolbar` option of `createGantt` and its `ToolbarOptions` type are gone (the option
  drew nothing). `ToolbarOptions` is now the options of `createToolbar`, from
  `@ganttlane/dom/toolbar`.
- `fromFrappeGanttOptions` no longer produces `toolbar: false`, and the `'unsupported'` reason is
  gone: a switched-off `today_button` or `view_mode_select` is a note, a switched-on one is
  `'manual'` and points to the toolbar entry.
