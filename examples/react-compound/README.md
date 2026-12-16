---
title: GanttRoot, GanttChart and GanttBarOverlay
description: A chart, a task list, a toolbar and a panel that follows the selected bar, as separate components that share one chart through GanttRoot, with no prop to hand it down.
category: React
order: 625
---

# GanttRoot, GanttChart and GanttBarOverlay

React only. `<GanttRoot>` makes a chart (it takes the options `<Gantt>` takes) and shares it with
everything below it; `<GanttChart>` is the element the chart is drawn into, wherever you put it.
The pieces of the page are components of their own, and none is handed the chart as a prop:

- `Toolbar` draws its own buttons over `useGanttToolbar()`, and reads the history with
  `useGanttContext()` and `useGanttState(selector)`.
- `TaskList` takes the chart of the root when it is given none.
- `TaskPanel` puts a panel of its own at the selected bar with `<GanttBarOverlay>`.

```sh
pnpm add @ganttlane/react react react-dom
```

## Files

- [`data.ts`](data.ts): twelve tasks and the links between them.
- [`options.ts`](options.ts): the view mode, `history`, selection by click and the first scroll.
- [`react.tsx`](react.tsx): `Example` (the root), `Toolbar` and `TaskPanel`.
- [`styles.css`](styles.css): the layout of the pieces, and the panel.

## Options

| Option                         | Value               | What it does                                                               |
| ------------------------------ | ------------------- | -------------------------------------------------------------------------- |
| `defaultViewMode`              | `'week'`            | The scale of the timeline; the chart owns it, so the toolbar can change it |
| `history`                      | `true`              | Records every change, so that Undo and Redo have something to say          |
| `selection`                    | `{ onClick: true }` | A click on a bar selects the task, which is what the panel follows         |
| `scroll.initial`               | `'first-task'`      | Opens on the plan; the default, `'today'`, is far from these dates         |
| `defaultTasks`, `defaultLinks` | the tasks and links | Where the chart starts with its data; it owns it from then on              |

## What to try

- **Select a bar.** The panel appears under it, with the task's dates and progress.
- **Drag the bar.** The panel goes with it, and its dates change as the bar's do: they are the
  `draft` the function child of `<GanttBarOverlay>` gets, the values the chart shows before the change is committed. The border
  turns dashed while `isDragging` is true.
- **Scroll the chart.** The panel stays under the bar, and is hidden while the bar is out of view
  or under the header.
- **Fit the plan, change the view mode, or drag a bar and undo.** The toolbar is a component with no
  props, and every control in it is the example's own.

## Notes

- **`GanttRoot` draws no element.** It renders its children and the portals of the slots, so what
  a slot draws sees the same context (`renderBarLabel` may call `useGanttBar` too).
- **A context cannot know `task.data`.** `GanttRoot` infers it from its props; below it, name it:
  `useGanttContext<MyData>()`, `useGanttBar<MyData>(id)`.
- **`useGanttBar` follows frame by frame.** `<GanttBarOverlay>` reads the bar with it, so it
  renders while the chart scrolls and the bar is dragged; the rest of the page does not. To draw
  somewhere else than beside the bar, call `useGanttBar(id)` in a component of its own and read
  its `box`.
- **One `GanttChart` per root.** A second one is reported in development.
- **Without a root.** `useGanttBar(id, gantt)` and `useGanttState(gantt, selector)` take a chart
  from `useGantt` instead, and `<Gantt>` is still the chart in one element.
