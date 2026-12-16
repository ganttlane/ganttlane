---
title: Propagation and conflicts
description: What an edit does to the tasks linked to it under each propagation policy, and the conflict a link reports when its successor starts too early.
category: Scheduling
order: 210
---

# Propagation and conflicts

When you drag a task, its links decide what else moves. `scheduling.propagation` chooses between
three policies: `'preserve-lag'`, where the tasks after the edited one move so that every link
keeps its lag; `'push-forward'`, where a task moves only when a link would break, and only later;
and `'none'`, where only the task you drag moves and the links are just drawn. Whichever is on, a
link is checked: a successor that sits closer to its predecessor than the link allows is a
conflict, drawn in red and reported with the change.

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): four tasks in a chain and a fifth beside it, a second chain of three that no
  edit of the first reaches, and the links with their lags.
- [`options.ts`](options.ts): `scheduling.propagation`, the calendar and the view mode.
- [`helpers.ts`](helpers.ts): `describe`, which turns a `ChangeSet` into a sentence, and the
  helpers for the buttons.
- [`vanilla.ts`](vanilla.ts) and [`react.tsx`](react.tsx): the chart, the select, the box and the buttons.

## Options

| Option                   | Value                       | What it does                                                             |
| ------------------------ | --------------------------- | ------------------------------------------------------------------------ |
| `scheduling.propagation` | `'preserve-lag'`            | What an edit does to linked tasks, one of the three (the select)         |
| `calendar.weekends`      | `[]`                        | Every day is a working day, so the only conflicts are about links        |
| `viewMode`               | `'week'`                    | One column a week: the whole plan fits                                   |
| `scroll.initial`         | `'first-task'`              | Opens on the plan; the default, `'today'`, is far from these dates       |
| `onBeforeTaskChange`     | a function (in the example) | Asked before a change is applied, with its conflicts; `false` cancels it |
| `onTasksChange`          | a function (in the example) | One `ChangeSet` per change, with every task it moved and its conflicts   |
| `link.lag`               | `1`, `0`, `2`, none         | The gap a link keeps; without one it keeps the gap it has when loaded    |

## What to try

- **Drag _Design_ to the right** with `preserve-lag`. _Build_, _Docs_, _Review_ and _Release_ all
  follow, each keeping its lag. The status line lists the tasks in the order the chart moved them.
- **Switch to `none`** and drag _Design_ again: only _Design_ moves. As soon as _Design_ ends less
  than a day (the lag of the link) before _Build_ starts, the link turns red, _Build_ gets a red
  outline, and the status line names the conflict, the gap the link needs and the gap it has.
- **Drag _Review_ to the left**, in front of the end of _Build_: it moves freely, and the link from
  _Build_ turns red, because a link is checked against its predecessor. _Release_ follows _Review_
  with `preserve-lag` and stays with `none`.
  _Design +3 days_ and _Review -3 days_ make the same edits from code, with `updateTask`.
- **Press _Reset_, switch to `push-forward`** and drag _Design_ one day to the right: _Build_,
  _Review_ and _Release_ are pushed, and _Docs_ stays, because _Build_ has not passed its start.
  Drag _Design_ back: nothing follows. Now drag _Review_ to the left: it stops where _Build_ ends.
- **Tick _Refuse a broken link_** and repeat: the before-hook sees the conflict in its argument,
  returns `false`, and the bar goes back.
- **After a conflict**, drag _Build_ (with `preserve-lag`): the links put _Review_ and _Release_ back
  at their lags and the conflict goes.

## Notes

- **Where propagation goes.** An edit travels from the edited task to its successors, never to its
  predecessors. A task that moves moves its own successors in turn, in one pass, so a cycle cannot
  loop. A `locked` task never moves and stops the propagation.
- **Lags.** With `preserve-lag` a link with a `lag` keeps exactly that gap, and a link with none
  keeps the gap it had when the data was loaded (_Docs_ stays two days behind the start of
  _Build_). With `push-forward` both are only minimums: a link without a `lag` just forbids more
  overlap than it had at load, so _Docs_ may be pushed to start together with _Build_.
- **`link-violated`.** A conflict is reported for an active link whose gap is below what it
  requires: its `lag` when it has one, or no more overlap than at load when it does not. It
  has the `linkId` and the two gaps in milliseconds (`requiredMs`, `actualMs`). Drawn: the link and
  the bar of the successor are red (`data-conflict`). Reported: `changeSet.conflicts` (in
  `onTasksChange` and `onBeforeTaskChange`) and `record.conflicts` (`getTask('review').conflicts`).
  A gap wider than the lag is not a conflict.
- **A conflict is a warning.** The change is accepted, and nothing is corrected, unless your
  `onBeforeTaskChange` returns `false` (or a modified `ChangeSet`).
- **`'push-forward'`.** The edited task is held back by its own links too: a drag, a keyboard
  step or `updateTask` cannot put it before what they allow. A successor that is bound on both of
  its edges is stretched, and a start the chart picks for it leaves days off
  (`scheduling.skipNonWorkingDays.move`).
- **React.** `scheduling` is passed to `<Gantt>` after the spread of `options`, from state: in React
  the props are the truth, so an option changed with `setOptions` on the ref would be overwritten by
  the next render. `onBeforeTaskChange` is given inline and always reads the current state.
