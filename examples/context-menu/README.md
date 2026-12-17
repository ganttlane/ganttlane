---
title: Context menu
description: The menu of a bar, opened by a right click, a long press or the keyboard, with your own actions, groups, disabled and destructive items.
category: Customization
order: 547
---

# Context menu

A bar can have a **context menu**. It opens on a right click, on a long press by touch, and on the
ContextMenu key or Shift + F10 for a focused bar (`keyboard.barFocus`). The chart has no items of
its own: **`contextMenu.render(context)`** returns them, usually as
`{ title, actions: [{ label, onSelect, group, disabled, destructive }] }`, or `null` for no menu.
With `@ganttlane/react` the `renderContextMenu` prop returns a `ReactNode` instead. Without either,
the browser's own menu opens, as before.

The bar is **outlined while its menu is open**, so it is clear whose menu it is. Nothing is selected,
because the example turns `selection.onClick` off. By default a click selects the task of a bar and so
does opening its menu, as in a file manager, and a selection that already holds the task stays as it
is.

```sh
pnpm add @ganttlane/dom                     # vanilla
pnpm add @ganttlane/react react react-dom   # React
```

## Files

- [`data.ts`](data.ts): two groups, a pottery course and its promotion, and their links. Kiln firing
  is `locked`.
- [`options.ts`](options.ts): no weekends, no selection by a click, the first scroll.
- [`helpers.ts`](helpers.ts): the items (`actionsFor`), shared by both flavours.
- [`vanilla.ts`](vanilla.ts): `contextMenu.render` returning actions.
- [`react.tsx`](react.tsx): `renderContextMenu` returning a `<Menu>` component.

## Options

| Option               | Value                   | What it does                                                              |
| -------------------- | ----------------------- | ------------------------------------------------------------------------- |
| `contextMenu.render` | a function              | The content of the menu (vanilla); `null` leaves the browser's menu       |
| `renderContextMenu`  | a function (React)      | The same, returning a `ReactNode`; replaces `contextMenu.render`          |
| `selection.onClick`  | `false`                 | Neither a click nor opening the menu selects the task                     |
| `task.locked`        | `true` on _Kiln firing_ | A task the user cannot change: every flag of `context.permissions` is off |
| `calendar.weekends`  | `[]`                    | No days off, so that a task moved by a week lands where it is put         |
| `scroll.initial`     | `'first-task'`          | Opens on the plan                                                         |

## What to try

Right click _Classes_: its menu opens, and the bar is outlined until it closes. "Mark as done" fills
its progress, "Move a week later" moves it and what depends on it, "Remove its dependencies" takes
its arrows away. Open the menu of _Kiln firing_: it is locked, so everything that would change it is
disabled. By the keyboard, press Tab until a bar has the focus, then Shift + F10; the arrow keys
walk the items, Enter chooses, Escape closes and gives the focus back to the bar. On a touch screen,
rest a finger on a bar.

## Notes

- **The context.** `render` is called with `{ task, parent, predecessors, successors, permissions,
selection, locale, api }`. `permissions` says what the chart would let the user do with the task
  (`move`, `resize`, `progress`, `link`): disable or leave out what it refuses, as
  [`helpers.ts`](helpers.ts) does. The menu opens on a read-only chart too.
- **Several tasks.** When `context.selection` holds the task the menu opened on, act on all of them if
  your items mean that. With `selection.onClick: false` the menu leaves the selection alone, so it may
  hold other tasks only.
- **It is rebuilt while open** when the task, its links, the selection or what may be edited
  change, and keeps the focused item. It closes on Escape, a press outside, a scroll of the chart, when
  its task is taken out of the selection, and when the task is gone.
- **Groups.** Actions with different `group` values are divided by a separator.
- **Style it** with the `--gantt-menu-*` custom properties. Unset, the items follow the
  `--gantt-control-*` tokens of the chart's other buttons. The outline of the bar is
  `--gantt-bar-menu-color` and `--gantt-bar-menu-width`.
- **React.** The menu is your own markup, drawn through a portal. Give each item
  `role="menuitem"`, so that the arrow keys find it, and call `api.hide()` after a choice. The
  example reuses the chart's classes (`gantt__popover-actions`, `gantt__popover-action`,
  `gantt__popover-separator`), so the items look like the vanilla ones and follow the theme.
