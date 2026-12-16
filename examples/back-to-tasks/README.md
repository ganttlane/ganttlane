---
title: Back to tasks
description: The button the chart shows once no task is in view, pointing to where the tasks are and scrolling there.
category: Time scale
order: 125
---

# Back to tasks

A plan with a long gap in it, or a timeline that scrolls far, can leave the chart showing no task at
all. The chart then offers a **button back**: it sits on the side the nearest task of the rows in
view is on, points there, and scrolls to it. It is on by default; `display.backToTasks: false`
takes it away.

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): a sailing regatta, in two stretches of work: spring and September.
- [`options.ts`](options.ts): the week view, the first scroll.
- [`vanilla.ts`](vanilla.ts): `scrollToDate`, and `display.backToTasks` through `setOptions`.
- [`react.tsx`](react.tsx): the same with the `ref` handle and the `display` prop.

## Options

| Option                | Value             | What it does                                                   |
| --------------------- | ----------------- | -------------------------------------------------------------- |
| `display.backToTasks` | `true`            | The button (the default); the checkbox switches it             |
| `scroll.behavior`     | `'smooth'`        | How the button scrolls; at once under `prefers-reduced-motion` |
| `strings.backToTasks` | `'Back to tasks'` | The text of the button                                         |
| `scroll.initial`      | `'first-task'`    | Opens on the plan                                              |

## What to try

Press **June**: nothing is planned there, and after a moment the button appears. It points left or
right, to whichever stretch is nearer. Press it, or Tab to it and press Enter. Scroll by hand from
March towards September: the button does not flash up while you pass an empty stretch, only once
the chart stays on one. Uncheck **Back to tasks button** and press June again.

## Notes

- **What "no task in view" means.** No bar of the rows you can see is in the visible range: a tall
  plan scrolled down to rows whose bars are elsewhere in time gets the button too.
- **It waits** a fifth of a second before it appears, and stays away while a scroll it started is on
  its way.
- **Style it** with the `--gantt-back-button-inset` and `--gantt-control-*` custom properties, or
  the class `gantt__back` and its `data-side` (`start` or `end`).
