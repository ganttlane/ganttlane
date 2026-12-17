---
title: Custom bars
description: Whole bars and header cells drawn by your own code, as DOM nodes or React elements, with the chart keeping the drag, the handles, the links, the selection and the tooltip.
category: Customization
order: 535
---

# Custom bars

A label is drawn on a bar; here the bar itself is yours, and so are the cells of the header:

- **`display.renderBar`** is called with the bar (`id`, `name`, `task`, `progress`, `width`, `height`,
  `isSelected`, `isDragging`) and returns a DOM node that fills its box, a `{ node, dispose }`, or nothing,
  which is the chart's own bar.
- **`display.renderHeaderCell`** is called with the cell (`row`, `unit`, `start`, `end`, `label`) and
  returns a string, a node, a `{ node, dispose }`, or nothing, which is the chart's own label.

With `@ganttlane/react` the same are the `renderBar` and `renderHeaderCell` props, which return a
`ReactNode`.

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): a loft conversion of ten tasks, with the trade that does each in their `data`, and
  how many trades work in a week.
- [`options.ts`](options.ts): bars high enough for two lines, the first scroll.
- [`styles.css`](styles.css): the bar and the header cell. Every size is CSS: a container query leaves out what
  a short bar has no room for.
- [`vanilla.ts`](vanilla.ts): the two functions, built from DOM APIs, switched with `setOptions({ display })`.
- [`react.tsx`](react.tsx): the same as components.

## Options

| Option                                 | Value                | What it does                                                       |
| -------------------------------------- | -------------------- | ------------------------------------------------------------------ |
| `display.renderBar`                    | a function (vanilla) | Draws a bar; `undefined` is the chart's own                        |
| `display.renderHeaderCell`             | a function (vanilla) | Fills a header cell; `undefined` is the chart's own label          |
| `renderBar`, `renderHeaderCell`        | functions (React)    | The same, returning a `ReactNode`; replace the two of `display`    |
| `display.barLabel`                     | `'inside'`           | A name inside the bar gives way to the content, so it is said once |
| `layout.rowHeight`, `layout.barHeight` | `52`, `38`           | Room for two lines in a bar                                        |
| `viewMode`                             | `'week'`             | The scale of the timeline (React: `defaultViewMode`)               |
| `scroll.initial`                       | `'first-task'`       | Opens on the plan                                                  |

## What to try

Drag a bar, pull its end, drag the end of its progress, draw a link from its side: all of it works as on
the chart's own bars, and the content follows. Make a bar short and the trade and the percentage go, by
a container query. Press "Done" on a bar: it is a button, so it takes the press and the bar neither
moves nor is selected. Select a bar: the outline is the chart's. "Handover" is a milestone, for which
the function returns `null`, so it is the chart's diamond. Turn each of the two off to compare.

## Notes

- **Size it with CSS.** The function is called again when the task, its progress, `isSelected` or `isDragging`
  changes, not when the bar gets another size. `width` and `height` in the context are those of the
  moment it was called.
- **States.** What is not in the context is on the bar's group:
  `.gantt__bar[data-hovered] .trade-bar { … }` needs no new content.
- **The pointer** goes through the content to the bar. A `button`, a link or an `input` in it keeps its own
  press; a `span` with a click handler does not.
- **Nodes and text.** Build a node with DOM APIs and `textContent`, never `innerHTML`: a task name is data.
- **`null` in React** is the chart's own bar too, drawn before the browser paints.
- **Keyboard.** A custom bar is not one more stop by itself, but a button in it is one: with many bars
  in view that is many stops. Give the same action a place elsewhere, as this example would in a
  real application (a context menu, a panel of the selected task).
