---
title: Right to left
description: A chart that runs right to left with an Arabic or Hebrew locale — the time scale is mirrored, and a select switches `direction` between 'auto', 'rtl' and 'ltr' at run time.
category: Customization
order: 565
---

# Right to left

`direction` says which way time runs on the screen. In a chart that runs right to left the first date is
at the **right** edge and later dates go to the left: the header, the grid, the today line, the bars
(and their progress and handles), the links and their arrows, the labels, the task list and the
toolbar are all mirrored, and the arrow keys mean what they show (`ArrowLeft` goes to a later date).

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): the plan of [Locale and strings](../locale-and-strings/README.md) with Arabic names, its
  dates moved off the weekends of `ar`, `he` and `en`.
- [`options.ts`](options.ts): `direction: 'auto'`, `locale: 'ar'`, and the lists of the two selects.
- [`strings.ts`](strings.ts): `ar`, the texts the chart writes itself, in Arabic.
- [`vanilla.ts`](vanilla.ts) and [`react.tsx`](react.tsx): the two selects, and a line that shows the
  `dir` the chart wrote.

## Options

| Option      | Value                                  | What it does                                                                             |
| ----------- | -------------------------------------- | ---------------------------------------------------------------------------------------- |
| `direction` | `'auto'`; the select: `'rtl'`, `'ltr'` | The way time runs on the screen. `'auto'` takes it from `locale`; the default is `'ltr'` |
| `locale`    | `'ar'`; the select: `'he'`, `'en'`     | Header labels, dates and numbers; with `'auto'`, also the direction                      |
| `strings`   | `ar` (none for English)                | The words of the chart, in Arabic                                                        |

## What to try

The chart opens right to left, because `'auto'` reads `ar` as a right-to-left language: the plan starts
at the right edge. Choose **English** in the Locale select: with `'auto'` the chart turns over and
runs left to right; choose **עברית** and it runs right to left again. Choose `'ltr'` in the Direction
select and the Arabic chart is left to right, whatever the locale says. Every time the chart turns over,
the date at its start edge stays there.

Drag a bar toward the left edge: it moves to a later date. Press `ArrowLeft` on a focused bar: the
same. Scroll the chart sideways: the header, the today line and the bars move together.

## Notes

- **`'auto'` looks at the locale only.** It does not read the page's `dir`, or the browser's
  language: a chart in a right-to-left page stays left to right until you say `direction: 'rtl'` or
  give it a right-to-left `locale`. The default is `'ltr'`.
- **Data does not change.** Dates are ISO strings, a later task has a later date and a larger `x`
  in the numbers of the library, in both directions. `getBarRect` and the `x` of a hook are in
  those numbers (from the **inline-start** edge: the right edge in a right-to-left chart). To place
  something over the chart, give it the chart's `dir` and use `inset-inline-start`, or in React use
  `box.left` (physical) or `box.inlineStart` (logical) of `useGanttBar`.
- **The words are yours.** `direction` turns the chart over; it does not translate it. Use `strings`
  for the words and `locale` for dates and numbers, as in
  [Locale and strings](../locale-and-strings/README.md).
