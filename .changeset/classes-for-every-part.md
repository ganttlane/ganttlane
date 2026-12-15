---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

Classes of your own on every part of the chart, so that Tailwind and other utility frameworks can style
it without a stylesheet of rules.

- `classNames`, an option of `createGantt` and a prop of `<Gantt>`: a map from the name of a part to its
  classes, `{ header: 'bg-white', barTrack: 'fill-teal-700' }`. The name is the library's class without
  `gantt__`, in camelCase. Your classes are added to the library's. `setOptions` changes them part by
  part, on the elements that are there. A part that does not exist is an `unknown-option` warning.
- `classNames` of the task list and of the toolbar, in vanilla and in React.
- `className` on a link, and on a column of the task list (its header cell and its cells).
- The header cells of the task list have a class of their own, `gantt-task-list__header-cell`, beside
  `gantt-task-list__cell`.

With Tailwind, name the order of the layers on the first line of your stylesheet:
`@layer theme, base, gantt, components, utilities;`.
