---
title: Tailwind CSS
description: The chart and the task list styled with Tailwind utilities only, through classNames for the parts, className for the tasks, links and columns, and one line that puts the layers in order.
category: Customization
order: 515
height: 400
---

# Tailwind CSS

Every part of the chart takes classes of yours, so a utility framework can style it with no
stylesheet of rules: the only CSS here is the setup of Tailwind. There are two kinds of places for a
class.

- **A part**, the same on every bar, cell or row: `classNames` of the chart, of the task list and of
  the toolbar, a map from the name of the part to its classes.
- **One item**: `className` on a task, a link, a marker, a highlight or a column of the list, and
  `rowClassName` on a task.

Your classes are added to the library's own, so a part you leave out keeps the look of the theme.

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
pnpm add -D tailwindcss @tailwindcss/vite   # Tailwind 4, here with Vite
```

## Files

- [`styles.css`](styles.css): the order of the layers, then Tailwind. No rule of its own.
- [`classes.ts`](classes.ts): `classNames` of the chart and of the task list, and the two shapes of
  the select.
- [`data.ts`](data.ts): the plan. A status is a `className` on the task, a late row has a
  `rowClassName`, and the links that set the end date have a `className`.
- [`options.ts`](options.ts): the sizes, the view mode, and the columns of the list with their
  `className`.
- [`vanilla.ts`](vanilla.ts) and [`react.tsx`](react.tsx): the select changes `classNames` while the
  chart is on the page.

## Options

| Option                                | Value                                    | What it does                                                    |
| ------------------------------------- | ---------------------------------------- | --------------------------------------------------------------- |
| `classNames`                          | `{ header: 'bg-white …', … }`            | Classes for the parts of the chart (React: a prop of `<Gantt>`) |
| `classNames` of the list              | `{ root: 'text-sm …', … }`               | Classes for the parts of the task list                          |
| `column.className`                    | `'tabular-nums …'`                       | On the header cell of the column and on its cell in every row   |
| `task.className`, `task.rowClassName` | `'[--gantt-bar-color:…]'`, `'fill-…/10'` | On the bar and on the row of one task                           |
| `link.className`                      | `'[--gantt-link-color:…]'`               | On the group of one link: its line and its arrow                |
| `layout.rowHeight`, `barHeight`       | `36`, `20`                               | Sizes are options: the layout is computed from them, not by CSS |

## What to try

Change **Bars** to `round`: the classes of the root change and nothing is drawn again, so the chart
stays where you scrolled it. Switch the page to dark: the `dark:` variants follow. Point at a bar: the
dates light up in the header, with the class of `headerRange`.

## Notes

- **The order of the layers decides.** The library's stylesheet is in `@layer gantt`. The first line
  of `styles.css` puts that layer after Tailwind's `base` and before its `utilities`, so a utility
  wins and the reset does not. It must come before anything else that names a layer. With `gantt`
  first, the reset of Tailwind takes the borders and the padding off the buttons of the library; with
  `gantt` last, your utilities lose to the theme.
- **In an application write `@import 'tailwindcss';`** in place of the two imports here, which leave
  the reset out because this page has its own.
- **A bar is SVG**: `fill-*` and `stroke-*`, not `bg-*` and `border-*`. The radius of a bar is a
  token, `[--gantt-bar-radius:2px]` on `root`.
- **A token is often the better class.** `[--gantt-bar-color:var(--color-teal-700)]` on a task colours
  the track and its milestone, and leaves hover, selection and conflicts to the theme. A plain utility such as `fill-teal-600`
  on `barTrack` is stronger than every rule of the theme for that property, those of its states too.
- **A state is a `data-*` attribute** of the part, so `data-current:bg-stone-100` is a variant of
  Tailwind as it is.
- **Write class names whole.** Tailwind finds them by reading your files; a name put together at run
  time (`` `fill-${colour}-600` ``) is not found, and gets no rule.
