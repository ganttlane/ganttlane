---
title: Toolbar
description: The built-in toolbar above a chart, with Today, the view mode, zoom and fit, from createToolbar and <Toolbar>.
category: Time scale
order: 105
---

# Toolbar

A toolbar for a chart: a button that scrolls to today, a switcher of the view mode, buttons that
zoom out and in one step, and one that fits every task. It is a part of its own,
`createToolbar` from `@ganttlane/dom/toolbar` and `<Toolbar>` from `@ganttlane/react`: an
application with controls of its own does not pay for it.

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): ten tasks of a beekeeper's spring, and their links.
- [`options.ts`](options.ts): the options of the toolbar and of the chart.
- [`vanilla.ts`](vanilla.ts) and [`react.tsx`](react.tsx): the toolbar above the chart.

## Options

| Option      | Value                                                     | What it does                                                          |
| ----------- | --------------------------------------------------------- | --------------------------------------------------------------------- |
| `items`     | `['today', 'viewMode', 'zoomOut', 'zoomIn', 'zoomToFit']` | The controls, in this order; all five by default                      |
| `viewModes` | `['day', 'week', 'month']`                                | The view modes the switcher offers; all the chart has by default      |
| `theme`     | `'light'`, `'dark'`, `'auto'`                             | The theme of the toolbar; the chart's by default (not set here)       |
| `gantt`     | the chart of `useGantt`                                   | React only: without it the toolbar takes the chart of the `GanttRoot` |

## Notes

- **Zoom steps** go to scales about 1.5 times apart, and a step out and a step in come back to the
  same one. A button at an end is off (`aria-disabled`) and keeps the focus. The ends are
  `zoom.min` and `zoom.max`, else a tenth and ten times the view mode's scale. The same steps are
  `gantt.zoomIn()`, `gantt.zoomOut()`, `canZoomIn` and `canZoomOut` for controls of your own.
- **One tab stop.** Left and Right move between the controls, Home and End go to the first and the
  last; on the switcher Up, Down, Home and End stay the select's.
- **Text** comes from the chart's `strings` (`today`, `viewMode`, `zoomIn`, `zoomOut`, `zoomToFit`,
  `toolbarLabel` and the names of the view modes).
- **Looks** are in a file of their own, `toolbar.css`, and optional: without it the controls are the
  browser's, for your own styles (`classNames` puts your classes on them). With it they read the
  `--gantt-control-*` custom properties, and `--gantt-toolbar-gap`, `-height` and `-text-color`.
