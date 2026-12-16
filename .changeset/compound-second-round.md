---
'@ganttlane/react': minor
---

The second round of the compound API.

- **The hooks work in the slots.** `useGanttContext`, `useGanttState(selector)`, `useGanttBar` and
  `useGanttLink` see the chart in the content of `renderTooltip`, `renderLinkMenu`,
  `renderContextMenu` and `renderBarLabel`, of a `<Gantt>` and of `useGantt` too. In the slots of a
  `<Gantt>` below a `GanttRoot` they now see that chart, not the root's.
- **`<GanttBarOverlay task={id}>`** puts your own content beside the bar of a task, follows it
  through a scroll and a drag, and hides it while the bar is out of view. It has no look of its own.
- **`useGanttLink(id)`** follows one link: its record, its two tasks, selection, hover and the box of
  its line.
- **`useGanttToolbar()`** gives the items, names, actions and view modes of a toolbar with no
  markup, for controls of your own. `<Toolbar>` is drawn over it, unchanged.
