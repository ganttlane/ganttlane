---
title: Theming
description: Three example themes made only of --gantt-* tokens, a dense working schedule, a desktop application and a game interface, each in light and dark, with the task list beside the chart.
category: Customization
order: 500
---

# Theming

The look of the chart and of the task list is a set of CSS custom properties, the `--gantt-*`
**tokens**, and a theme is nothing but a set of values for them. This example has three themes that
differ in shape, type and line as well as colour. Take one of them as the start of your own.

| Theme                  | What it is                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------- |
| [Planner](planner.css) | A dense working schedule: ruled cells, tight rows, colour that carries status       |
| [Native](native.css)   | A desktop application: the header is the page, bars are grey pills on a soft shadow |
| [Signal](signal.css)   | A game's interface: acid on black, flat blocks, wide capitals and monospaced text   |

A theme has three parts:

- **a stylesheet**, one file, copied whole;
- **a class**, `theme-<name>`, on an element around the chart and the task list;
- **the sizes** of rows, bars and the header, which are the `layout` option rather than tokens.

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): a website redesign: two groups, their tasks, two milestones, two tasks of their own
  and six links, so that bars, progress, links, rows, the list, days off and the today line all have something to colour.
- [`options.ts`](options.ts): `theme`, a fixed `now`, the columns of the list, and the `layout`
  sizes of the themes.
- [`planner.css`](planner.css), [`native.css`](native.css), [`signal.css`](signal.css): the themes.
- [`styles.css`](styles.css): puts the list and the chart side by side. It has no colour.
- [`vanilla.ts`](vanilla.ts) and [`react.tsx`](react.tsx): the two selects, the class around the
  chart and `setOptions` (React: the props).

## Options

| Option                                             | Value                                                            | What it does                                                                                 |
| -------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `theme`                                            | `'auto'`, then your choice                                       | `data-theme` of the chart's root: `'light'`, `'dark'`, or `'auto'` (the system)              |
| `layout.rowHeight`, `barHeight`, `headerRowHeight` | per theme: from `26`, `16`, `[22, 20]` to `40`, `24`, `[45, 30]` | Geometry is an option, not a token; `setOptions` merges it field by field                    |
| `layout.height`                                    | left out                                                         | The chart fills the row it shares with the list: the space left, and never less than `450px` |
| `selection`                                        | `{ onClick: true }`                                              | A click selects a bar, so that the selected look can be seen                                 |
| `now`                                              | `() => '2026-03-18'`                                             | A fixed today, so the today line is on the plan. Leave it out in an application              |
| `viewMode`                                         | `'week'`                                                         | The scale of the timeline (React: `defaultViewMode`)                                         |
| `scroll.initial`                                   | `'first-task'`                                                   | Opens on the plan                                                                            |

The whole table of tokens, with the value of each in light and dark, is in the
[`@ganttlane/dom` README](https://github.com/ganttlane/ganttlane/blob/main/packages/dom/README.md#tokens).

## What to try

Choose a style, then switch the theme between light and dark: each theme says what it looks like in
both. Hover a bar to see the tooltip and the range it covers in the header, click it to select it,
and collapse a group in the list.

## Notes

- **Where the rules go.** The stylesheet declares its main tokens on `div.gantt`, the element the
  chart adds inside your container, and on `.gantt-scope`, the task list and the other parts outside
  the chart. A value set on your own container is not inherited past those declarations, so a theme
  selects the elements themselves: `.theme-planner :is(.gantt, .gantt-scope)`. The library's CSS is
  in `@layer gantt` and yours is not, so yours wins without `!important` and in whatever order the
  files are loaded.
- **A theme has two halves.** Because your unlayered rule beats the library's `dark` values, a theme
  gives the dark ones too: under `[data-theme='dark']`, and under `[data-theme='auto']` inside
  `@media (prefers-color-scheme: dark)`. Each of these themes keeps its palette in a few variables of
  its own (`--pl-*`, `--nv-*`, `--sg-*`) and derives the tokens from them once, so dark only gives
  those variables new values.
- **Fonts are yours.** A theme names faces and holds none, and the library's packages ship none.
  Planner and Native ask for faces of the system. Signal asks first for
  [Unbounded](https://fonts.google.com/specimen/Unbounded) and
  [Space Mono](https://fonts.google.com/specimen/Space+Mono) (both OFL-1.1), which this example
  imports from `@fontsource/unbounded` and `@fontsource/space-mono`. Without them the theme takes the
  heavy and the monospaced faces of the system.
- **What to check if you change the colours.** Text needs a contrast of 4.5:1, a shape that carries
  meaning 3:1. In Planner and Signal the done part of a bar and the rest of it reach 3:1; in
  Native, whose bars have no outline, and in the library's own look they are closer, and the percent
  is read in the list and in the tooltip.
- **This site and the theme switch.** The documentation site keeps every chart in its own theme: it
  writes `data-theme` on the chart's root when the chart appears and when you change the theme of
  the site. The example hands that value back to the chart as its `theme` option, so that the task
  list follows it, and the Theme select shows it. In your own page nothing else writes `data-theme`.
- **Per-element colours** are a separate thing: `task.color` and `task.progressColor` set
  `--gantt-bar-color` and `--gantt-bar-progress-color` on a single bar; see
  [Task colours and classes](../task-colors-and-classes/README.md).
- To replace the stylesheet instead of adjusting it, see [Unstyled](../unstyled/README.md).
