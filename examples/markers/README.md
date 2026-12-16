---
title: Markers
description: Vertical lines at dates, each with a label, for deadlines, releases and freezes.
category: Time scale
order: 145
---

# Markers

The `markers` option draws a vertical line at a date, with a label at its top in the header: a
deadline, a release, a code freeze. A marker is **for the eye only**: it changes no date and no
calendar, and a bar can be dragged across it. To mark whole days rather than a moment, use
[Highlighted days](../highlights/README.md).

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): ten tasks that record an album, and their links.
- [`options.ts`](options.ts): the markers, and the week view.
- [`vanilla.ts`](vanilla.ts) and [`react.tsx`](react.tsx): a checkbox that takes the markers away
  and brings them back, with `setOptions` and a prop.

## Options

| Option                | Value                             | What it does                                                                           |
| --------------------- | --------------------------------- | -------------------------------------------------------------------------------------- |
| `markers[].id`        | `'freeze'`, `'wrap'`, `'release'` | The name of a marker (required, and unique); it is `data-marker` on its line and label |
| `markers[].date`      | `'2026-03-13'`                    | Where the line stands: a date, a date with a time, a `Date` or epoch ms                |
| `markers[].edge`      | `'end'`                           | For a date without a time: the line stands where the day is over, not where it begins  |
| `markers[].label`     | `'Songs locked'`                  | The text at the top of the line; without it the line stands alone                      |
| `markers[].color`     | `'#7c3aed'`                       | The colour of the line and its label (the CSS custom property `--gantt-marker-color`)  |
| `markers[].className` | a string                          | An extra class on the line and the label, for your own stylesheet                      |
| `viewMode`            | `'week'`                          | Weeks, so that every marker is in view (React: `defaultViewMode`)                      |
| `scroll.initial`      | `'first-task'`                    | Opens on the plan                                                                      |

## Notes

- **A date without a time** is where that day begins. A bar that ends on the 13th reaches to the end
  of the 13th, so a deadline "by the 13th" is `{ date: '2026-03-13', edge: 'end' }`.
- **Close labels** do not overlap: one of the two goes up, and a label with no room left is cut off
  with an ellipsis. A header with a single row holds the labels inside it.
- **The timeline does not grow for a marker.** One outside it is not drawn; `timeline.range` or a
  view mode's `padding` widen the timeline.
- **The list is replaced as a whole.** `setOptions({ markers })` takes a new list (React: a new
  `markers` prop), and `undefined` or `[]` takes them all away.
- **Bad input is reported, not thrown.** A marker without a string `id`, with an `id` an earlier one
  has, or without a readable `date` is dropped, and is an `invalid-option` issue at `markers[i]`.
