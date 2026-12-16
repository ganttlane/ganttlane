# @ganttlane/dom

An interactive gantt chart for the browser: a vanilla DOM renderer and a default CSS theme on top of
[`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md). `createGantt(container, options)` draws the chart, handles
pointer, touch, keyboard and scroll input, and returns an object with methods and events. It needs
no framework (it is what [`@ganttlane/react`](https://github.com/ganttlane/ganttlane/blob/main/packages/react/README.md) wraps), ships a stylesheet you can
use as it is, re-theme with CSS custom properties, or replace entirely, and draws only what is on
screen, so plans of thousands of tasks stay smooth.

> **Documentation:** the [documentation site](https://ganttlane.github.io/ganttlane/) has the guides,
> live examples next to their code (vanilla and React), and the generated
> [API reference](https://ganttlane.github.io/ganttlane/api/) of every export. This README is the
> reference of the package.

> **Status:** `0.x`: the API may still change between minor versions until `1.0`.

Coming from frappe-gantt, or from a modified fork of it? See the [migration guide](https://github.com/ganttlane/ganttlane/blob/main/MIGRATION.md).

## Contents

- [Install](#install)
- [Without a bundler](#without-a-bundler)
- [Quick start](#quick-start)
- [Concepts](#concepts)
- [Options](#options)
  - [Renderer options](#renderer-options)
- [Events](#events)
  - [Handlers that run during creation](#handlers-that-run-during-creation)
- [Methods](#methods)
- [Issues](#issues)
- [Tooltips, the link menu and day labels](#tooltips-the-link-menu-and-day-labels)
- [Custom bars and header cells](#custom-bars-and-header-cells)
- [Task list](#task-list)
- [Markers](#markers)
- [Toolbar](#toolbar)
- [Locale and strings](#locale-and-strings)
- [Theme](#theme)
  - [Themes](#themes)
  - [Re-theming](#re-theming)
  - [Per-element colours](#per-element-colours)
  - [Tokens](#tokens)
  - [CSS support](#css-support)
- [Unstyled contract](#unstyled-contract)
- [Behaviour](#behaviour)
  - [Expected progress](#expected-progress), [sticky bar labels](#sticky-bar-labels), [group toggle](#group-toggle)
  - [Context menu](#context-menu), [keyboard focus on the bars](#keyboard-focus-on-the-bars)
  - [Pointer input](#pointer-input), [right to left](#right-to-left)
  - [Scrolling](#scrolling), [back to tasks](#back-to-tasks), [initial scroll and `scrollTo*`](#initial-scroll-and-scrollto), [height](#height)
  - [Performance](#performance)
- [Bindings and building blocks](#bindings-and-building-blocks)
- [Accessibility](#accessibility)
- [Browser support](#browser-support)
- [Size](#size)
- [Limits and roadmap](#limits-and-roadmap)
- [Examples](#examples)

## Install

```sh
# pick one
pnpm add @ganttlane/dom
npm install @ganttlane/dom
yarn add @ganttlane/dom
bun add @ganttlane/dom
```

- `@ganttlane/dom` depends on [`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md), so this one install is enough to
  draw a chart. ESM only, with TypeScript declarations; TypeScript must resolve package `exports`
  (`moduleResolution` of `bundler`, `node16` or `nodenext`).
- **Strict pnpm** lets you import only what your own `package.json` lists. The **types** of the
  core that a signature of this package names, however deep (`Task`, `Link`, `TaskRecord`,
  `ChangeSet`, `Issue`, `GanttCore`, `GanttEventMap`, and the results of `updateTask`, `addLink`,
  `removeLink` and `undo`, the payloads of the events, the option groups, the before-hooks, …)
  are re-exported by this package, types only, so
  `import type { Task, ChangeSet, LinkCreateResult } from '@ganttlane/dom'` works. **Runtime** values of the core are
  not: add `@ganttlane/core` (the same version) to import `patchTasks` (controlled data),
  `createGanttCore` (a core of your own for `mountRenderer`) or the building blocks.
- **The stylesheet is a separate file**, `@ganttlane/dom/styles.css`. The JavaScript never imports
  it, so bundlers, CSS-in-JS setups and plain `<link>` tags all work. Import it once per page. With
  TypeScript 6, which checks side-effect imports (`noUncheckedSideEffectImports` is on by default),
  `import '@ganttlane/dom/styles.css'` type-checks as it is: the subpath ships an (empty) declaration
  file. The CSS is in `@layer gantt`, so any style of your own wins without `!important`.
- **The look of the [toolbar](#toolbar) is a file of its own**, `@ganttlane/dom/toolbar.css`, and optional:
  import it as well for a ready-made toolbar, or leave it out and style the controls yourself.
- Have the stylesheet **in effect before you mount**: the chart measures its container when it is
  created, and a stylesheet that is still loading (WebKit may run a module script first) gives it the
  unstyled layout to measure. A position the chart could not take for that reason is taken again
  when the scroller is resized, but a date aligned to the middle of the viewport (`align`) was
  centred on the unstyled width.

## Without a bundler

A page with no build step can load the package from a CDN. `VERSION` below is the version you
tested: a range such as `0.4` (a minor version, while the packages are `0.x`) or `1` (a major one,
from 1.0) takes fixes and never a breaking change.

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@ganttlane/dom@VERSION/dist/styles.min.css"
/>
<script src="https://cdn.jsdelivr.net/npm/@ganttlane/dom@VERSION/dist/ganttlane.global.prod.js"></script>
<div id="chart" style="height: 420px"></div>
<script>
  Ganttlane.createGantt(document.getElementById('chart'), { tasks: [] });
</script>
```

- **`dist/ganttlane.global.prod.js`** is minified (short issue messages) and sets one global,
  `Ganttlane`, with everything this package exports plus `createTaskList`, `createToolbar` and
  `fromFrappeGanttOptions`. It needs nothing else: the core, `@internationalized/date` and
  `valibot` are inside. `https://cdn.jsdelivr.net/npm/@ganttlane/dom` and unpkg serve it when you
  give no file.
- **`dist/ganttlane.global.js`** is the readable build, with the full issue messages and the hints
  for old option names. Use it while you write the page or move from frappe-gantt.
- **`dist/styles.min.css`** is `styles.css` minified (6.3 kB gzipped).
- **`dist/toolbar.min.css`** is `toolbar.css`, the optional look of the [toolbar](#toolbar), minified.
- **`dist/THIRD-PARTY-LICENSES.txt`** holds the licences of the code inside the scripts.
- The files are not in `exports`: a bundler never picks them up, and `import '@ganttlane/dom'` is
  unchanged. If you have a bundler, use the package: the script is about 330 kB (111 kB gzipped)
  because it holds the whole library with its calendar, where frappe-gantt's file is 25.6 kB.
- To load the package as a module instead, import it in a `<script type="module">` from
  `https://cdn.jsdelivr.net/npm/@ganttlane/dom@VERSION/+esm` (or `https://esm.sh/@ganttlane/dom@VERSION`).
- For a page that must not change, name the exact version and add `integrity="sha384-…"` and
  `crossorigin="anonymous"` to the tags; SRI cannot be used with a range. Compute the hash from the
  file the CDN serves:
  `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`.

## Quick start

```html
<div id="chart" style="height: 420px"></div>
```

```ts
import '@ganttlane/dom/styles.css';
import { createGantt } from '@ganttlane/dom';

// What `task.data` holds: it is the type of `record.task.data` in every event and render function.
interface Meta {
  owner: string;
}

const container = document.querySelector<HTMLElement>('#chart');
if (!container) throw new Error('#chart not found');

const gantt = createGantt<Meta>(container, {
  tasks: [
    {
      id: 'design',
      name: 'Design',
      start: '2026-03-02',
      end: '2026-03-06',
      progress: 60,
      data: { owner: 'Ann' },
    },
    { id: 'build', name: 'Build', start: '2026-03-09', end: '2026-03-20' },
  ],
  links: [{ source: 'design', target: 'build' }],
  viewMode: 'week',
  scroll: { initial: 'first-task' },
  theme: 'auto',
  tooltip: { delay: 300 },
  onTasksChange: (changeSet) => {
    console.log(changeSet.reason, changeSet.changes.length);
  },
});

// Later, without recreating the chart: options, view, scrolling, data, events.
gantt.setOptions({ theme: 'dark', locale: 'uk' });
gantt.setViewMode('month');
gantt.scrollToTask('build');
const off = gantt.on('taskClick', (record) => {
  console.log(record.task.data?.owner);
});

// The edit session ("Edit mode: Save / Cancel"). Changes are applied as they happen (`getTask()`
// shows them, `tasksChange` fires); `rollback()` puts back the data that `begin()` found.
gantt.edit.begin();
// ... the user drags bars ...
gantt.edit.getChanges(); // the net difference from the data at `begin()`
gantt.edit.commit(); // closes the session and returns that difference; or gantt.edit.rollback()

// Removes every node, listener, observer and timer the chart added, then destroys its core.
// Safe to call twice.
off();
gantt.destroy();
```

- **The container needs a height**: the chart fills it and scrolls inside it. Or give the chart its
  own with `layout.height`: a number of px, or `'auto'` to let it grow with its rows and the page
  scroll it (see [Height](#height)). The container should be empty; the chart adds one `div.gantt` to
  it and removes it on `destroy()`.
- **The container is an element.** `createGantt` throws a `TypeError` when `container` is not an
  element (a selector string, `null`, `undefined`); nothing else throws. A bad option or bad data is
  an [issue](#issues) and its default is used. (An error that one of your own handlers throws is
  reported as [Events](#events) describes.)
- **Some handlers run before `createGantt` returns.** The chart reports its first range and scroll
  position while it mounts, so `onRangeChange` and `onScroll` are called inside `createGantt`, and
  `onIssues` is when the first options or data have issues. A handler that reads the `gantt`
  variable finds it unset: see [Handlers that run during creation](#handlers-that-run-during-creation).
- **It needs a DOM.** `createGantt` measures and draws into the element, so it is for the browser.
  On a server import types only (`import type { Task } from '@ganttlane/dom'`), or use
  [`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md), which has no DOM. `@ganttlane/react` renders its container
  on a server and draws the chart after hydration.
- **Open on your plan.** `scroll.initial` is `'today'` by default. A plan in the past or the future
  then opens at the nearest end of its range; use `'first-task'` or `'start'` for fixed dates.
- **Your options, tasks and links are never mutated**, and a value that cannot be used never throws:
  it is an [issue](#issues) and its default is used.

More complete, runnable examples (basic, controlled data, an edit session with Save and Cancel,
working days at hourly granularity, a custom tooltip, a release plan; each in vanilla and in React)
are in [`examples/`](https://github.com/ganttlane/ganttlane/tree/main/examples), one folder each, and run live, next to their code, on the
[documentation site](https://ganttlane.github.io/ganttlane/examples/); the playground (`pnpm dev`, see
[the root README](https://github.com/ganttlane/ganttlane/blob/main/README.md#the-playground)) is the demo of everything.

## Concepts

The data model, the scheduling rules and the edit flow are the core's. This is the short version;
the details are in [`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md#concepts).

- **Tasks and links.** A task has an `id`, a `name`, a `start` and an `end` (or a `duration`); a
  link joins a `source` to a `target` with a type (`FS`, `SS`, `FF`, `SF`) and a lag. Tasks nest
  through `parentId`, and a child can be pinned to its parent's edges. The chart never changes
  your objects: the computed form of a task is a `TaskRecord` (`gantt.getTask(id)`, or the argument
  of an event) with `Date`s, lengths, working days, progress, `issues` and `conflicts`.
- **Dates are floating wall-clock time.** `'2026-03-02'` is a day (its end is inclusive: the last day),
  `'2026-03-02T09:30'` a moment. There are no time zones, and strings with `Z` or an offset are
  rejected. A `Date` is read through the local clock.
- **Granularity and alignment.** `scheduling.granularity` (default `'1d'`) is the data step: every
  date, duration and lag is a multiple of it. For planning inside a day set `'1h'`, `'30min'`, …
  Input off the step is reported (`misaligned`) and aligned by `scheduling.alignInput`.
- **Work calendar.** `calendar` (`weekends`, `holidays`, `workingDays`, `isWorkingDay`) decides which
  days work; `durationMode: 'working'` counts durations in working time, and drags land on working
  days (`scheduling.skipNonWorkingDays`).
- **Propagation.** An edit moves the tasks linked to it, and the children pinned to it, keeping their
  lags, or with `scheduling.propagation: 'push-forward'` only later and only when a link would break
  (`'none'` leaves linked tasks alone). The result is one `ChangeSet` with every task touched, and its
  `conflicts` (a bar on a day off, a child outside its parent, a violated link).
- **Controlled and uncontrolled data.** By default the chart owns the tasks: a drag changes them and
  `onTasksChange` tells you. With `dataMode: 'controlled'` you own them: every committed change is
  reported, shown as a draft, and applied when you pass the new tasks back with `setTasks`;
  `patchTasks(tasks, changeSet, gantt.core.getSnapshot().state.derived.model)` from
  `@ganttlane/core` writes a change set into your own tasks in their own shape (a short
  [example](https://github.com/ganttlane/ganttlane/tree/main/examples/controlled-data) has the whole loop). With React the `tasks` /
  `defaultTasks` props make the choice, see
  [`@ganttlane/react`](https://github.com/ganttlane/ganttlane/blob/main/packages/react/README.md#controlled-and-uncontrolled).
- **Edit sessions and history.** `gantt.edit.begin()`, `commit()` and `rollback()` are the
  "Edit, Save, Cancel" flow. A session does not hold changes back: they are applied as they happen
  (`getTask()` shows them, `tasksChange` fires). `begin()` remembers the data, `edit.getChanges()` is
  the net difference from it, `commit()` closes the session and returns that difference, and
  `rollback()` puts the remembered data back. Undo and redo need `history: true`: then `undo()` and
  `redo()` step through one entry per action, inside a session too. A before-hook,
  `onBeforeTaskChange`, can cancel or rewrite a change, also after asking the user.
- **Issues.** Bad options and bad data are reported, repaired and never thrown. See
  [Issues](#issues).

## Options

`createGantt(container, options)` takes one flat object: the core's options and the renderer's.
`gantt.setOptions(patch)` changes any of them later without recreating the chart.

| Option                                                                                       | Goes to      | What it is                                                                                          |
| -------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------- |
| `tasks`, `links`, `dataMode`, `dates`, `calendar`, `scheduling`, `hierarchy`                 | the core     | The data and the rules that schedule it                                                             |
| `viewMode`, `viewModes`, `locale`, `now`, `timeline`, `zoom`, `scroll`                       | the core     | The view: scale, range, scrolling                                                                   |
| `layout` (but `height`), `editing`, `selection`, `history`, `interaction`                    | the core     | Sizes, editing from the UI, undo, gestures                                                          |
| `on<Event>`, `onBeforeTaskChange`, `onBeforeLinkCreate`                                      | the core     | One handler per event (see [Events](#events)); `gantt.on` adds more                                 |
| `onIssues`                                                                                   | the chart    | Problems with the data and the options, the renderer's included (see [Issues](#issues)); a function |
| `theme`                                                                                      | the renderer | `'auto'` (default), `'light'` or `'dark'` (see [Themes](#themes))                                   |
| `strings`                                                                                    | the renderer | The words of the chart (see [Locale and strings](#locale-and-strings))                              |
| `classNames`                                                                                 | the renderer | Classes of yours on the parts of the chart (see [Classes of your own](#classes-of-your-own))        |
| `layout.height`                                                                              | the renderer | `'auto'`, a number of px, or the container's (see [Height](#height))                                |
| `display`, `highlights`, `markers`, `tooltip`, `linkMenu`, `contextMenu`, `highlightTooltip` | the renderer | Grid lines, today line, non-working days, bar labels, markers, … and popovers (see below)           |
| `direction`                                                                                  | the core     | `'ltr'` (default), `'rtl'` or `'auto'` (from `locale`): see [Right to left](#right-to-left)         |
| `renderer: { idPrefix, layers, frames }`                                                     | the renderer | How the renderer is mounted (stable ids, replacement layers, a frame source); at creation only      |

The **core's options** (the first four rows) are listed with their types and defaults in
[`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md#options): `tasks`, `links`, `dataMode`, `dates.endInclusive`,
`calendar.*`, `scheduling.*` (granularity, alignment, snap, propagation, durations),
`hierarchy.*`, `viewMode` / `viewModes`, `locale`, `now`, `timeline.*` (range, padding, infinite
timeline), `scroll.*` (initial position, behaviour, alignment, drag autoscroll), `layout.*` (row,
bar and header sizes), `editing`, `selection`, `history` and `interaction.*`.

`editing` switches editing **from the UI** on and off, in whole (`false` is a view-only chart: no
drag, resize, progress change or link drawing) or by kind (`{ move, resize, progress, links }`), and
`task.editable` overrides it per task. It does not stop your own calls: `updateTask`, `addLink` and
`removeLink` still commit (`setTasks` is no change of the chart's, see [Methods](#methods)).
`history` is off until you set `history: true` (or
`{ limit }`, default 100): it records one entry per action for `undo()` and `redo()`.
`selection` is what a click does to the selected tasks: `onClick` selects the bar that is clicked,
`clearOnEmptyClick` clears them on a click on an empty part of the chart (on with `onClick`, unless you
set it to `false`), and `multiple` makes Ctrl or Cmd + click add the task or take it out. All are off
by default.
`keyboard.barFocus` lets bars take the keyboard focus, `keyboard.edit` lets the arrow keys move and
resize the bar that has it, `keyboard.announce` says selection changes in a live region, and
`keyboard.undo` makes Ctrl or Cmd + Z undo and Ctrl or Cmd + Shift + Z or Ctrl + Y redo (see
[Keyboard focus](#keyboard-focus-on-the-bars)); all four are off by default too.

Defaults: `locale` is `'en'`, not the browser's, so that a server and a browser draw the same text;
`theme` is `'auto'`; `scroll.initial` is `'today'`; `timeline.infinite` is off. Keys nobody knows are
ignored, your options, tasks and links are never mutated, and a value that cannot be used never
throws: it is an issue, and its default is used.

**`TData`** is the type of `task.data`. It flows through `tasks`, the records of every event and
query, and the context of `tooltip.render`, `linkMenu.render`, `display.renderBarLabel` and `display.renderBar`; without a
type argument it is inferred from `tasks`.

### Renderer options

| Option                         | Type / values                                                            | Default                                                                                                                       | Meaning                                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `zoom.wheel`                   | `boolean`                                                                | `false`                                                                                                                       |
| `zoom.pinch`                   | `boolean`                                                                | `false`                                                                                                                       |
| `theme`                        | `'auto'` \| `'light'` \| `'dark'`                                        | `'auto'`                                                                                                                      | The `data-theme` of the chart; changes at runtime without a redraw                                                     |
| `strings`                      | partial `GanttStrings`                                                   | English                                                                                                                       | Every text the chart writes itself: [Locale and strings](#locale-and-strings)                                          |
| `classNames`                   | `{ [part]: string }`                                                     | none                                                                                                                          | Classes of yours on the parts of the chart, beside the library's: [Classes of your own](#classes-of-your-own)          |
| `layout.height`                | `number` \| `'auto'`                                                     | the container's                                                                                                               | [Height](#height): a number of px, or as tall as the rows with the page scrolling                                      |
| `display.gridLines`            | `'both'` \| `'vertical'` \| `'horizontal'` \| `'none'`                   | `'both'`                                                                                                                      | Which grid lines the body draws                                                                                        |
| `display.today`                | `boolean`                                                                | `true`                                                                                                                        | The today line, and its marker and highlighted cell in the header                                                      |
| `display.nonWorkingDays`       | `'fill'` \| `'stripes'` \| `false`                                       | `'fill'`                                                                                                                      | How days off (weekends, holidays) are shown                                                                            |
| `display.highlights`           | `boolean`                                                                | `true`                                                                                                                        | Whether the `highlights` below are drawn                                                                               |
| `display.rowHover`             | `boolean` (see [Task list](#task-list))                                  | `false`                                                                                                                       |
| `display.rowStripes`           | `'row'` \| `'group'` \| `false`                                          | `false`                                                                                                                       | Zebra rows, per row or per group (a parent with its children)                                                          |
| `display.barLabel`             | `'auto'` \| `'inside'` \| `'outside'` \| `'none'`                        | `'auto'`                                                                                                                      | Where the label goes; `'auto'` puts it inside when it fits, else outside                                               |
| `display.renderBarLabel`       | `(context) => Node \| DisposableNode \| string \| null`                  | the name                                                                                                                      | Custom label content: [Tooltips](#tooltips-the-link-menu-and-day-labels) has the node rules                            |
| `display.renderBar`            | `(context) => Node \| DisposableNode \| null`                            | the chart's bar                                                                                                               | Content of yours for a whole bar: [Custom bars and header cells](#custom-bars-and-header-cells)                        |
| `display.renderHeaderCell`     | `(context) => Node \| DisposableNode \| string \| null`                  | the chart's label                                                                                                             | Content of yours for a header cell: [Custom bars and header cells](#custom-bars-and-header-cells)                      |
| `display.headerRangeHighlight` | `boolean`                                                                | `true`                                                                                                                        | Highlights the hovered bar's range in the header                                                                       |
| `display.linkCurveRadius`      | `number` (px)                                                            | `5`                                                                                                                           | The largest corner radius of an arrow                                                                                  |
| `display.stickyBarLabels`      | `boolean`                                                                | `false`                                                                                                                       | Labels inside bars stay in view while scrolling sideways: [Sticky bar labels](#sticky-bar-labels)                      |
| `display.groupToggle`          | `boolean`                                                                | `true`                                                                                                                        | A chevron on the bar of a group that opens and shuts it: [Group toggle](#group-toggle)                                 |
| `display.expectedProgress`     | `boolean`                                                                | `false`                                                                                                                       | A band showing where each task should be by now: [Expected progress](#expected-progress)                               |
| `display.backToTasks`          | `boolean`                                                                | `true`                                                                                                                        | A button over the chart while no task is in view ([Back to tasks](#back-to-tasks))                                     |
| `highlights`                   | `{ id, dates?, range?, match?, label?, className?, color? }[]`           | none                                                                                                                          | Highlighted days, visual only: they change no schedule (details below)                                                 |
| `markers`                      | `{ id, date, edge?, label?, className?, color? }[]`                      | none                                                                                                                          | Lines at dates with labels: [Markers](#markers)                                                                        |
| `tooltip`                      | `{ trigger, followCursor, showWhileDragging, render, delay, placement }` | `'hover'`, `false`, `true`, built in, `150`, `'top'` (a field left out takes its default; `setOptions` takes the group whole) | The task tooltip: [Tooltips](#tooltips-the-link-menu-and-day-labels)                                                   |
| `linkMenu`                     | `{ render, onRemove }`                                                   | a remove action; `onRemove` is `removeLink`                                                                                   | The menu a click on an arrow opens                                                                                     |
| `contextMenu`                  | `{ render }`                                                             | none                                                                                                                          | The menu of a bar ([Context menu](#context-menu))                                                                      |
| `highlightTooltip`             | `{ followCursor }`                                                       | `{ followCursor: false }`                                                                                                     | The label of a highlighted day or a holiday                                                                            |
| `renderer.idPrefix`            | `string`                                                                 | `gantt-1`, `gantt-2`, …                                                                                                       | Prefix of every element id and the id of the root; give your own for ids that repeat across renders (server rendering) |
| `renderer.layers`              | `{ [name]: factory }`                                                    | built in                                                                                                                      | Replaces built-in layers by name (advanced: custom renderers and tests)                                                |
| `renderer.frames`              | `{ request, cancel }`                                                    | `requestAnimationFrame`                                                                                                       | Where frames come from; mainly for tests                                                                               |

`zoom.wheel` turns on `Ctrl` + wheel (and a pinch on a trackpad) around the pointer, `zoom.pinch`
a pinch with two fingers on a touch screen. Without `zoom.min` and `zoom.max` a gesture stays within
a tenth and ten times the view mode's scale. The rest of the `zoom` group, and what zoom levels and
widened bars are, is in [`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md#zoom).

A **highlight** marks days without touching any schedule: `dates` are single days, `range` is
`{ start, end }` with both ends inclusive, `match` is a predicate of a calendar day (`{ dayKey, date, weekday, year, month, day }`),
and they may be combined; `label` (text, or a function of the day) shows when the day is hovered,
`className` is added to the highlight's nodes and `color` sets `--gantt-highlight-color` on them. A
holiday of the work calendar shows its name the same way.

`display` and `classNames` are merged field by field with what was set before, and `undefined` puts a
field back to its default; the popover groups `tooltip`, `linkMenu`, `contextMenu` and `highlightTooltip` and the list
`highlights` are taken whole (see `setOptions` under [Methods](#methods)).

## Events

Every event has an `on<Event>` option and a listener added with `gantt.on(name, handler)`, which
returns a function that removes it; both take the same arguments. Payloads that carry a task are the
`TaskRecord` (with `Date`s); a `ChangeSet` carries the core's floating numbers so it can be handed
back to the core and to `patchTasks`.

| Event                | Arguments                                         | When                                                                                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tasksChange`        | `(changeSet)`                                     | A change committed: one per action, with every task it touched. Also undo and redo                                                                                                                                                                                                                           |
| `taskDatesChange`    | `(record, { start, end, endExclusive })`          | A convenience after `tasksChange`, per task whose dates changed                                                                                                                                                                                                                                              |
| `taskProgressChange` | `(record, progress)`                              | The same for progress                                                                                                                                                                                                                                                                                        |
| `linkCreate`         | `(link, id)`                                      | A link was created (the id may be `…#2` if the default one was taken)                                                                                                                                                                                                                                        |
| `linkDelete`         | `(linkRecord)`                                    | A link was deleted                                                                                                                                                                                                                                                                                           |
| `linkClick`          | `(linkRecord, event)`                             | An arrow was clicked; it is now the selected link and its menu opens                                                                                                                                                                                                                                         |
| `taskClick`          | `(record, event)`                                 | A bar was clicked (never after a drag)                                                                                                                                                                                                                                                                       |
| `taskDoubleClick`    | `(record, event)`                                 | A bar was double-clicked                                                                                                                                                                                                                                                                                     |
| `taskHoverChange`    | `(record \| null, event)`                         | The task under the pointer changed                                                                                                                                                                                                                                                                           |
| `selectionChange`    | `(selectedKeys, selectedLink)`                    | The selected tasks (by `select()`) or link (by a click) changed                                                                                                                                                                                                                                              |
| `viewModeChange`     | `(viewMode)`                                      | The view mode changed                                                                                                                                                                                                                                                                                        |
| `rangeChange`        | `({ start, end, reason })`                        | The timeline range changed: for lazy loading by date. Also once at start (`'initial'`)                                                                                                                                                                                                                       |
| `rowsChange`         | `(rows)`                                          | What `getRows()` returns changed: a group opened or shut, a name, committed dates. Not during a drag preview                                                                                                                                                                                                 |
| `rowHoverChange`     | `(record \| null)`                                | The lit row changed: the pointer's row in the chart, or `setHoveredRow`                                                                                                                                                                                                                                      |
| `focusChange`        | `(record \| null)`                                | The task whose row or bar has the keyboard focus changed (`focusTask`)                                                                                                                                                                                                                                       |
| `expandedChange`     | `(expandedKeys, expandedIds)`                     | `expand`, `collapse`, `expandAll` or `collapseAll` changed the expanded parents                                                                                                                                                                                                                              |
| `scroll`             | `({ x, y, date, range })`                         | The scroll position changed (and once at start); `date` is at the left edge of the viewport and `range` is the dates in view (`{ start, end }`). Also for a scroll the core requests itself (the initial scroll, an instant `scrollTo*`): that one is reported at once, before the renderer has performed it |
| `editRollback`       | `(sessionChanges)`                                | A session was cancelled: the inverse for controlled data to apply                                                                                                                                                                                                                                            |
| `dirtyChange`        | `({ isDirty })`                                   | `edit.isDirty` flipped                                                                                                                                                                                                                                                                                       |
| `historyChange`      | `({ canUndo, canRedo })`                          | What undo and redo can do changed                                                                                                                                                                                                                                                                            |
| `editRefused`        | `({ gesture, id, target?, reason, at })`          | A drag or a link was refused: `'busy'`, `'permission'`, `'unknown-task'`, `'self'`, `'cycle'`, `'duplicate'`                                                                                                                                                                                                 |
| `issues`             | `({ source, issues })`                            | The issues of the data or the options changed (see [Issues](#issues))                                                                                                                                                                                                                                        |
| `error`              | `({ error, source: 'listener' \| 'hook', name })` | A listener or a before-hook threw                                                                                                                                                                                                                                                                            |

The option names are `onTasksChange`, `onTaskDatesChange`, `onTaskProgressChange`, `onLinkCreate`,
`onLinkDelete`, `onLinkClick`, `onTaskClick`, `onTaskDoubleClick`, `onTaskHoverChange`,
`onSelectionChange`, `onViewModeChange`, `onRangeChange`, `onExpandedChange`, `onRowsChange`,
`onRowHoverChange`, `onFocusChange`, `onScroll`, `onEditRollback`, `onDirtyChange`,
`onHistoryChange`, `onEditRefused`, `onIssues` and `onError`.

`expandedChange` gives what the chart keeps (`'all'`, or a list that may name tasks without
children) and, as its second argument, the parents that are expanded now, always as a list. One more
event has no option: `gantt.on('appearanceChange', (appearance) => …)` fires when `getAppearance()`
changes.

Two before-hooks are options only. `onBeforeTaskChange({ changeSet, reason, conflicts })` runs before
a change is committed (a drag, `updateTask`): return `false` to cancel it, a `ChangeSet` to
replace it (it is re-validated and re-aligned), or nothing (or `true`) to let it pass; it may be
async, for a confirmation (a function that returns `Promise<boolean | void>` is a hook).
`onBeforeLinkCreate({ link, id, wouldCreateCycle })` returns `false` to
refuse a link; a link that would close a cycle is refused whatever it answers. A hook that throws or
rejects cancels the change and reports to `error`. Rolling back an edit session and stepping through
the history never ask the hooks.

A handler that throws does not break the others or the chart: the error goes to `onError` when you
have one. With no `error` listener it depends on what caused the event:

- **A call of yours** (`updateTask`, `addLink`, `removeLink`, `select`, `setTasks`, `setOptions`,
  `setViewMode`, `scrollTo*`, `edit.*`, `undo`, …, and `createGantt` itself for `onIssues`)
  **rethrows** what the handlers threw, once the call is done and the change has happened: one
  error as it is, several as an `AggregateError`. A plain method throws synchronously; the async
  ones (`updateTask`, `addLink`, `removeLink`) reject their promise, so
  `await gantt.updateTask(…)` inside a `try` sees the error of your `onTasksChange`.
- **The chart's own input** (the pointer, a scroll, a resize, the clock: what the renderer reports
  to the core) cannot throw into the browser's event loop, so the error goes to the host's
  unhandled-rejection channel instead (the console, your error tracker, an `unhandledrejection`
  listener).

### Handlers that run during creation

A handler given as an option can run **before `createGantt` returns**: the chart reports its first
range and scroll position while it mounts, so `onRangeChange` (reason `'initial'`) and `onScroll`
always are (a container with no width yet, such as a hidden one, waits for its first resize), and
`onIssues` is when the first options or data have issues. A handler that reads the `gantt` variable
would find it unset (a `const` is in its temporal dead zone, a `let` is `undefined`). Declare it
first and guard, or register the handler once the chart exists:

```ts
import { createGantt, type Gantt } from '@ganttlane/dom';

// `container` and `tasks` as in the quick start.
let gantt: Gantt | undefined;
gantt = createGantt(container, {
  tasks,
  // Runs inside `createGantt`: `gantt` is not assigned yet.
  onRangeChange: ({ start, end }) => {
    gantt?.scrollToDate(start); // guarded
  },
});

// Or add the listener afterwards: it hears everything from then on.
const off = gantt.on('rangeChange', ({ reason }) => console.log(reason));
```

The events of creation are not replayed to a listener added later (the first issues are always
there to read with `gantt.getIssues()`). `@ganttlane/react` holds them back instead: they are
delivered once the component is committed, so a handler there can use the `ref` (see
[How props reach the chart](https://github.com/ganttlane/ganttlane/blob/main/packages/react/README.md#how-props-reach-the-chart)).

## Methods

All of them are on the object `createGantt` returns and need no `this`. After `destroy()` the
commands (everything but the queries and `core`) do nothing, and the queries (`getTask`, `getLink`,
`getVisibleRange`, `getRowMetrics`, `getBarRect`, `getIssues`, `canUndo`, `canRedo`) keep answering
from the state the chart had when it was destroyed, so that a clean-up can read what the user left
behind.

| Group        | Methods                                                                                                                                                                         | Returns                                                                                                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data         | `setTasks(tasks)`, `setLinks(links)`                                                                                                                                            | nothing                                                                                                                                                                                                                          |
|              | `updateTask(id, { start?, end?, progress? }, { snap? })`                                                                                                                        | a promise of `{ status }`: `'committed'` (with `changeSet`), `'unchanged'`, `'rejected'` (`reason` `'unknown-task'` or `'invalid-value'`), `'cancelled'` (`reason` `'hook'`, `'error'` or `'disposed'`) or `'busy'`              |
|              | `nudge(id, gesture, direction, { toLimit? })`                                                                                                                                   | a promise of the commit's result, or `{ status: 'refused', reason }`: one snap step of `'move'`, `'resize-start'`, `'resize-end'` or `'progress'`, `-1` or `1`, what an arrow key does; `toLimit` takes the progress to 0 or 100 |
|              | `canConnect(link)`, `connect(link)`                                                                                                                                             | `canConnect` answers why the user may not draw the link, or `undefined`; `connect` creates it as drawing does (permissions, hooks) and resolves to `addLink`'s result or `{ status: 'refused', reason }` (`ConnectResult`)       |
|              | `addLink(link)`, `removeLink(id)`                                                                                                                                               | a promise of `{ status: 'created' \| 'deleted' }`, `{ status: 'rejected', reason }`, `{ status: 'cancelled', reason: 'hook' \| 'error' \| 'disposed' }` or `{ status: 'busy' }`                                                  |
| Options      | `setOptions(patch)`                                                                                                                                                             | the issues of the options now in use                                                                                                                                                                                             |
| View         | `setViewMode(id, { keepScroll })`, `zoomTo(pxPerDay, { anchor })`, `zoomIn(options)`, `zoomOut(options)`, `canZoomIn`, `canZoomOut`, `zoomToFit(target?, { behavior })`         | nothing; the two `can…` are booleans                                                                                                                                                                                             |
| Scrolling    | `scrollToDate(date, { align, behavior })`, `scrollToToday(options)`, `scrollToTask(id, { align, alignY, behavior, expand })`                                                    | nothing                                                                                                                                                                                                                          |
| Rows         | `expand(id)`, `collapse(id)`, `toggle(id)`, `expandAll()`, `collapseAll()`, `setHoveredRow(id)`, `focusTask(id)`, `focusBar(id)`                                                | nothing                                                                                                                                                                                                                          |
| Selection    | `select(ids)`, `selectLink(id)`, `clearSelection()`                                                                                                                             | nothing                                                                                                                                                                                                                          |
| Queries      | `getTask(id)`, `getLink(id)`, `getVisibleRange()`, `getRowMetrics(id)`, `getBarRect(id)`, `getRows()`, `getRowWindow()`, `getLayoutMetrics()`, `getAppearance()`, `getIssues()` | a `TaskRecord`, a `LinkRecord`, `{ start, end }`, row metrics, bar geometry (in body px, a drag in progress included), `{ data, options }`                                                                                       |
| Popovers     | `hideTooltip()`                                                                                                                                                                 | nothing                                                                                                                                                                                                                          |
| Edit session | `edit.begin()`, `edit.commit()`, `edit.rollback()`, `edit.getChanges()`, `edit.isOpen`, `edit.isDirty`                                                                          | `{ status }` (synchronous): `'begun'` or `'already-open'`; `'committed'` or `'rolled-back'` (with `changes`); `'no-session'`, `'busy'` or `'cancelled'`. The session's `SessionChanges`, booleans                                |
| History      | `undo()`, `redo()`, `canUndo`, `canRedo` (need `history: true`)                                                                                                                 | `{ status }`: `'undone'` or `'redone'` (with the `entry`), `'empty'`, `'stale'`, `'busy'` or `'cancelled'`                                                                                                                       |
| Events       | `on(event, handler)`                                                                                                                                                            | a function that removes the listener                                                                                                                                                                                             |
| Life cycle   | `destroy()`; `core`                                                                                                                                                             | `core` is the chart's `GanttCore`, for what the facade leaves out                                                                                                                                                                |

- **The view methods return nothing.** `setViewMode`, `zoomTo`, `zoomIn`, `zoomOut`, `zoomToFit` and the `scrollTo*` methods make
  the chart scroll in its next frame; the request that the core makes for the renderer is not
  yours to apply (`gantt.core.scrollToTask(…)` returns it, and the renderer still applies it).
  `scrollToTask` scrolls both axes and expands the collapsed parents of a hidden row unless
  `expand: false`. Its `align` (sideways) and `alignY` (vertically) also take `'nearest'`, the least
  scroll that shows it and none when it is in view, and `false`, which leaves that axis alone.
  `scrollTo({ left, top, behavior })` goes to a position on either axis or both: `top` is in body
  pixels (the first row is at `0`), and both are clamped to the content. A `scrollTo*` or `zoomToFit` made before
  the chart has a width is not lost: it replaces `scroll.initial` when the chart gets one.
- **For what stands beside the chart.** `getRows()` is the visible rows in order, each with `id`,
  `index`, `name`, `depth`, `hasChildren`, `isExpanded`, `rootId`, the stripes, `setSize`, `position`
  and `record`; the array and the rows keep their identity until something in them changes, so
  comparing them says whether to draw again. It costs O(rows) after such a change, about 15 ms for
  10 000 tasks, and only when it is read. `getRowWindow()` says which rows the chart draws
  (`firstRow`, `lastRow`), `getLayoutMetrics()` its sizes (`headerHeight`, `rowHeight`, `barHeight`,
  `bodyHeight`, `contentWidth`, `viewportWidth`, `viewportHeight`) and `getAppearance()` its `theme`,
  `height`, `rowStripes`, `rowHover`, `multiSelect` and `strings`. `setHoveredRow(id)` lights a row from outside
  the chart (`snapshot.hoveredRow`), and `focusTask(id)` says which task's row or bar has the keyboard
  focus (`snapshot.focusedTask`). The [task list](#task-list) is built on these and nothing else, and
  you can build your own on them.
- **`updateTask(id, { start, end, progress })`** is a change from code. It propagates exactly like
  the drag it stands for (`start` alone moves the task, `end` alone moves its end edge, both set
  both) and runs `onBeforeTaskChange` with `reason: 'api'`. Values are exact (no snapping to the
  view mode and no rolling onto working days; only `'push-forward'` holds the task back at its own
  links), and a value off the granularity follows
  `scheduling.alignInput`; pass `{ snap: true }` as the third argument to snap the change like that
  drag instead. A locked task is `'unchanged'`; an unknown task or an end that is not
  after the start is `'rejected'` (`reason` `'unknown-task'` or `'invalid-value'`, with `issues`); a
  before-hook that answers `false` makes it `'cancelled'` with `reason: 'hook'`, one that throws,
  rejects or answers something else with `reason: 'error'`; while a controlled change waits for your
  `setTasks` the chart is busy and the answer is `'busy'`. After `destroy()` it resolves
  `{ status: 'cancelled', reason: 'disposed' }`.
- **`addLink` and `removeLink`** check the link first (shape, type, lag), then that both tasks exist,
  that it is not a duplicate and that it closes no cycle, and run `onBeforeLinkCreate` for a new
  one. A refusal is `{ status: 'rejected', reason }` with `reason` `'invalid'`, `'unknown-task'`,
  `'duplicate'`, `'cycle'` or, for `removeLink` with an id that is no link, `'unknown-link'`. Two
  more answers: `{ status: 'cancelled', reason }`, where `reason` is `'hook'` (`onBeforeLinkCreate`
  answered `false`), `'error'` (it threw, rejected or answered something else than a boolean) or
  `'disposed'` (the chart was destroyed, the only way `removeLink` is cancelled), and
  `{ status: 'busy' }` while another change waits for a hook or, with controlled data, for your
  `setTasks`.
- **`editing` does not apply to calls from code.** `editing: false` turns off editing from the UI
  (drags, link drawing, the menu's remove action), so a read-only chart cannot be edited by its
  user; `updateTask`, `addLink` and `removeLink` still commit. A `locked` task is the one
  `updateTask` leaves alone.
- **`setTasks(tasks)` and `setLinks(links)` are not changes of the chart's.** They hand it new
  data, as if you had created it with them: diffed by id, with no before-hook, no `tasksChange`
  and no history entry. With uncontrolled data they clear the undo history (its entries describe
  data that is gone); with controlled data `setTasks` is your answer to a change, which ends its
  draft (see [`dataMode`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md#controlled-and-uncontrolled-data)).
  Like `updateTask`, they ignore `editing`.
- **`setOptions(patch)`** changes the chart without recreating it. A key left out keeps its value,
  one set to `undefined` goes back to its default, and each key is routed to what depends on it
  and nothing else: core options to the core (which recomputes only what they invalidate),
  `theme`, `strings`, `classNames`, `layout.height` and the display options to the renderer's own setters.
  Swapping an `on<Event>` handler is O(1) and redraws nothing. The groups the core and the
  renderer know (`calendar`, `dates`, `scheduling`, `hierarchy`, `layout`, `timeline`, `scroll`,
  `zoom`, `interaction`, `display`, `strings`, `classNames`) are merged **one level deep** with what was set before: a
  field of the group is replaced, and a field that is itself an object or a list
  (`scheduling.skipNonWorkingDays`, `scheduling.snap`, `timeline.range`, `timeline.infinite`,
  `scroll.autoScroll`, `interaction.handles`, `calendar.holidays`, …) is replaced **whole**, so the
  keys it leaves out are back at their defaults. The popover groups `tooltip`, `linkMenu`, `contextMenu` and
  `highlightTooltip`, `editing` and `history` as objects, `viewModes` and every list (`tasks`,
  `links`, `highlights`, …) are taken whole too: what they leave out is back to its default.
  `setOptions({ tasks: undefined })` is not a reset but an `invalid-option` issue, since `tasks`
  has no default (the chart then shows no tasks; pass `tasks: []` to empty it on purpose). It
  returns the issues of the options now in use.
- **`select(ids)`** selects tasks (ids that are not in the data are left out) and `selectLink(id)` an
  arrow; clicking an arrow selects it too. Clicking a bar emits `taskClick` and selects no task
  unless `selection.onClick` is on (with `selection.multiple`, Ctrl or Cmd adds the task or takes it
  out); like a click on an empty place of the chart, it **clears the selected link** (the selected
  tasks go too with `selection.onClick`, unless `selection.clearOnEmptyClick` is `false`).
- **Events** are the same whether you give an `on<Event>` option or call `gantt.on`: the payloads
  of [Events](#events), which the facade does not change.

## Issues

The core checks its options and its data; the renderer's options are checked the same way, and
their problems join the core's in one list. A value that cannot be used is an `invalid-option`
with the full path of the value (`tooltip.trigger`, `display.gridLines`, `layout.height`,
`highlights[1].dates`, `strings.removeLink`, `onIssues`, …), and the option's default is used.
`suggested` carries that default when it is a plain value (`'both'`, `150`, `'auto'`, `true`);
there is none for what has no default to name: functions (`tooltip.render`, `linkMenu.onRemove`,
`display.renderBarLabel`, `onIssues`), strings (`strings.*`), `layout.height` (the container's)
and the items of `highlights`. A highlight whose `id` is missing or repeats an earlier one is
left out (`highlights[2]`, `highlights[2].id`); a field of the wrong kind (`dates` that is no
array, a `range` without both ends, a `match` that is no function, a `label` that is neither a
string nor a function, a `className` or `color` that is no string) is dropped and the highlight
stays. `unsupported-option` is reserved for a value that is planned for a later release (none is, at the moment). All of it is
in `getIssues().options`, in what `setOptions` returns and in the `issues` event (`onIssues` or `gantt.on('issues', …)`,
`source: 'options'`), which fires when the list changes, also when the chart is created. A
listener that throws does not stop the others; its error goes to `onError` when the core's issues
changed, as for every event, and is rethrown by `setOptions` (or `createGantt`) when only the
renderer's changed. The messages of the renderer's own issues are always the short form
`'<path>: <code>'` (the renderer has no development build): read `path`, `value` and `suggested`.
The core's issues have full explanations under the `development` export condition, see
[`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md#development-and-production-builds).

## Tooltips, the link menu and day labels

Popovers are one `div.gantt__popover` at a time inside `div.gantt__layer`, a sibling of the
scroller, so they are never clipped by it or scrolled away. They are the `tooltip`, `linkMenu`,
`contextMenu` and `highlightTooltip` options (and `highlights`, whose labels they show), each taken whole by
`setOptions`:

```ts
import { createGantt } from '@ganttlane/dom';

// `container`, `tasks` and `links` as in the quick start.
const gantt = createGantt(container, {
  tasks,
  links,
  tooltip: {
    trigger: 'hover', // 'hover' (default) | 'click' | 'focus' | 'none'
    followCursor: false, // sit above the cursor and follow it, instead of on the bar
    showWhileDragging: true, // keep it during a drag, showing the previewed dates
    delay: 150, // ms before a hovered bar's tooltip opens
    placement: 'top', // 'top' (default) | 'bottom'; flips when there is no room
    render: (context) => ({ title: context.task.name, details: '…' }), // optional
  },
  // `onRemove` is the chart's own `removeLink` unless you give yours (to confirm, or to change
  // your own data in a controlled setup).
  linkMenu: {
    onRemove: (link) => {
      if (window.confirm('Remove this dependency?')) void gantt.removeLink(link.id);
    },
  },
  highlightTooltip: { followCursor: false },
  highlights: [{ id: 'launch', dates: ['2026-03-04'], label: 'Launch day' }],
});

gantt.hideTooltip(); // closes the popover that is open
```

The options of the three groups and their defaults (a field left out, or of the wrong kind, takes the
default, which an issue then suggests when it is a plain value):

| Option                          | Default                                                                                   | Meaning                                                                                                                       |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `tooltip.trigger`               | `'hover'`                                                                                 | What opens it: `'hover'` (with `keyboard.barFocus` the keyboard focus too), `'click'`, `'focus'` (the focus only) or `'none'` |
| `tooltip.followCursor`          | `false`                                                                                   | It sits above the cursor and follows it, instead of sitting on the bar                                                        |
| `tooltip.showWhileDragging`     | `true`                                                                                    | It stays during a drag and shows the previewed dates (`trigger: 'none'` shows none)                                           |
| `tooltip.render`                | the built-in content: name, dates, progress (and the expected one, when on), working days | The content (see below); `null` shows nothing                                                                                 |
| `tooltip.delay`                 | `150`                                                                                     | Milliseconds a hovered bar waits before its tooltip opens, `0` for none; a hovered highlighted day waits the same             |
| `tooltip.placement`             | `'top'`                                                                                   | The side of the bar (or the cursor) it prefers, `'top'` or `'bottom'`; it flips when there is no room                         |
| `linkMenu.render`               | a menu with one action, remove, when the link can be removed                              | The content of the menu a click on an arrow opens; `null` shows no menu                                                       |
| `linkMenu.onRemove`             | the chart's own `removeLink`                                                              | What the remove action calls, with the link's record                                                                          |
| `highlightTooltip.followCursor` | `false`                                                                                   | The label of a highlighted day or a holiday follows the cursor, instead of staying where it opened                            |

- **Content is safe by type.** `render` (and `linkMenu.render`) return a `string` (inserted as
  **text**, never parsed), a `Node` (appended as it is), `{ html }` (the one way to insert
  markup: parsed as it is, so sanitising it is your responsibility) or
  `{ title, subtitle, details, actions }` (text, plus buttons that call `onSelect(context)` and
  close the popover). `null`, `''`, whitespace, `{}`, a title of whitespace and markup that is
  only whitespace in elements (`{ html: '<div> </div>' }`) show nothing. Without `render`, a task
  tooltip shows the name, the dates in the chart's locale, the progress and the working days;
  during a drag it shows the previewed dates and working days.
- **Content that has a lifetime.** A `Node` that someone else keeps alive (a framework's portal
  host, a widget that has to be torn down) is returned as `{ node, dispose }`
  (`DisposableNode`): `node` is shown as any node is, and `dispose()` is called **once** when the
  renderer is done with it: the popover closes (a press outside, Escape, `api.hide()`, the hover
  leaving, `destroy`), is replaced by another task's, or is made again from new inputs. When the
  popover is made again the new content is asked for **before** the old is disposed, so the two
  may share a node (a framework can keep the node and its state, and count its uses); return a
  new `{ node, dispose }` from every call. A node that is already the only child of the popover
  **stays where it is** when the popover is made again: it is not taken out and put back, so the
  focus and the selection in it (an `<input>` the user is typing in) survive, and a popover that
  held the focus leaves it there as long as the new content still holds it (otherwise it goes to
  the first button, as before). Two more fields are optional and for popovers:
  - `attached()` is called once the popover is in the chart and **before it is measured**, each
    time the content is shown (opened or made again). Draw here what needs the document: a
    framework's synchronous render (`autoFocus`, layout effects that measure), a widget that reads
    its size. What the content draws or focuses here counts: the popover is judged empty after
    it, and a menu does not move the focus to its first button when the content has taken it.
  - `owns(target)` says whether a node belongs to the content though it is not inside `node`: what
    it renders elsewhere in the page (the portal of a select, a menu or a date picker). A press on
    it is **not a press outside** (which closes a popover that stays open) and a scroll of it
    does not close the popover. It is called with any node, must not read layout, and the one of
    the content shown now counts.

  Content that shows nothing opens no popover and is disposed at once: for a `DisposableNode` that
  is no text but whitespace _and no element that draws without text_ (`img`, `svg`, `canvas`,
  `video`, `iframe`, `hr`, `progress`, `meter` and the controls), the rule `{ html }` has;
  `showsNothing(element)` of `@ganttlane/dom/dom-utils` is that rule. A plain `Node` is shown as it
  is, however empty it looks. The node should have its content when it is returned, or draw it in
  `attached`; the popover measures it after. None of the functions may throw. It takes pointer
  events when the popover stays open (a link menu, a tooltip opened by `trigger: 'click'`), so that
  what is in it can be used. `display.renderBarLabel` takes the same form for a bar's label (not
  `attached` and `owns`): the node is disposed when the label is hidden (`barLabel: 'none'`), when
  its inputs change (the new label is made first, and a node it shares stays in the label), when the
  bar leaves the window and when the chart is destroyed, and is asked for again when the label comes
  back. A whole bar and a header cell take it too, see
  [Custom bars and header cells](#custom-bars-and-header-cells). `@ganttlane/react` is built on this: its `ReactNode` slots are portals into such nodes.

  **Where a custom label goes.** `'auto'` compares the width of the label with the bar's. A string
  is estimated from its characters. A node, plain or with a lifetime, is read from the document
  once it is drawn, so an avatar or an icon counts, and a framework that renders later is waited
  for; it is read again when what is in it changes size, never because the chart scrolls or zooms,
  and all labels that changed are read at once. Until the first read a plain node counts as its
  text and a node with a lifetime as nothing. `'inside'` reads nothing. A node that takes its
  width from the bar (`width: 100%` with nothing of its own) counts as its content, and is read
  again whenever the bar's width changes (a zoom, an edge drag). Bare text is read once for each
  new content.

- **`render` runs when its inputs change** (another task, a new record, new previewed values),
  not on every mouse move. The context carries the task's record, its predecessors and
  successors with their links (and lag), its parent, `isDragging`, the `preview` while dragging,
  [`expectedProgress`](#expected-progress) and `api` (`getTask`, `getLink`, `hide`). A `render` that throws closes the popover that was
  open and rethrows (from the frame, or from the timer of a delayed hover); it is not asked again
  for the same inputs.
- **The link menu** opens on a click on a link, near the click, with the remove action (the
  default content needs a link that can be removed, `editing.links` and an `onRemove`;
  `linkMenu.onRemove` defaults to `removeLink`). Escape, a press outside it or a scroll closes
  it; the focus goes to its first item (Tab moves between the items) and Escape gives the focus
  back. The context's `remove()` and `canRemove` ask again whenever they are used: the `onRemove`
  that is set now, `editing.links` and the link as they are now, so a context an application
  kept cannot remove what may no longer be removed.
- **Staying open.** A tooltip closes when the hover leaves its bar, except one with `actions` and
  one opened by `trigger: 'click'`: those stay until a press outside them or Escape, so that the
  buttons can be reached. Hovering another bar does not replace them, and a hover does not open a
  tooltip over a link menu (it would take the focus away); dragging a bar still shows its
  preview.
- **Staying current.** An open tooltip or menu is made again, in the same element, when its
  task's record, its parent or the links around it change, when the options that make it
  change, and when the locale or the strings do. It closes when its task or link is gone, when a
  click tooltip's trigger is no longer `click`, and when editing links is turned off under a link
  menu.
- **Day labels.** Hovering a highlighted day shows its `label`, and a holiday the name the work
  calendar gives it; both together are joined with a middle dot.
- **Position.** Above the anchor (the bar, or the cursor), flipped below when there is no room
  and shifted into the chart and the viewport (`placePopover` in `@ganttlane/dom/dom-utils`).
  Layout is read when a popover opens, never while scrolling, and a popover that is made again
  (a drag preview) reuses the boxes and measures only itself: a tooltip on a bar follows the bar
  from cached boxes and the scroll offsets. A scroll of the page or of anything but the chart
  closes the popover that is open (its boxes are stale), and a scroll of the chart (or of the
  pin that holds its header, with an automatic height) closes all but a task tooltip. A scroll
  never cancels a hover that is still waiting, and a drag preview that a scroll closed comes
  back with the next update. With `layout.height: 'auto'` the page scrolls the chart, so the
  bar's place on the screen takes no scroll offset of the chart's.
- **Accessibility.** A tooltip is `role="tooltip"` and the bar it describes gets
  `aria-describedby`, which follows the task when its bar leaves the window and comes back as a
  new node (or is removed when no bar shows it); a menu is `role="menu"` with `role="menuitem"` buttons. Escape
  dismisses any popover and gives the focus back to where it was before the popover opened (a
  menu always, another popover when it held the focus); so does choosing an action, before its
  `onSelect` runs.
- **Shadow DOM.** A chart in an open shadow root works: the press that decides whether a
  click is outside a popover is read from the event's composed path, the focus from the root
  the chart is in, and a scroll of the chart is heard on the chart itself (a scroll event does
  not leave a shadow root). The stylesheet has to be adopted into the root; a page's styles do
  not reach into it. A closed shadow root is not supported.

## Custom bars and header cells

`display.renderBar` draws whole bars and `display.renderHeaderCell` fills header cells. Both take what
the chart has, return a node (or a [`DisposableNode`](#tooltips-the-link-menu-and-day-labels), told
once when the chart is done with it), and leave the chart's own in place for `null` and `undefined`:

```ts
createGantt(container, {
  tasks,
  display: {
    renderBar: ({ task, name, progress }) => {
      if (task.type === 'milestone') return null; // the chart's own diamond
      const bar = document.createElement('div');
      bar.className = 'my-bar';
      bar.style.setProperty('--done', `${progress}%`);
      bar.textContent = name;
      return bar;
    },
    renderHeaderCell: ({ unit, label }) => (unit === 'month' ? label.toUpperCase() : null),
  },
});
```

**A bar.** The content fills the box of the bar, exactly its width by its height, in place of the
track, the progress and the expected progress, and is cut to the rounded shape of the bar. Return one
element: it is stretched to the box.

- **The chart keeps** the bar's group with its `data-*` attributes and its focus, the outline of a state
  (hovered, selected, invalid, in conflict), the handles, the chevron of a group, the links, the tooltip
  and every gesture. Style the states from the group: `.gantt__bar[data-hovered] .my-bar { … }`.
- **The pointer** goes through the content to the bar. A control in it (a `button`, a link, an `input`,
  … the list is in [Pointer input](#pointer-input)) keeps its own press.
- **The context** is `{ id, name, task, progress, width, height, selected, dragging }`. The function is
  asked again when the task, its progress, `selected` or `dragging` changes, and for every bar when it is
  another function. It is **not** asked for a new size: `width` and `height` are those of the moment it
  was asked, and a resize or a zoom only changes the box. Lay the content out in CSS (`width: 100%`, a
  grid, container queries). While an edge of a task with progress is dragged its progress changes with
  the duration, so it is asked once for every snapped step.
- **The label** that `barLabel` puts inside the bar gives way to the content; one it puts beside the bar
  is drawn. With `'auto'` a bar too narrow for its name therefore still has the name beside it; `'none'`
  draws none. `stickyBarLabels` holds labels, not your content.
- **Every kind of bar is asked for**: a group, a milestone (`task.type`, a square box with the outline of
  a box), a bar widened to be seen, an invalid task, one in conflict. The chevron of a group lies over
  the start of the content: leave it room with
  `.gantt__bar[data-group] .my-bar { padding-inline-start: 28px }`.
- **Right to left** the content is not mirrored: its box has `direction: rtl`.

**A header cell.** The context is `{ row, unit, start, end, label }`: the index of the header row and its
unit, the dates of the cell (the end is exclusive) and the chart's own text. A string is inserted as
text, never parsed; `''` leaves the cell empty. The function is asked when a cell is made and when its
unit, dates or label change, not while the chart scrolls over it. The content is in the label's element,
so it is held in view as the label of a long cell is (`data-sticky`), and the cell keeps `data-current`,
`data-major` and its size.

**Errors.** What either function throws is reported as an error of `renderBarLabel` is, the chart draws its
own bar or label in that place, and the function is asked again only when its inputs change.

**Cost.** One node is made for each bar or cell that enters the window, not for each task; a chart that
uses neither does no more work than before.

## Task list

`createTaskList(container, gantt, options)`, from the subpath `@ganttlane/dom/task-list`, draws the
list of tasks that a classic gantt tool has on its left: a row for every row of the chart at the
same height and place, indented by depth, with a toggle on the groups, the columns you choose and a
splitter on its end edge. It is a component beside the chart and uses only the chart's public API.
It adds nothing to an application that does not import it.

```ts
import '@ganttlane/dom/styles.css';
import { createGantt } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';

const gantt = createGantt(chart, { tasks, selection: { onClick: true }, layout: { height: 500 } });
const list = createTaskList(side, gantt, {
  columns: [
    { id: 'name', header: 'Task' },
    { id: 'done', header: '%', width: 48, align: 'end', value: (row) => `${row.record.progress}` },
  ],
});
```

```css
/* Side by side, tops aligned: the list has its own width, and the chart takes the rest. */
.plan {
  display: flex;
}
.plan > .chart {
  flex: 1 1 0;
  min-width: 0;
}
```

**What it keeps in sync with the chart:** what is expanded, what is selected, the row under the
pointer or with the keyboard focus, the vertical position, the theme, the row stripes and the sizes.
It draws the rows the chart draws, plus the one with the tab stop, so it stays fast with thousands
of tasks. A click on a row selects the task and scrolls to it, moving nothing that is already in
view; the toggle opens and shuts the group. Set `selection: { onClick: true }` on the chart for a
click on a bar to select its row, and `multiple: true` for Ctrl or Cmd + click to add to the selected
ones, on a bar and on a row.

**Scrolling.** How the two scroll depends on the chart's `layout.height`:

| `layout.height`    | What scrolls the rows                                                                | In sync                                                              |
| ------------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| `'auto'`           | One box around both (the nearest ancestor that scrolls, or the page), headers sticky | Always: they cannot differ                                           |
| A number, or fills | The chart's scroller and the list's body, which hides its scrollbar                  | Within a pixel at rest; **up to a frame behind during a fast fling** |

The trailing frame is the cost of two scrollers: a browser moves the one under the hand on another
thread and tells the page afterwards. Choose `'auto'` when even that matters to you.

**Options** (`list.setOptions(patch)` changes them later):

| Option                            | Type                              | Default             | What it does                                                                                                                                                             |
| --------------------------------- | --------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `columns`                         | `TaskListColumn[]`                | the task's name     | See below                                                                                                                                                                |
| `width`, `minWidth`, `maxWidth`   | `number` (px)                     | `280`, `120`, `640` | Its width and what the splitter may do                                                                                                                                   |
| `splitter`                        | `boolean`                         | `true`              | The splitter on its end edge                                                                                                                                             |
| `indent`                          | `number` (px)                     | `16`                | How far each level of the tree is indented                                                                                                                               |
| `cellNavigation`                  | `boolean`                         | `false`             | The keys walk the cells of a row (see below); each cell gets an `aria-colindex`                                                                                          |
| `theme`                           | `'auto'` \| `'light'` \| `'dark'` | the chart's         | Its `data-theme`; without one it follows the chart                                                                                                                       |
| `strings`                         | `{ label, name, resize }`         | English             | Its accessible name, the default header, the splitter's name                                                                                                             |
| `classNames`                      | `{ [part]: string }`              | none                | Classes of yours on its parts: `root`, `header`, `headerRow`, `headerCell`, `row`, `cell`, `toggle`, `text`, `splitter` (`TaskListPart`). A new map replaces the old one |
| `onRowClick(record, event)`       | function                          |                     | A click, Enter or Space; `event.preventDefault()` keeps the task from being selected and scrolled to                                                                     |
| `onRowDoubleClick(record, event)` | function                          |                     | A double click                                                                                                                                                           |
| `onWidthChange(width)`            | function                          |                     | The splitter moved, or `setWidth` was called                                                                                                                             |

A **column** is `{ id, header, width, align, className, tree, value, render }`: `width` is px or `'fill'`
(default `'fill'` for the tree column, `96` for the others), `className` is on its header cell and on
its cell in every row, `tree` marks the column with the indent
and the toggle (default the first), `value(row)` returns the text of a cell (default the name in
the tree column), and `render(row)` returns a node or text instead, or `null` to fall back to
`value`. Both are called again only when the row changes. What is drawn in a cell keeps its own
clicks and keys when it is a link or a form control.

**Methods:** `list.element`, `list.setOptions(patch)`, `list.getWidth()`, `list.setWidth(px)` and
`list.destroy()`, which leaves the chart as it found it. A chart that is destroyed first leaves a
list that can still be destroyed.

**The keyboard.** It is a `role="treegrid"` of `role="row"`s with one tab stop: Up, Down, Page Up,
Page Down, Home and End move; Right opens a group and then steps into it; Left shuts it and then
steps out to its parent; Enter and Space activate the row (with `selection.multiple`, Ctrl or Cmd
adds it or takes it out). The splitter is a `role="separator"`: Left, Right, Home and End move it.
With `cellNavigation` the focus can be in a cell too, as in the ARIA treegrid pattern: Right on a row
steps into its first cell (a shut group opens first), Left and Right then move along the row (in the
tree column they shut and open the group first, and Left from the first cell steps back to the row),
Up, Down, Page Up and Page Down keep the column, Home and End go to the first and last cell, with
Ctrl or Cmd to the first and last row of the column, and Enter and Space activate the row. The row
stays the one tab stop, and keys typed into something drawn in a cell stay its own. With
`keyboard.barFocus` the bars and the rows share one focused task, and the one that holds the
browser's focus keeps it.

**The row hover.** A chart on its own lights no row: `--gantt-row-hover-color` is `transparent`, so
an existing chart looks as it did. A task list turns on `display.rowHover` while it is attached,
which gives that token the theme's colour (`--gantt-row-highlight-color`). To have a row hover
without a list, set `display: { rowHover: true }`, or set the token yourself.

**Tokens beside the chart.** The list has the class `gantt-scope`, which declares the base
tokens and honours `data-theme`. A sibling cannot inherit them from `.gantt`, so put the class on
your own panels too, to use them there.

**Its markup** is part of the contract, the same in vanilla and React: `div.gantt-task-list` (with
`data-theme`, and `data-height="auto"`) holds `div.gantt-task-list__grid`, which holds
`div.gantt-task-list__header` (`div.gantt-task-list__header-row`, then the `columnheader` cells,
`div.gantt-task-list__cell.gantt-task-list__header-cell`) and
`div.gantt-task-list__body` (`div.gantt-task-list__rows`, then the rows), and
`div.gantt-task-list__splitter` (`data-resizing` while it is dragged). A
`div.gantt-task-list__row` has `data-row`, `data-task-id`, and when they apply `data-group`,
`data-stripe`, `data-hovered`, `data-placeholder` and `data-invalid`, with the task's `rowClassName`
in its class. A `div.gantt-task-list__cell` has `data-column` and `data-align`, and the one of the
tree column has `data-tree`, a `span.gantt-task-list__toggle` (`data-toggle`) and a
`span.gantt-task-list__text`. In the chart, `.gantt__row` gets `data-hovered` and `data-focused`,
`rect.gantt__row-hover` is the tint over that row, and `.gantt` gets `data-row-hover` for
`display.rowHover`.

The list writes these custom properties, which a replacement stylesheet has to size it from:

| Property                          | Where    | Meaning                                                      |
| --------------------------------- | -------- | ------------------------------------------------------------ |
| `--gantt-task-list-width`         | the root | Its width                                                    |
| `--gantt-task-list-columns`       | the root | The `grid-template-columns` of its rows                      |
| `--gantt-task-list-header-height` | the root | The height of the chart's header                             |
| `--gantt-task-list-row-height`    | the root | The height of a row                                          |
| `--gantt-task-list-rows-height`   | the root | The height of all the rows                                   |
| `--gantt-task-list-view-height`   | the root | The height of the chart's rows area; unset before it has one |
| `--gantt-task-list-indent`        | the root | The indent of a level                                        |
| `--gantt-task-list-y`             | a row    | Where the row lies                                           |
| `--gantt-task-list-depth`         | a row    | Its level in the tree                                        |

## Markers

The `markers` option draws a vertical line at a date, with a label at its top in the header: a
deadline, a release. A marker is for the eye only: it changes no date and no calendar.

```ts
createGantt(element, {
  tasks,
  markers: [
    { id: 'freeze', date: '2026-03-13', edge: 'end', label: 'Code freeze', color: '#7c3aed' },
    { id: 'launch', date: '2026-04-07', label: 'Launch' },
  ],
});
```

- `date` is a date, a date with a time, a `Date` or epoch ms. A date without a time is where that
  day begins; `edge: 'end'` puts the line where the day is over, as the bar of a task that ends
  that day does.
- `label` is inserted as text. Of two labels close together one goes up, and a label with no room
  left is cut off with an ellipsis. A header with a single row holds the labels inside it.
- A marker outside the timeline is not drawn; it does not widen the timeline.
- `setOptions({ markers })` replaces the list, and `undefined` or `[]` removes it.
- A marker without a string `id`, with an `id` an earlier one has, or without a readable `date` is
  dropped and reported as an `invalid-option` issue.

## Toolbar

`createToolbar`, a subpath of its own, draws a toolbar for a chart into an element of yours: a
button that scrolls to today, a switcher of the view mode, buttons that zoom out and in one step,
and one that fits every task.

```ts
import '@ganttlane/dom/styles.css';
import '@ganttlane/dom/toolbar.css'; // optional: the look of the toolbar
import { createToolbar } from '@ganttlane/dom/toolbar';

const toolbar = createToolbar(bar, gantt, { viewModes: ['day', 'week', 'month'] });
// toolbar.setOptions(patch), toolbar.destroy()
```

The options (`ToolbarOptions`):

| Option       | Default                                                   | Meaning                                                                                                            |
| ------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `items`      | `['today', 'viewMode', 'zoomOut', 'zoomIn', 'zoomToFit']` | The controls, in this order                                                                                        |
| `viewModes`  | all of the chart's                                        | The ids of the view modes the switcher offers                                                                      |
| `theme`      | the chart's                                               | `'light'`, `'dark'` or `'auto'`                                                                                    |
| `classNames` | none                                                      | Classes of yours on its parts: `root`, `group`, `button`, `select` (`ToolbarPart`). A new map replaces the old one |

- **Zoom steps** go to scales about 1.5 times apart, so that a step out and a step in come back to
  the same scale. The ends are `zoom.min` and `zoom.max`, else a tenth and ten times the view
  mode's scale; a button at an end is `aria-disabled` and keeps the focus. `gantt.zoomIn()`,
  `zoomOut()`, `canZoomIn` and `canZoomOut` give your own controls the same steps.
- **Text** comes from the chart's `strings`. A view mode of yours shows its `label`, else its id.
- **Looks** are optional. `toolbar.css` gives the controls the look of the chart, from its tokens, so it
  goes with `styles.css`. Leave it out when your application has buttons and selects of its own: the
  toolbar works the same, its controls are the browser's, and `classNames: { button: 'btn' }` or the
  classes of the [unstyled contract](#unstyled-contract) put your styles on them.
- **Keyboard:** the toolbar (`role="toolbar"`) is one tab stop; Left and Right move between the
  controls, Home and End go to the first and the last. The switcher keeps Up, Down, Home and End.

## Locale and strings

Two things make a chart speak your language, and they are separate on purpose.

**The locale** is the core's `locale` option, a BCP 47 tag (`'en'` when it is left out, so that a
server and a browser draw the same text). It decides how dates and numbers are written, with
`Intl`:

- the header labels (months, weekdays, hours: core formats them with the view mode's `format`);
- the dates and the numbers of the default task tooltip;
- `context.locale`, which `tooltip.render` and `linkMenu.render` receive, and the second argument
  of every function string below.

Change it at runtime with `gantt.setOptions({ locale })`: the header and an open tooltip or link
menu are redrawn in the next frame, without a remount. A locale that is not a valid tag is reported
as an option issue and the chart falls back to `'en'`. A tag that is well formed but that the
runtime does not have (`'xx'`) is not an error, and is drawn in English too, never in the
runtime's own language (the dates and numbers of the chart and of the default tooltip ask for the
tag and then for `'en'`); `context.locale` still names the tag you gave, so a function of yours
that formats with it should do the same (`toLocaleString([locale, 'en'])`). A locale with another calendar
(`'th-TH-u-ca-buddhist'`) writes its years; the cells themselves stay Gregorian. The first day of
the week and the weekend are the ones of the locale too (Sunday in `en`, with Saturday and Sunday
off): give `weekStartsOn` and `calendar: { weekends }` as numbers to keep them in every locale.

**The strings** are every piece of text the renderer writes on its own. They are English, and
the `strings` option overrides any of them; `gantt.setOptions({ strings })` changes them later
(merged key by key, `strings: undefined` puts English back), with the same redraw. The words and
the grammar are yours, the numbers and the dates stay the locale's:

```ts
import { createGantt, type GanttStringsInput } from '@ganttlane/dom';

const uk: GanttStringsInput = {
  chartLabel: 'Діаграма Ганта',
  progress: (percent, locale) => `${percent.toLocaleString(locale)}% виконано`,
  workingDays: (days, locale) => {
    // A plural is the string's job: other languages have more forms than "one" and "other".
    const word = {
      one: 'робочий день',
      few: 'робочі дні',
      many: 'робочих днів',
      other: 'робочого дня',
    }[new Intl.PluralRules(locale).select(days) as 'one' | 'few' | 'many' | 'other'];
    return `${days.toLocaleString(locale)} ${word}`;
  },
  dateRange: (from, to) => `${from} — ${to}`,
  removeLink: 'Видалити залежність',
  backToTasks: 'До задач',
};

createGantt(container, { tasks, locale: 'uk', strings: uk });
```

| Key                                                                        | Default                                         | Used for                                                               |
| -------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------- |
| `chartLabel`                                                               | `Gantt chart`                                   | The `aria-label` of the chart's focusable region                       |
| `progress(percent, locale)`                                                | `60% done`                                      | The progress line of the task tooltip (whole percent)                  |
| `expectedProgress(percent, locale)`                                        | `40% expected`                                  | After the progress, with `display.expectedProgress` (whole percent)    |
| `workingDays(days, locale)`                                                | `1 working day`, `2.5 working days`             | The length line of the task tooltip (days to one decimal)              |
| `dateRange(from, to, locale)`                                              | `Mar 2, 2026 – Mar 6, 2026`                     | The dates line of a task of more than one moment                       |
| `linkTitle(source, target, locale)`                                        | `Design → Build`                                | The title of the link menu                                             |
| `removeLink`                                                               | `Remove dependency`                             | The action of the link menu                                            |
| `backToTasks`                                                              | `Back to tasks`                                 | The button over a chart with no task in view                           |
| `taskChanged(summary, others, locale)`                                     | `Design, Mar 3, 2026 – …; 1 other task changed` | What is said after a keyboard change (`keyboard.edit`)                 |
| `notChanged(name, locale)`                                                 | `Design was not changed`                        | What is said when a keyboard change left the task as it was            |
| `selection(count, name, locale)`                                           | `Design selected`, `3 tasks selected`           | What is said when the selection changes (`keyboard.announce`)          |
| `undone(detail, locale)`, `redone(detail, locale)`                         | `Undone. Design, Mar 2, 2026 – …`, `Undone`     | What is said after an undo or redo from the keyboard (`keyboard.undo`) |
| `partsLabel(name, locale)`                                                 | `Design: handles and links`                     | The name of the parts of a bar (`F2`)                                  |
| `startHandle`, `endHandle`, `progressHandle`                               | `Start`, `End`, `Progress`                      | The names of the sliders in the parts                                  |
| `linkFromStart`, `linkFromEnd`                                             | `New link from the start`, `… from the finish`  | The new-link buttons                                                   |
| `linkName(source, target, type, locale)`                                   | `Finish to start link: Design → Build`          | The name of a link in the parts                                        |
| `linkStarted`, `linkCancelled`, `linkRemoved`                              | `Link cancelled`, `Dependency removed`, …       | Said as a new link starts or is given up, and when one is removed      |
| `linkTarget(target, type, locale)`                                         | `Build: finish to start`                        | Said of the target a new link points at                                |
| `linkRefused(target, reason, locale)`                                      | `Build: would create a cycle`                   | Said of a target that may not be linked                                |
| `linkCreated(source, target, type, locale)`, `linkFailed(target, locale)`  | `Linked: Design → Build, finish to start`, …    | Said after Enter on a target                                           |
| `today`, `zoomIn`, `zoomOut`, `viewMode`, `zoomToFit`, `toolbarLabel`      | `Today`, `Zoom in`, …, `Fit`, `Gantt toolbar`   | The [toolbar](#toolbar)                                                |
| `hour`, `quarterDay`, `halfDay`, `day`, `week`, `month`, `quarter`, `year` | `Hour`, `Quarter day`, … `Year`                 | The names in the toolbar's view mode switcher                          |

- A string that puts a number or a name into a sentence is a **function** of the value and the
  chart's locale; the others are plain strings. Strings are inserted as text, never as markup.
- Any subset works, and `setStrings` merges over what is set. A key that is not in the table is
  ignored, a value of the wrong kind (a function where a string goes, a number, an empty string)
  falls back to the default of its key, and `undefined` puts the default back.
- `DEFAULT_STRINGS` and `resolveStrings(patch, base?)` are exported for custom setups; a custom
  layer reads `context.strings`, which is a new object exactly when a string changed.
- What is not in `strings`: task names and highlight or holiday labels (yours), the output of
  `tooltip.render`, and core's issue messages (developer-facing, English).
- `strings.chartLabel` is the chart's name (the `aria-label` of its focusable region).

## Theme

The look of the chart is a stylesheet made of custom properties. Pick a theme, override tokens,
or skip the stylesheet and style the [unstyled contract](#unstyled-contract) yourself.

### Themes

The `theme` option sets `data-theme` on the root element `div.gantt`; anything but the three
values below is `'auto'`, and `gantt.setOptions({ theme })` changes it at any time, with no
redraw:

| Value   | Look                                                                     |
| ------- | ------------------------------------------------------------------------ |
| `light` | The light tokens (the default values of every token).                    |
| `dark`  | The dark tokens, always.                                                 |
| `auto`  | Light, and the dark tokens while `prefers-color-scheme: dark` is active. |

`auto` is the default. A theme is nothing but a set of token values, so the rules never change
between themes:

- the light values are declared on `.gantt` and apply to every theme;
- `dark` overrides the colour tokens under `.gantt[data-theme='dark']`;
- `auto` repeats those overrides under `@media (prefers-color-scheme: dark)`, on
  `.gantt[data-theme='auto']`.

Each theme also sets `color-scheme`, so the scrollbars follow it. The chart does not need to be
redrawn when the theme changes, so you can also set the attribute yourself
(`root.dataset.theme = 'dark'`).

### Re-theming

All of the library's CSS is in `@layer gantt`, and no selector is more specific than a class plus
`data-*` or a pseudo-class. Any style of your own that is not in a layer therefore wins without
`!important`:

```css
/* Every chart on the page */
.gantt {
  --gantt-font-family: 'Inter', sans-serif;
  --gantt-bar-color: #0f766e;
  --gantt-today-color: #b45309;
}

/* One chart (give its container a class and use the descendant) */
.roadmap .gantt {
  --gantt-link-width: 2px;
}

/* A theme-specific value: use the selectors of the theme, as the library does */
.gantt[data-theme='dark'] {
  --gantt-bar-color: #2dd4bf;
}
@media (prefers-color-scheme: dark) {
  .gantt[data-theme='auto'] {
    --gantt-bar-color: #2dd4bf;
  }
}

/* A single bar (`task.className` is added to its `g.gantt__bar`) */
.gantt__bar.is-milestone-review .gantt__bar-track {
  fill: tomato;
}
```

**Set a token on the `.gantt` element, not on its container.** The stylesheet declares every
`--gantt-*` property on `.gantt` itself, so a value set on the container, as in
`.roadmap { --gantt-bar-color: red }`, is never inherited by the chart: its own declaration is
closer and wins. Use `.gantt` (every chart) or a descendant selector such as `.roadmap .gantt` (one
chart, as above); a class you add to the container is the hook for that selector, not the place for
the tokens. This holds for the tokens the stylesheet declares; an [optional
token](#optional-tokens) is declared nowhere and can be set on any ancestor.

If your own styles live in cascade layers, declare the order once, `@layer gantt, app;`, so that
yours come later. With Tailwind it takes [one more layer](#tailwind-css).

The [theming example](https://github.com/ganttlane/ganttlane/tree/main/examples/theming) has three
themes to copy, made of tokens alone, each in light and dark: a dense working schedule, a desktop
application and a game's interface.

### Classes of your own

Every part of the chart takes classes of yours, one or several separated by spaces. They are added to
the library's own, which stay, so a part you leave out looks as the theme has it.

```ts
const gantt = createGantt(container, {
  tasks,
  links,
  classNames: {
    root: 'plan',
    header: 'plan-header',
    barTrack: 'plan-bar shadowed',
  },
});

gantt.setOptions({ classNames: { header: undefined } }); // this part only; the others stay
```

**The name of a part is the library's class without `gantt__`, in camelCase:** `gantt__bar-progress` is
`barProgress`. The [tree of the DOM](#unstyled-contract) shows where each one is.

| Where         | Parts                                                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The chart     | `root` (`div.gantt`), `scroller`                                                                                                                                                          |
| The header    | `header`, `headerRow`, `headerCell`, `headerLabel`, `headerRange`, `todayMarker`, `markerFlag`, `markerLabel`                                                                             |
| The grid      | `row`, `rowHover`, `nonworkingDay`, `stripesLine`, `highlight`, `gridline`, `marker`, `today`                                                                                             |
| Links         | `link` (the group of one), `linkPath`, `linkArrow`, `linkPreview`, `linkTarget`, `linkLabel`                                                                                              |
| Bars          | `bar` (the group of one), `barTrack`, `barExpected`, `barProgress`, `barBorder`, `barMilestone`, `barContent`, `barLabel`, `toggle`, `toggleIcon`, `handle`, `grip`, `linkHandle`, `part` |
| Popovers      | `popover`, `popoverTitle`, `popoverSubtitle`, `popoverDetails`, `popoverActions`, `popoverAction`, `popoverSeparator`                                                                     |
| Back to tasks | `back`, `backArrow`                                                                                                                                                                       |

What only holds others (`gantt__grid`, `gantt__bars`, …) and what only takes the pointer
(`gantt__link-hit`, `gantt__toggle-hit`, `gantt__bar-hit`) is no part. `setOptions` merges the map part by part, and
writes the new classes on the elements that are there: nothing is drawn again, and an open tooltip,
the scroll and the focus stay. A name that is no part is an `unknown-option` warning, in every build.
The types are `GanttClassNames` and `GanttPart`.

The [task list](#task-list) and the [toolbar](#toolbar) have a `classNames` of their own
(`TaskListClassNames`, `ToolbarClassNames`). For a list or a toolbar that you draw yourself,
`taskListClass(part, classNames, className)` and `toolbarClass(part, classNames)`, exported by the two
subpaths, give the `class` of a part as the library writes it.

One item takes a class through its data, after those of the part:

| Field                                  | On                                                                  |
| -------------------------------------- | ------------------------------------------------------------------- |
| `task.className`                       | The bar, `g.gantt__bar`                                             |
| `task.rowClassName`                    | The row of the task, in the chart and in the list                   |
| `link.className`                       | The link, `g.gantt__link`: its line and its arrow are inside        |
| `className` of a marker or a highlight | Its line and its label; its days                                    |
| `className` of a column                | Its header cell and its cell in every row of the [list](#task-list) |

With **CSS Modules** give the generated name: `classNames: { barTrack: styles.track }`.

#### Tailwind CSS

The library's stylesheet is in `@layer gantt`, so the order of the layers decides. It belongs between
the reset of Tailwind (`base`) and its `utilities`:

```css
/* The first lines of your stylesheet, before anything that names a layer. */
@layer theme, base, gantt, components, utilities;

@import 'tailwindcss';
@import '@ganttlane/dom/styles.css';
```

Now `classNames: { header: 'bg-white', barTrack: 'fill-teal-700' }` wins over the theme, and the reset
does not. With `gantt` before `base`, which is also what a stylesheet imported first gives, the reset
takes the borders and the padding off the library's buttons; with `gantt` last, the utilities lose.
Checked with Tailwind 4.3.

- **A bar, a row, a line of the grid and a link are SVG:** `fill-*` and `stroke-*`, not `bg-*` and
  `border-*`.
- **The radius of a bar and its colours are tokens.** `[--gantt-bar-radius:2px]` on `root`, and
  `[--gantt-bar-color:var(--color-teal-700)]` on a task: the done part is mixed from it, and the
  outlines of hover and selection stay the theme's. A plain utility is stronger than every rule of the
  theme for its property, the ones for the states too.
- **The sizes of rows and bars are options** (`layout.rowHeight`, `layout.barHeight`): the layout is
  computed from them. The size tokens of the [handles](#handles-and-the-group-toggle) count on `root`
  only.
- **A state is a `data-*` attribute** of the part (see [States](#states)), so `data-current:bg-stone-100`
  on `headerCell` works as it is. Inside a bar, name the group: `bar: 'group/bar'` and
  `barTrack: 'group-data-selected/bar:fill-teal-900'`.
- **The reset sets a `line-height` that the chart inherits,** so a tooltip is a few px taller than
  without Tailwind. `leading-[normal]` on `root` is the way back.

The [Tailwind example](https://github.com/ganttlane/ganttlane/tree/main/examples/tailwind) styles a
chart and its list with utilities only.

### Per-element colours

Some tokens are also written by the renderer on a single element, through the CSSOM (never as
`style` text, so a strict `style-src` CSP is fine). An element without its own value
inherits the one of the theme.

| Property                     | Set on                     | From                                                                                                                        |
| ---------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `--gantt-bar-color`          | `.gantt__bar`              | `task.color`. The progress colour is derived from it, see below.                                                            |
| `--gantt-bar-progress-color` | `.gantt__bar`              | `task.progressColor`: replaces the derived progress colour.                                                                 |
| `--gantt-bar-label-shift`    | `.gantt__bar-label`        | Px of the bar scrolled out, on a label that is [held at the edge](#sticky-bar-labels).                                      |
| `--gantt-bar-label-room`     | `.gantt__bar-label`        | Width of the bar between its two margins, set with the shift.                                                               |
| `--gantt-bar-label-clip`     | `.gantt__bar-label`        | Where a label that a [toggle held at the edge](#group-toggle) lies under is cut: x in px, in the drawing's own coordinates. |
| `--gantt-bar-label-x`        | `text.gantt__bar-label`    | The x of the anchor of a text that is cut so, in the same coordinates: a text is cut from its own box.                      |
| `--gantt-bar-layout-radius`  | the rects of a bar         | `layout.barRadius`, as clamped for the bar. Read by `--gantt-bar-radius`'s rule; not for setting.                           |
| `--gantt-bar-max-radius`     | the rects of a bar         | Half of the rect's height or width, the less: the largest radius it takes. Not for setting.                                 |
| `--gantt-bar-rest`           | the done and expected part | How much of the bar is past it: the sheet cuts the part to the shape of the bar with it. Not for setting.                   |
| `--gantt-highlight-color`    | highlight node             | The highlight's `color`.                                                                                                    |

The progress colour is `color-mix(in srgb, <bar colour>, <shade> <amount>)`, with the shade and
the amount taken from `--gantt-bar-progress-shade-color` and `--gantt-bar-progress-shade`. A
browser without `color-mix()` (none of the [supported ones](#browser-support)) draws the shade as a
translucent overlay of the same amount, which gives the same colour for the derived progress
colour. It does not for `task.progressColor`: the overlay keeps the opacity of the shade (the
`--gantt-bar-progress-shade` amount: 30% in the light theme, 35% in the dark one), so a colour you
set is drawn translucent over the bar instead of as given. The outline of a hovered bar is a
`color-mix()` too, and there it is not drawn.

The [expected part](#expected-progress) of a bar is the bar colour mixed 14% towards the same
shade, fainter than the done part. Set `--gantt-bar-expected-color` (on `.gantt` for every bar, or
on a task's `className`) to give it a colour of its own.

### Tokens

Every custom property below is declared on `.gantt`. A dash in the Dark column means the dark
theme keeps the light value (sizes and widths).

| Token                              | Light                                                      | Dark                      | Used for                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `--gantt-font-family`              | `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` | —                         | Every text of the chart, header and bar labels                                                               |
| `--gantt-font-size`                | `12px`                                                     | —                         | Every text of the chart                                                                                      |
| `--gantt-transition-duration`      | `120ms`                                                    | —                         | Fade of the handles (none under `prefers-reduced-motion`)                                                    |
| `--gantt-background-color`         | `#fff`                                                     | `#15171c`                 | The chart's background                                                                                       |
| `--gantt-foreground-color`         | `#1b2230`                                                  | `#e4e8ef`                 | Default text, the current header cell                                                                        |
| `--gantt-border-color`             | `#d3d9e1`                                                  | `#333a46`                 | Header borders and cell separators                                                                           |
| `--gantt-border-width`             | `1px`                                                      | —                         | Header borders, the outline of a hovered bar                                                                 |
| `--gantt-header-background-color`  | `#f5f6f8`                                                  | `#1c1f26`                 | The header                                                                                                   |
| `--gantt-header-text-color`        | `#465163`                                                  | `#a9b3c3`                 | Header labels                                                                                                |
| `--gantt-header-current-color`     | `rgb(229 72 77 / 10%)`                                     | `rgb(255 99 105 / 16%)`   | The header cell that contains today                                                                          |
| `--gantt-header-range-color`       | `rgb(37 99 235 / 14%)`                                     | `rgb(110 160 255 / 20%)`  | The hovered bar's range in the last header row                                                               |
| `--gantt-grid-line-color`          | `#e7eaef`                                                  | `#242932`                 | Grid lines                                                                                                   |
| `--gantt-grid-line-width`          | `1px`                                                      | —                         | Grid lines                                                                                                   |
| `--gantt-grid-major-line-color`    | `#c8cfd9`                                                  | `#3a4252`                 | Major grid lines (month, year boundaries)                                                                    |
| `--gantt-grid-major-line-width`    | `1px`                                                      | —                         | Major grid lines                                                                                             |
| `--gantt-grid-minor-line-color`    | `#eff1f4`                                                  | `#1e222a`                 | Minor grid lines (the snap steps inside a column, dotted)                                                    |
| `--gantt-row-stripe-color`         | `rgb(15 23 42 / 3.5%)`                                     | `rgb(255 255 255 / 3.5%)` | Striped rows (the `rowStripes` display option)                                                               |
| `--gantt-row-invalid-color`        | `rgb(229 72 77 / 8%)`                                      | `rgb(255 99 105 / 12%)`   | A row whose task is invalid                                                                                  |
| `--gantt-row-placeholder-color`    | `rgb(100 116 139 / 8%)`                                    | `rgb(148 163 184 / 8%)`   | A placeholder row (a task of type `placeholder`)                                                             |
| `--gantt-row-hover-color`          | `transparent`                                              | `transparent`             | The tint over the row that is lit or focused; on with `display.rowHover` and a task list, or set it yourself |
| `--gantt-row-highlight-color`      | `rgb(37 99 235 / 8%)`                                      | `rgb(110 160 255 / 12%)`  | The colour `--gantt-row-hover-color` takes when it is on                                                     |
| `--gantt-row-selected-color`       | `rgb(37 99 235 / 16%)`                                     | `rgb(110 160 255 / 24%)`  | A selected row of a task list                                                                                |
| `--gantt-nonworking-color`         | `rgb(100 116 139 / 10%)`                                   | `rgb(148 163 184 / 9%)`   | Non-working days, `fill` mode                                                                                |
| `--gantt-nonworking-stripe-color`  | `rgb(100 116 139 / 30%)`                                   | `rgb(148 163 184 / 26%)`  | Non-working days, `stripes` mode (the pattern's lines)                                                       |
| `--gantt-highlight-color`          | `#f5b301`                                                  | `#f5b301`                 | Highlighted days; a highlight's `color` overrides it                                                         |
| `--gantt-highlight-opacity`        | `0.2`                                                      | `0.16`                    | Opacity of highlights, so any colour stays readable                                                          |
| `--gantt-today-color`              | `#e5484d`                                                  | `#ff6369`                 | The today line and the marker in the header                                                                  |
| `--gantt-today-width`              | `1.5px`                                                    | —                         | The today line                                                                                               |
| `--gantt-popover-background-color` | `#fff`                                                     | `#222731`                 | Tooltips, the link menu and day labels: background                                                           |
| `--gantt-popover-foreground-color` | `#1b2230`                                                  | `#e4e8ef`                 | Popover text                                                                                                 |
| `--gantt-popover-border-color`     | `#d3d9e1`                                                  | `#3a4252`                 | Popover border, action button border                                                                         |
| `--gantt-popover-shadow-color`     | `rgb(15 23 42 / 18%)`                                      | `rgb(0 0 0 / 55%)`        | Popover shadow                                                                                               |
| `--gantt-popover-radius`           | `6px`                                                      | —                         | Popover corner radius                                                                                        |
| `--gantt-popover-max-width`        | `320px`                                                    | —                         | Widest a popover grows before its text wraps                                                                 |
| `--gantt-bar-color`                | `#3f6fd1`                                                  | `#4170d3`                 | Bars without their own colour                                                                                |
| `--gantt-bar-progress-shade-color` | `#000`                                                     | `#000`                    | What the progress colour is mixed towards                                                                    |
| `--gantt-bar-progress-shade`       | `30%`                                                      | `35%`                     | How much of the shade the progress colour has                                                                |
| `--gantt-bar-label-color`          | `#fff`                                                     | `#fff`                    | A bar's label inside the bar                                                                                 |
| `--gantt-bar-label-outside-color`  | `#1b2230`                                                  | `#e4e8ef`                 | A bar's label next to the bar                                                                                |
| `--gantt-bar-selected-color`       | `#111827`                                                  | `#f3f4f6`                 | The outline of a selected bar                                                                                |
| `--gantt-bar-selected-width`       | `2px`                                                      | —                         | Outline of a selected, conflicting or invalid bar                                                            |
| `--gantt-bar-conflict-color`       | `#e5484d`                                                  | `#ff6369`                 | The outline of a bar in conflict                                                                             |
| `--gantt-bar-invalid-color`        | `#d97706`                                                  | `#f0a43a`                 | The (dashed) outline of an invalid bar                                                                       |
| `--gantt-link-color`               | `#7a8699`                                                  | `#8794a8`                 | Link arrows                                                                                                  |
| `--gantt-link-width`               | `1.5px`                                                    | —                         | Link arrows                                                                                                  |
| `--gantt-link-selected-color`      | `#2563eb`                                                  | `#6ea0ff`                 | A selected or hovered link, a valid link preview                                                             |
| `--gantt-link-selected-width`      | `2.5px`                                                    | —                         | A selected link, the link preview                                                                            |
| `--gantt-link-conflict-color`      | `#e5484d`                                                  | `#ff6369`                 | A link in conflict or in a cycle, an invalid preview                                                         |
| `--gantt-link-hit-width`           | `12px`                                                     | —                         | Width of the invisible area that catches clicks on a link                                                    |
| `--gantt-focus-ring-color`         | `#2563eb`                                                  | `#7aa7ff`                 | Keyboard focus ring (`:focus-visible`)                                                                       |
| `--gantt-focus-ring-width`         | `2px`                                                      | —                         | Keyboard focus ring                                                                                          |

Sizes that the layout and the hit test depend on are not tokens: the row height, the bar height,
the header row heights and every coordinate come from the chart's options and are written by the
renderer (`layout.rowHeight`, `layout.barHeight`, …). CSS only decides how they look. The corners
of a bar are `layout.barRadius` until `--gantt-bar-radius` replaces them.

The handles are the exception: their whole look is tokens, sizes included, because a theme of
square or thin handles is a look. A handle's size is also where the pointer finds it, so the
renderer reads the size tokens (a length in px, or a number) from the chart's computed style when
the chart is mounted and on every `setOptions`, and hands them to the core as
`interaction.handles`, which the hit test and the drawing then share. A size you give in
`interaction.handles` wins over the token for that field. The tokens are not watched: after you
change a class or a variable by hand, call `gantt.setOptions({})` and the chart reads them again.
See [Handles and the group toggle](#handles-and-the-group-toggle).

### Optional tokens

These have no declared value: unset, each rule falls back to another token or to a literal, the
"Default" below, so a theme sets only what it changes, and a token that follows another stays in
step with it. Because nothing declares them on `.gantt`, they can be set on any ancestor of the
chart too, unlike the tokens above. "Inherited" means the property comes from the element around,
as it would without the token.

#### Type, scrollbar and focus

| Token                      | Default   | Used for                                                         |
| -------------------------- | --------- | ---------------------------------------------------------------- |
| `--gantt-font-weight`      | inherited | Weight of every text of the chart, the task list and the toolbar |
| `--gantt-letter-spacing`   | inherited | Letter spacing of the same                                       |
| `--gantt-scrollbar-color`  | inherited | The chart's scrollbars, as `scrollbar-color` (thumb, then track) |
| `--gantt-scrollbar-width`  | `auto`    | `auto`, `thin` or `none`                                         |
| `--gantt-focus-ring-style` | `solid`   | Line style of the focus ring                                     |

#### Header

| Token                                    | Default                                                       | Used for                                                 |
| ---------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| `--gantt-header-font-family`             | inherited                                                     | The header of the chart and of the task list             |
| `--gantt-header-font-size`               | inherited                                                     | The same                                                 |
| `--gantt-header-font-weight`             | inherited; `600` in a task list                               | The same; a task list is bold on its own                 |
| `--gantt-header-letter-spacing`          | inherited                                                     | The same                                                 |
| `--gantt-header-text-transform`          | inherited                                                     | The same, as `text-transform`                            |
| `--gantt-header-border-width`            | `var(--gantt-border-width)`                                   | Lower edge of the header and the line between its rows   |
| `--gantt-header-border-color`            | `var(--gantt-border-color)`                                   | The same                                                 |
| `--gantt-header-cell-border-width`       | `var(--gantt-header-border-width, var(--gantt-border-width))` | The lines between cells; `0` for none                    |
| `--gantt-header-cell-border-color`       | `var(--gantt-header-border-color, var(--gantt-border-color))` | The same                                                 |
| `--gantt-header-cell-major-border-color` | `var(--gantt-grid-major-line-color)`                          | The line before a month or a year                        |
| `--gantt-header-cell-padding`            | `6px`                                                         | Inline padding of a cell, and where a sticky label stops |
| `--gantt-header-cell-justify`            | `normal`                                                      | Where a label stands in its cell, as `justify-content`   |
| `--gantt-header-current-text-color`      | `var(--gantt-foreground-color)`                               | Text of the cell that contains today                     |
| `--gantt-header-current-font-weight`     | `600`                                                         | Its weight                                               |
| `--gantt-header-range-radius`            | `0`                                                           | Corners of the hovered bar's range                       |
| `--gantt-header-range-inset`             | `0`                                                           | Space between it and the edges of its row                |

#### Today

| Token                         | Default                    | Used for                                        |
| ----------------------------- | -------------------------- | ----------------------------------------------- |
| `--gantt-today-dash`          | `none`                     | Dashes of the today line, as `stroke-dasharray` |
| `--gantt-today-marker-width`  | `10px`                     | The marker on the header's lower edge           |
| `--gantt-today-marker-height` | `10px`                     | Its height                                      |
| `--gantt-today-marker-radius` | `50%`                      | Its corners; `0` for a square                   |
| `--gantt-today-marker-offset` | `2px`                      | Its distance from the lower edge                |
| `--gantt-today-marker-color`  | `var(--gantt-today-color)` | Its colour                                      |

#### Grid and days off

| Token                                | Default                             | Used for                                        |
| ------------------------------------ | ----------------------------------- | ----------------------------------------------- |
| `--gantt-grid-line-dash`             | `none`                              | Dashes of the grid lines, as `stroke-dasharray` |
| `--gantt-grid-vertical-line-color`   | `var(--gantt-grid-line-color)`      | Lines between columns; `transparent` for none   |
| `--gantt-grid-horizontal-line-color` | `var(--gantt-grid-line-color)`      | Lines between rows; `transparent` for none      |
| `--gantt-grid-major-line-dash`       | `var(--gantt-grid-line-dash, none)` | Dashes of the major lines                       |
| `--gantt-grid-minor-line-width`      | `var(--gantt-grid-line-width)`      | Width of the minor lines                        |
| `--gantt-grid-minor-line-dash`       | `2 3`                               | Their dashes                                    |
| `--gantt-nonworking-stripe-width`    | `1px`                               | The hatching of days off, `stripes` mode        |

#### Bars

| Token                              | Default                                                                                                                                             | Used for                                                                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--gantt-bar-radius`               | `var(--gantt-bar-layout-radius)`                                                                                                                    | Corners of a bar, a length; kept within half its height and width. Replaces `layout.barRadius`                                                                   |
| `--gantt-bar-progress-end-radius`  | `var(--gantt-bar-radius, var(--gantt-bar-layout-radius))`                                                                                           | Corners of the end of the done and of the expected part, a length: `0px` for a straight edge. Their start, and the end of a bar that is all done, follow the bar |
| `--gantt-bar-border-color`         | `none`                                                                                                                                              | A border on a bar and a milestone                                                                                                                                |
| `--gantt-bar-border-width`         | `1px`; `var(--gantt-border-width)` on hover                                                                                                         | Its width                                                                                                                                                        |
| `--gantt-bar-filter`               | `none`                                                                                                                                              | A CSS `filter` on the body of a bar, such as `drop-shadow(…)`                                                                                                    |
| `--gantt-bar-hover-color`          | `color-mix(in srgb, var(--gantt-bar-color), var(--gantt-bar-progress-shade-color) var(--gantt-bar-hover-shade, 45%))`                               | The outline of a hovered bar                                                                                                                                     |
| `--gantt-bar-hover-shade`          | `45%`                                                                                                                                               | How much of the progress shade that outline has, while the colour above is unset                                                                                 |
| `--gantt-bar-hover-width`          | `var(--gantt-bar-border-width, var(--gantt-border-width))`                                                                                          | Its width                                                                                                                                                        |
| `--gantt-bar-menu-color`           | `var(--gantt-bar-hover-color, color-mix(in srgb, var(--gantt-bar-color), var(--gantt-bar-progress-shade-color) var(--gantt-bar-hover-shade, 45%)))` | The outline of the bar whose context menu is open                                                                                                                |
| `--gantt-bar-menu-width`           | `var(--gantt-bar-selected-width)`                                                                                                                   | Its width                                                                                                                                                        |
| `--gantt-bar-conflict-width`       | `var(--gantt-bar-selected-width)`                                                                                                                   | Outline of a bar in conflict                                                                                                                                     |
| `--gantt-bar-invalid-width`        | `var(--gantt-bar-selected-width)`                                                                                                                   | Outline of an invalid bar                                                                                                                                        |
| `--gantt-bar-invalid-dash`         | `4 3`                                                                                                                                               | Its dashes, as `stroke-dasharray`                                                                                                                                |
| `--gantt-bar-invalid-opacity`      | `0.7`                                                                                                                                               | How faded an invalid bar is                                                                                                                                      |
| `--gantt-bar-dragging-opacity`     | `0.85`                                                                                                                                              | How faded a bar is while it is dragged or resized                                                                                                                |
| `--gantt-bar-expected-shade`       | `14%`                                                                                                                                               | How much of the shade the [expected part](#expected-progress) has                                                                                                |
| `--gantt-bar-label-font-family`    | inherited                                                                                                                                           | Labels of bars; see the note on label widths below                                                                                                               |
| `--gantt-bar-label-font-size`      | inherited                                                                                                                                           | The same                                                                                                                                                         |
| `--gantt-bar-label-font-weight`    | inherited                                                                                                                                           | The same                                                                                                                                                         |
| `--gantt-bar-label-letter-spacing` | inherited                                                                                                                                           | The same                                                                                                                                                         |
| `--gantt-bar-label-text-transform` | inherited                                                                                                                                           | The same                                                                                                                                                         |
| `--gantt-group-bar-color`          | `var(--gantt-bar-color)`                                                                                                                            | Bars of groups (tasks with children) without their own colour                                                                                                    |
| `--gantt-group-bar-label-color`    | `var(--gantt-bar-label-color)`                                                                                                                      | Labels inside them                                                                                                                                               |
| `--gantt-group-bar-radius`         | `var(--gantt-bar-radius)`                                                                                                                           | Their corners                                                                                                                                                    |
| `--gantt-milestone-color`          | `var(--gantt-bar-color)`                                                                                                                            | Milestones without their own colour                                                                                                                              |

#### Handles and the group toggle

| Token                                        | Default                                                                    | Used for                                                                                        |
| -------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `--gantt-handle-size`                        | `3px`                                                                      | Width of the resize and progress handles                                                        |
| `--gantt-handle-gap`                         | `3px`                                                                      | Space between the bar and its resize handle, from line to line                                  |
| `--gantt-resize-handle-height`               | `the bar's height`                                                         | Height of the resize handles, centred on the bar                                                |
| `--gantt-progress-handle-height`             | `14px`                                                                     | Height of the progress handle, centred on the bar's bottom edge; less where its row has no room |
| `--gantt-progress-handle-offset`             | `off the label`                                                            | How far it is moved down; unset, just far enough to clear the label                             |
| `--gantt-handle-radius`                      | `calc(var(--gantt-handle-size, 3px) / 2)`                                  | Corners of the resize and progress handles                                                      |
| `--gantt-handle-background-color`            | `var(--gantt-link-handle-background-color, var(--gantt-background-color))` | Their fill                                                                                      |
| `--gantt-handle-color`                       | `var(--gantt-link-handle-color, var(--gantt-link-color))`                  | Their line                                                                                      |
| `--gantt-handle-width`                       | `var(--gantt-link-handle-width, var(--gantt-bar-selected-width))`          | The width of that line                                                                          |
| `--gantt-handle-hover-background-color`      | `var(--gantt-foreground-color)`                                            | Fill of the one under the pointer, or being dragged                                             |
| `--gantt-handle-hover-color`                 | `var(--gantt-foreground-color)`                                            | Its line                                                                                        |
| `--gantt-link-handle-size`                   | `12px`                                                                     | Side of the link handles (their diameter, when round)                                           |
| `--gantt-link-handle-radius`                 | `calc(var(--gantt-link-handle-size, 12px) / 2)`                            | Their corners: a circle unset, `0` for squares                                                  |
| `--gantt-link-handle-gap`                    | `var(--gantt-handle-gap, 3px)`                                             | Space between the resize handle and the link handle                                             |
| `--gantt-link-handle-background-color`       | `var(--gantt-background-color)`                                            | Fill of the link handles                                                                        |
| `--gantt-link-handle-color`                  | `var(--gantt-link-color)`                                                  | Their line                                                                                      |
| `--gantt-link-handle-width`                  | `var(--gantt-bar-selected-width)`                                          | Its width                                                                                       |
| `--gantt-link-handle-hover-background-color` | `var(--gantt-foreground-color)`                                            | Fill of the link handle under the pointer, or a link is drawn from                              |
| `--gantt-link-handle-hover-color`            | `var(--gantt-foreground-color)`                                            | Its line                                                                                        |
| `--gantt-toggle-color`                       | `var(--gantt-bar-label-color)`, `var(--gantt-bar-label-outside-color)`     | The chevron of a group; unset, the colour of the label beside it                                |
| `--gantt-toggle-line-width`                  | `2`                                                                        | Its stroke                                                                                      |
| `--gantt-toggle-radius`                      | `auto`                                                                     | Corners of its hover area                                                                       |
| `--gantt-toggle-hover-opacity`               | `0.18`                                                                     | How strong that area is                                                                         |

#### Links

| Token                       | Default                            | Used for                                                                                                    |
| --------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `--gantt-link-hover-color`  | `var(--gantt-link-selected-color)` | A hovered link                                                                                              |
| `--gantt-link-dash`         | `none`                             | Dashes of a link, as `stroke-dasharray`                                                                     |
| `--gantt-link-cycle-dash`   | `5 4`                              | Of a link in a cycle                                                                                        |
| `--gantt-link-preview-dash` | `5 4`                              | Of the link being drawn                                                                                     |
| `--gantt-link-line-cap`     | `round`                            | Ends of the lines, as `stroke-linecap`                                                                      |
| `--gantt-link-line-join`    | `round`                            | Corners of the lines and arrows, as `stroke-linejoin`. The radius of the route is `display.linkCurveRadius` |

#### Tooltips and menus

| Token                                  | Default                                       | Used for                             |
| -------------------------------------- | --------------------------------------------- | ------------------------------------ |
| `--gantt-popover-padding`              | `6px 10px`                                    | Padding of a popover                 |
| `--gantt-popover-font-family`          | inherited                                     | Its type                             |
| `--gantt-popover-font-size`            | inherited                                     | Its type size                        |
| `--gantt-popover-border-width`         | `var(--gantt-border-width)`                   | Its border                           |
| `--gantt-popover-shadow`               | `0 2px 8px var(--gantt-popover-shadow-color)` | Its shadow, as `box-shadow`          |
| `--gantt-popover-title-font-size`      | inherited                                     | The title                            |
| `--gantt-popover-title-font-weight`    | `600`                                         | The title                            |
| `--gantt-popover-title-text-transform` | inherited                                     | The title                            |
| `--gantt-popover-secondary-text-color` | `var(--gantt-header-text-color)`              | Subtitle and details                 |
| `--gantt-popover-actions-gap`          | `6px`                                         | Space around and between the buttons |

#### Context menu tokens

The items also read `--gantt-control-*`, below, which comes before the value named here.

| Token                                      | Default                                                                                                                                            | Used for                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `--gantt-menu-item-padding`                | `var(--gantt-control-padding, 5px 10px)`                                                                                                           | Padding of a menu item                            |
| `--gantt-menu-item-radius`                 | `var(--gantt-control-radius, calc(var(--gantt-popover-radius) / 2))`                                                                               | Corner radius of an item                          |
| `--gantt-menu-item-hover-background-color` | `var(--gantt-control-hover-background-color, var(--gantt-header-background-color))`                                                                | Item under the pointer or with the keyboard focus |
| `--gantt-menu-separator-color`             | `var(--gantt-popover-border-color)`                                                                                                                | Lines between groups of items                     |
| `--gantt-menu-destructive-text-color`      | `var(--gantt-control-destructive-text-color, color-mix(in srgb, var(--gantt-bar-conflict-color) 78%, var(--gantt-popover-foreground-color)))`      | Text of a `destructive` action                    |
| `--gantt-menu-min-width`                   | `168px`                                                                                                                                            | Narrowest the menu is                             |
| `--gantt-menu-padding`                     | `4px`                                                                                                                                              | Space around the items                            |
| `--gantt-menu-item-background-color`       | `var(--gantt-control-background-color, transparent)`                                                                                               | Fill of an item                                   |
| `--gantt-menu-item-text-color`             | `var(--gantt-control-text-color, var(--gantt-popover-foreground-color))`                                                                           | Text of an item                                   |
| `--gantt-menu-item-hover-text-color`       | `var(--gantt-control-hover-text-color, var(--gantt-menu-item-text-color, var(--gantt-control-text-color, var(--gantt-popover-foreground-color))))` | Text of a hovered or focused item                 |

#### Back to tasks tokens

| Token                                  | Default                                                                        | Used for                               |
| -------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------- |
| `--gantt-back-button-background-color` | `var(--gantt-control-background-color, var(--gantt-popover-background-color))` | Button background                      |
| `--gantt-back-button-text-color`       | `var(--gantt-control-text-color, var(--gantt-popover-foreground-color))`       | Button text                            |
| `--gantt-back-button-border-color`     | `var(--gantt-control-border-color, var(--gantt-popover-border-color))`         | Button border                          |
| `--gantt-back-button-radius`           | `var(--gantt-control-radius, 999px)`                                           | Button corners                         |
| `--gantt-back-button-padding`          | `var(--gantt-control-padding, 5px 12px)`                                       | Button padding                         |
| `--gantt-back-button-shadow`           | `0 2px 8px var(--gantt-popover-shadow-color)`                                  | Button `box-shadow`                    |
| `--gantt-back-button-inset`            | `10px`                                                                         | Its distance from the edge of the view |

#### Buttons

| Token                                                | Default                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Used for                                                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `--gantt-control-text-color`                         | `var(--gantt-link-selected-color)`; in the toolbar `var(--gantt-toolbar-text-color, var(--gantt-foreground-color))`; in the context menu and on the back to tasks button `var(--gantt-popover-foreground-color)`                                                                                                                                                                                                                                                  | Text of a button                                                                                  |
| `--gantt-control-background-color`                   | `transparent`; in the toolbar `var(--gantt-background-color)`; on the back to tasks button `var(--gantt-popover-background-color)`; in the context menu `transparent`                                                                                                                                                                                                                                                                                             | Its fill                                                                                          |
| `--gantt-control-border-color`                       | `var(--gantt-popover-border-color)`; in the toolbar `var(--gantt-border-color)`                                                                                                                                                                                                                                                                                                                                                                                   | Its border                                                                                        |
| `--gantt-control-border-width`                       | `var(--gantt-border-width)`                                                                                                                                                                                                                                                                                                                                                                                                                                       | Its width                                                                                         |
| `--gantt-control-radius`                             | `calc(var(--gantt-popover-radius) / 2)`; in the toolbar `var(--gantt-popover-radius)`; the back to tasks button `999px`                                                                                                                                                                                                                                                                                                                                           | Its corners                                                                                       |
| `--gantt-control-padding`                            | `2px 8px`; in the toolbar `0 10px`; a menu item `5px 10px`; the back to tasks button `5px 12px`                                                                                                                                                                                                                                                                                                                                                                   | Its padding                                                                                       |
| `--gantt-control-font-weight`                        | inherited                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Its weight                                                                                        |
| `--gantt-control-hover-text-color`                   | `var(--gantt-control-text-color, var(--gantt-link-selected-color))`; in the toolbar `var(--gantt-control-text-color, var(--gantt-toolbar-text-color, var(--gantt-foreground-color)))`; in the context menu `var(--gantt-menu-item-text-color, var(--gantt-control-text-color, var(--gantt-popover-foreground-color)))`; on the back to tasks button `var(--gantt-back-button-text-color, var(--gantt-control-text-color, var(--gantt-popover-foreground-color)))` | Text of a hovered or focused button                                                               |
| `--gantt-control-hover-background-color`             | `var(--gantt-header-background-color)`                                                                                                                                                                                                                                                                                                                                                                                                                            | Its fill                                                                                          |
| `--gantt-control-destructive-text-color`             | `color-mix(in srgb, var(--gantt-bar-conflict-color) 78%, var(--gantt-popover-foreground-color))`                                                                                                                                                                                                                                                                                                                                                                  | Text of a `destructive` action of a popover or a menu; the link menu's "Remove dependency" is one |
| `--gantt-control-destructive-background-color`       | `var(--gantt-control-background-color, transparent)`                                                                                                                                                                                                                                                                                                                                                                                                              | Fill of such a button; a row of the context menu has that of the other rows                       |
| `--gantt-control-destructive-border-color`           | `var(--gantt-control-border-color, var(--gantt-popover-border-color))`                                                                                                                                                                                                                                                                                                                                                                                            | Its border                                                                                        |
| `--gantt-control-destructive-hover-text-color`       | `var(--gantt-control-destructive-text-color, color-mix(in srgb, var(--gantt-bar-conflict-color) 78%, var(--gantt-popover-foreground-color)))`                                                                                                                                                                                                                                                                                                                     | The same under the pointer                                                                        |
| `--gantt-control-destructive-hover-background-color` | `color-mix(in srgb, var(--gantt-bar-conflict-color) 10%, var(--gantt-popover-background-color))`                                                                                                                                                                                                                                                                                                                                                                  | Its fill under the pointer                                                                        |
| `--gantt-control-disabled-opacity`                   | `0.45`                                                                                                                                                                                                                                                                                                                                                                                                                                                            | How faded a `disabled` action of a popover or a menu is, and a zoom button at its end             |

#### Markers

| Token                                   | Default                                                                                                                                                                  | Used for                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `--gantt-marker-color`                  | `var(--gantt-link-selected-color)`                                                                                                                                       | Lines of markers and the frames of their labels, without their own `color` |
| `--gantt-marker-width`                  | `var(--gantt-today-width)`                                                                                                                                               | Width of the line                                                          |
| `--gantt-marker-dash`                   | `none`                                                                                                                                                                   | Its dashes in the body, as `stroke-dasharray`                              |
| `--gantt-marker-label-background-color` | `var(--gantt-background-color)`; with `color-mix()` `color-mix(in srgb, var(--gantt-marker-color, var(--gantt-link-selected-color)) 16%, var(--gantt-background-color))` | Fill of the label                                                          |
| `--gantt-marker-label-text-color`       | `var(--gantt-foreground-color)`                                                                                                                                          | Its text                                                                   |
| `--gantt-marker-label-font-size`        | `11px`                                                                                                                                                                   | Its type size                                                              |
| `--gantt-marker-label-font-weight`      | `600`                                                                                                                                                                    | Its weight                                                                 |
| `--gantt-marker-label-height`           | `15px`                                                                                                                                                                   | Its height                                                                 |
| `--gantt-marker-label-padding`          | `5px`                                                                                                                                                                    | Its inline padding                                                         |
| `--gantt-marker-label-radius`           | `3px`                                                                                                                                                                    | Its corners away from the line                                             |

#### Toolbar

| Token                        | Default                         | Used for               |
| ---------------------------- | ------------------------------- | ---------------------- |
| `--gantt-toolbar-text-color` | `var(--gantt-foreground-color)` | Text of the toolbar    |
| `--gantt-toolbar-height`     | `32px`                          | Height of its controls |
| `--gantt-toolbar-gap`        | `6px`                           | Space between them     |

These are read by `toolbar.css`, as are the `--gantt-control-*` tokens above for its buttons and its
select. A toolbar without that file follows no token.

#### Task list

| Token                                  | Default                                | Used for                                                              |
| -------------------------------------- | -------------------------------------- | --------------------------------------------------------------------- |
| `--gantt-task-list-background-color`   | `var(--gantt-background-color)`        | The list                                                              |
| `--gantt-task-list-text-color`         | `var(--gantt-foreground-color)`        | Its text                                                              |
| `--gantt-task-list-font-family`        | `var(--gantt-font-family)`             | Its type                                                              |
| `--gantt-task-list-font-size`          | `var(--gantt-font-size)`               | Its type size                                                         |
| `--gantt-task-list-line-height`        | `1.2`                                  | Its line height                                                       |
| `--gantt-task-list-border-color`       | `var(--gantt-border-color)`            | The line between the list and the chart                               |
| `--gantt-task-list-border-width`       | `var(--gantt-border-width)`            | Its width                                                             |
| `--gantt-task-list-header-font-weight` | `var(--gantt-header-font-weight, 600)` | The header of the list only                                           |
| `--gantt-task-list-row-border-width`   | `0`                                    | A line under each row; `1px` to match the chart's grid                |
| `--gantt-task-list-row-border-color`   | `var(--gantt-grid-line-color)`         | Its colour                                                            |
| `--gantt-task-list-group-font-weight`  | `600`                                  | The rows of groups                                                    |
| `--gantt-task-list-cell-padding`       | `8px`                                  | Inline padding of a cell                                              |
| `--gantt-task-list-tree-padding`       | `4px`                                  | Start of the tree column; the indent per level is the `indent` option |
| `--gantt-task-list-tree-gap`           | `4px`                                  | Space between the toggle and the name                                 |
| `--gantt-task-list-toggle-size`        | `14px`                                 | Box of the chevron                                                    |
| `--gantt-task-list-toggle-color`       | `currentcolor`                         | The chevron                                                           |
| `--gantt-task-list-toggle-line-width`  | `2px`                                  | Its stroke                                                            |
| `--gantt-task-list-toggle-opacity`     | `0.7`                                  | Its opacity                                                           |
| `--gantt-task-list-splitter-width`     | `6px`                                  | The area that resizes the list                                        |
| `--gantt-task-list-splitter-color`     | `var(--gantt-focus-ring-color)`        | Its colour while it is hovered, focused or dragged                    |

The `--gantt-control-*` tokens are shared by every button of the chart and its shell.

Label widths are estimated for 12px Arial-like text (measuring would force a layout on every
frame). With a much larger or wider label face, `display.barLabel: 'auto'` can put a label inside
a bar where it does not fit: choose `'inside'` or `'outside'` then.

### CSS support

The sheet uses cascade layers, `:is()`, `overflow: clip` and `color-mix()`. The newest of them is
`color-mix()` (Chrome and Edge 111, Firefox 113, Safari and iOS Safari 16.2), which is why the
progress colour has the fallback above. Every browser under [Browser support](#browser-support) has
all four.

## Unstyled contract

You can skip `styles.css` and style the chart yourself, or use it and add to it; the same goes for
`toolbar.css` and the toolbar. The
DOM structure, the class names and the `data-*` attributes below are part of the public API: they
change only in a major version. Everything else (the order of siblings inside a group, SVG
geometry attributes such as `x`, `width` or `d`, ids) is an implementation detail.

```
div.gantt[data-theme][data-height]
  div.gantt__pin                                  (only with height 'auto': the header sits here)
  div.gantt__scroller
    div.gantt__header                             (inside the scroller unless height is 'auto')
      div.gantt__header-row[data-unit][data-row]
        div.gantt__header-cell[data-unit][data-current][data-major]
          span.gantt__header-label[data-sticky]
      div.gantt__header-range
      div.gantt__today-marker
      div.gantt__marker-flags                     (with labelled markers)
        div.gantt__marker-flag[data-marker][data-lane][data-side][data-clipped]
          span.gantt__marker-label
    svg.gantt__body
      g.gantt__grid
        g.gantt__rows
          rect.gantt__row[data-row][data-task-id][data-stripe][data-invalid][data-placeholder]
        g.gantt__nonworking[data-mode]
          rect.gantt__nonworking-day[data-day][data-reason]
          defs > pattern.gantt__stripes > line.gantt__stripes-line        (stripes mode only)
        g.gantt__highlights
          rect.gantt__highlight[data-highlight][data-day]
        g.gantt__gridlines
          line.gantt__gridline[data-orientation][data-major][data-minor]
        g.gantt__markers
          line.gantt__marker[data-marker]
        line.gantt__today
      g.gantt__links
        g.gantt__link[data-link-id][data-type][data-selected][data-conflict][data-cycle]
          path.gantt__link-path[fill=none]
          path.gantt__link-arrow
          path.gantt__link-hit[data-link-id][fill=none]
      g.gantt__bars
        g.gantt__bar[data-task-id][data-type][data-selected][data-hovered][data-dragging]
                    [data-resizing][data-locked][data-readonly][data-movable][data-invalid]
                    [data-conflict][data-widened][data-group][data-parts]
                    [data-menu-open]
          rect.gantt__bar-track
          rect.gantt__bar-expected                    (with display.expectedProgress)
          rect.gantt__bar-progress
          rect.gantt__bar-border                      (the border and the outlines of its states)
          polygon.gantt__bar-milestone                (a milestone instead of the rects)
          rect.gantt__bar-hit                         (with display.renderBar, instead of the track, the progress and the milestone: takes the pointer)
          foreignObject.gantt__bar-content            (with display.renderBar, under the border)
            div.gantt__bar-box                        (holds your node)
          text.gantt__bar-label[data-placement][data-stuck][data-clipped]
          foreignObject.gantt__bar-label[data-placement][data-stuck][data-clipped]    (custom label: instead of the text)
            div.gantt__bar-label-content
          g.gantt__toggle[data-open][data-placement][aria-hidden]    (a group's bar, with display.groupToggle)
            foreignObject › div › svg                 (what holds it at the edge of the view: no classes, nothing to style)
              rect.gantt__toggle-hit
              path.gantt__toggle-icon
          rect.gantt__handle[data-handle]             (the zone the pointer finds: transparent, wider than its mark)
          rect.gantt__grip[data-grip][data-active]    (its mark: narrow, takes no pointer)
          rect.gantt__link-handle[data-side][data-active]
      g.gantt__parts[role=group][data-task-id]        (only after F2, with keyboard.barFocus)
        rect|path.gantt__part[data-part][data-key][role=slider|button]
      g.gantt__overlay
        path.gantt__link-preview[data-valid]
        rect.gantt__link-target[data-refused]         (a new link made from the keyboard)
  div.gantt__live[role=status]                    (only with keyboard.announce or keyboard.edit)
  div.gantt__layer
    div.gantt__popover[data-kind][data-placement][data-interactive][role=tooltip|menu]
      div.gantt__popover-title
      div.gantt__popover-subtitle
      div.gantt__popover-details
      div.gantt__popover-actions
        button.gantt__popover-action[data-action][role=menuitem][data-destructive][aria-disabled]
        div.gantt__popover-separator[role=separator]    (a menu, between two groups)
    div.gantt__popover.gantt__link-label          (the words of a new link made from the keyboard)
  button.gantt__back[data-side]                   (only with display.backToTasks)
    span.gantt__back-arrow[aria-hidden]

div.gantt-toolbar.gantt-scope[data-theme][role=toolbar]    (createToolbar, a subpath of its own)
  button.gantt-toolbar__button[data-item=today|zoomToFit]
  select.gantt-toolbar__select[data-item=viewMode]
  div.gantt-toolbar__group                                  (the zoom buttons, side by side)
    button.gantt-toolbar__button[data-item=zoomOut|zoomIn]
```

Classes of your own go on these elements through [`classNames`](#classes-of-your-own), after the ones
above.

The tokens of the markers and the toolbar are in [Optional tokens](#optional-tokens). The renderer
writes `--gantt-marker-color` per element for a marker's `color`, and `--gantt-marker-base` and
`--gantt-marker-room` on the flags.

Attributes marked optional appear only while they are true (`data-selected`, `data-current`, …).
`data-theme` is `light`, `dark` or `auto`; `data-height` is `auto` while the chart's height follows its rows (the header is then in `div.gantt__pin`, in front of the scroller, instead of in the scroller) and absent otherwise; `data-unit` is a time scale unit (`day`, `week`, …);
`data-handle` and `data-grip` are `resize-start`, `resize-end` or `progress`; `data-side` is `start` or `end`; `data-active` marks the handle under the pointer, or the one being dragged;
`data-orientation` is `vertical` or `horizontal`; `data-mode` is `fill` or `stripes`;
`data-placement` is `inside` or `outside`; `data-type` is the task type on a bar and the link type
(`FS`, `SS`, `FF`, `SF`) on a link; `data-day` is a day key (days since 1970-01-01, an integer) and
`data-reason` the calendar's reason a day does not work (`weekend`, `holiday`, `custom` or
`exception`); `data-link-id` is the link's id, on the group and on its hit path, so that a pointer target finds it with
`closest`; `data-task-id` is the task id on a bar and on the row of its task.
On a popover, `data-kind` is what it is about (`task`, `link`, `day` or `context`), `data-placement` the side of
its anchor it sits on (`top` or `bottom`, after a flip), `data-interactive` marks a
popover with action buttons (the only one that takes pointer events) and `data-action` is the index
of an action in the content it was rendered from. `data-destructive` marks a destructive action,
`data-context-menu` on the root says that a context menu is configured, and `data-side` of
`button.gantt__back` is the side the tasks are on (`start` or `end`). On a part of a bar
(`.gantt__part`), `data-part` is `start`, `end`, `progress`, `new` or `link` and `data-key` tells
it from the others; `data-parts` marks the bar whose parts are open, and `data-refused` the target
a new link may not be made to.

### States

| Attribute                        | On                | Meaning                                                                                                               |
| -------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `data-selected`                  | bar, link         | Selected                                                                                                              |
| `data-hovered`                   | bar               | The pointer is over it (the sheet also uses `:hover`)                                                                 |
| `data-menu-open`                 | bar               | Its context menu is open                                                                                              |
| `data-dragging`, `data-resizing` | bar               | A drag or a resize of it is in progress                                                                               |
| `data-locked`                    | bar               | The task is locked                                                                                                    |
| `data-readonly`                  | bar               | The task cannot be edited                                                                                             |
| `data-movable`                   | bar               | The task may be moved: its body can be dragged                                                                        |
| `data-widened`                   | bar               | Wider than its time (`zoom.minBarWidth`): no resizing                                                                 |
| `data-group`                     | bar               | The task has children: its bar is a group's                                                                           |
| `data-pinch`                     | scroller          | A pinch zooms the chart (`zoom.pinch`)                                                                                |
| `data-invalid`                   | bar, row          | The task is invalid                                                                                                   |
| `data-conflict`                  | bar, link         | The schedule violates a link                                                                                          |
| `data-cycle`                     | link              | The link closes a cycle (drawn dashed)                                                                                |
| `data-stripe`                    | row               | Gets the stripe colour                                                                                                |
| `data-placeholder`               | row               | The row of a placeholder task                                                                                         |
| `data-current`                   | header cell       | The cell contains today                                                                                               |
| `data-major`                     | header cell, line | A major boundary                                                                                                      |
| `data-minor`                     | line              | A minor line (the snap steps; the sheet draws it dotted)                                                              |
| `data-sticky`                    | header label      | The label stays in view while its cell scrolls out                                                                    |
| `data-stuck`                     | bar label         | `stickyBarLabels`: the label is inside a bar whose start is scrolled out of view, and the sheet holds it at the edge  |
| `data-clipped`                   | bar label         | The label is cut where the toggle held at the edge of the view ends (`--gantt-bar-label-clip`, `--gantt-bar-label-x`) |
| `data-open`                      | group toggle      | The group is open; absent while it is shut                                                                            |
| `data-measure`                   | label content     | On `.gantt__bar-label-content` for the moment its width is read; never on screen                                      |
| `data-valid`                     | link preview      | The link being created is allowed                                                                                     |
| `data-cursor`                    | root (`.gantt`)   | The cursor of the gesture in progress; absent otherwise                                                               |
| `data-interactive`               | popover           | Has actions: takes pointer events (the rest do not)                                                                   |

`data-movable` is the `move` permission of the task (`resolvePermissions` over the chart's
`editing` option and the task's `editable`, `locked`, …) and nothing else: a bar that may only be
resized, progressed or linked does not have it, and neither does a bar that is `data-readonly`
or `data-locked`. `data-readonly` is the opposite of "any of move, resize and progress": a bar
can lack `data-movable` and still not be read-only. The renderer's touch handling relies on it
(a movable bar takes the whole touch for itself, the others stay scrollable), and so can a
stylesheet: `.gantt__bar[data-movable] > :not(.gantt__bar-label, .gantt__toggle) { touch-action: none }`
(not the label, nor the toggle of a group: a touch on one beside its bar scrolls, and a tap on the
toggle opens or shuts the group).

When states combine on a bar, the sheet resolves the stroke like this (the keyboard focus ring of
`keyboard.barFocus` is an `outline`, drawn beside all of them): the outline of a selected bar beats the invalid and conflict outlines (an
invalid bar that is selected keeps its dashes and its fade, a bar in conflict that is selected
shows the selection only: its links still show the conflict), and those two beat the hover
outline. Replacement sheets keep selection visible in the same way.

### What a replacement stylesheet must honour

The renderer writes these custom properties on `.gantt` (CSSOM), and a stylesheet that does not
use ours has to size the structure from them:

| Property                | Meaning                                                                   |
| ----------------------- | ------------------------------------------------------------------------- |
| `--gantt-content-width` | Width of the scrolled content: both the header and the body are this wide |
| `--gantt-header-height` | Height of the sticky header                                               |
| `--gantt-body-height`   | Height of the rows: the body is this tall                                 |
| `--gantt-height`        | Height of the chart when `layout.height` is a number (else not set)       |

On top of that:

- `.gantt` fills its container (or is `--gantt-height` tall) and is the positioning context of
  `.gantt__layer`. With `data-height="auto"` it is as tall as its content.
- `.gantt__scroller` is the one scroll container, on both axes (`overflow: auto`). The renderer
  owns its scroll position: keep `overflow-anchor: none` (the infinite timeline compensates
  `scrollLeft` itself, which the browser's scroll anchoring would fight) and
  `scroll-behavior: auto` (those writes must be instant; programmatic scrolls pass their own
  `behavior`). It is a keyboard-focusable named region (`tabindex="0"`, `role="region"`,
  `aria-label`, see the `chartLabel` string), so the arrow keys scroll it in every browser.
- With `data-height="auto"` the scroller has `height: auto`, `overflow-y: hidden`, a
  `padding-block-start` of `--gantt-header-height` (the header's room) and a negative
  `margin-block-start` of the same, and `.gantt__pin` is the header's container:
  `position: sticky; top: 0`, `--gantt-header-height` tall, `overflow: hidden` (the renderer
  scrolls it sideways with the scroller), above the scroller and below `.gantt__layer`.
- `.gantt__header` is `position: sticky; top: 0`, `--gantt-content-width` wide and
  `--gantt-header-height` tall. Its rows stack vertically; the renderer places each cell, the
  range and the today marker inside by `left` / `width` (or `transform`), so those need
  `position: absolute`.
- **Header descendants clip with `overflow: clip`, never `hidden`** (nor `auto` or `scroll`). A
  header label with `data-sticky` sticks to the edge of the viewport its cell goes past, which only works while
  no element between it and the scroller is a scroll container, and `overflow: hidden` makes its
  element one (even though nothing scrolls it). That goes for the header, its rows and its cells,
  and for any wrapper you add around a label. `clip` cuts the same pixels without the side
  effect. The label itself may use `overflow: hidden; text-overflow: ellipsis`, as it is the
  sticky element, not a container of one.
- **Right to left.** The renderer writes `dir="rtl"` on `.gantt`, `.gantt__scroller` and `.gantt__pin`
  when the chart runs that way (and nothing when it runs left to right). `.gantt__body` is then turned
  over as a whole (`transform: scaleX(-1)` with `direction: ltr`), the text of a bar label and
  `.gantt__bar-label-content` are turned back (`scaleX(-1)` on their own box, with the
  `--_gantt-label-*` custom properties the renderer writes on a label: private, not for you to
  set), and the header cells and markers are placed by `right`.
- `.gantt__body` is `display: block`, `--gantt-content-width` wide and `--gantt-body-height` tall.
  Positions and sizes inside it are SVG attributes; do not override them with CSS.
- `.gantt__link-hit` needs `fill: none`, a transparent stroke, a wide `stroke-width` and
  `pointer-events: stroke`; the other link paths should not take pointer events.
- `.gantt__layer` (tooltips and popovers) covers the chart, above the scroller, and does not take
  pointer events itself.
- The button of `display.backToTasks` (`button.gantt__back`) is placed the same way, with
  `--gantt-back-button-x` (the edge of the view on the side of the tasks) and
  `--gantt-back-button-y` (the middle of the rows in view), px from the root's top left.
- A `.gantt__popover` is `position: absolute` at the top left of the layer, and the renderer
  places it with `--gantt-popover-x` and `--gantt-popover-y` (px, from the layer's top left): a
  stylesheet that replaces ours moves it with
  `transform: translate(var(--gantt-popover-x, 0), var(--gantt-popover-y, 0))`, sizes it to its
  content and gives `[data-interactive]` popovers `pointer-events: auto`.
- A `.gantt__bar-label` is SVG text or HTML in a `foreignObject`: set both `fill` and `color`.
  A label inside a bar takes no pointer events (they reach the bar under it); one beside its bar
  takes them (`pointer-events: auto; cursor: pointer` in our sheet), see
  [Pointer input](#pointer-input).
  The HTML node a `renderBarLabel` returns lives in `.gantt__bar-label-content` inside it: its box
  is the bar's (inside) or as wide as the node (outside). To learn that width the renderer puts
  `data-measure` on the wrapper, in a box of 1 px, for the moment it reads it, so a sheet that
  replaces ours needs `.gantt__bar-label-content[data-measure] { width: max-content }`. Without
  the rule nothing is read, and custom labels are placed by an estimate.
  For `stickyBarLabels` the renderer only marks the label with `data-stuck` and writes
  `--gantt-bar-label-shift` and `--gantt-bar-label-room` on it; the rules of our sheet that name
  `data-stuck` move it. A sheet that replaces ours copies them, or labels scroll with their bars.
- The content of a whole bar (`display.renderBar`) lives in `.gantt__bar-box`, in a
  `foreignObject.gantt__bar-content` with the geometry of the bar, over `.gantt__bar-hit`, which takes the
  pointer and the focus ring. A sheet that replaces ours makes the box fill it
  (`width: 100%; height: 100%; overflow: hidden`, and a grid of one cell to stretch the node), gives
  `.gantt__bar-content` `pointer-events: none` and its controls `pointer-events: auto`, and right to left
  turns the box back as it does `.gantt__bar-label-content`.
- The toggle of a group (`g.gantt__toggle`, see [Group toggle](#group-toggle)) is drawn by the
  renderer, geometry and all, with fallbacks written as attributes (`stroke="none"` on the toggle,
  so that it takes no outline from a selected, invalid or conflicting bar, `fill="transparent"` on
  `.gantt__toggle-hit`, which takes the pointer, and `fill="none"`, `stroke="currentColor"`,
  `stroke-width="2"`, `stroke-dasharray="none"` and round caps and joins on `.gantt__toggle-icon`),
  which a rule of a sheet outranks. A sheet that replaces ours sets `color` on `.gantt__toggle` (ours: the label colour,
  inside a bar, or the outside label colour, for `[data-placement='outside']`) and
  `cursor: pointer`, and may tint the hit area on `:hover` (ours is `fill: currentcolor` at zero
  opacity, 18% on `:hover`, with `pointer-events: all`). While a toggle is held at the edge of the view the renderer marks the label it
  lies over with `data-clipped` and `--gantt-bar-label-clip` (and a text with
  `--gantt-bar-label-x`); a sheet that replaces ours copies
  `.gantt__bar-label[data-clipped] { clip-path: inset(0 0 0 var(--gantt-bar-label-clip, 0px)) view-box }`,
  or the label shows through the chevron. A sheet that also holds labels at the edge
  (`data-stuck`) copies the rule `text.gantt__bar-label[data-clipped]` as well: a clip moves with
  the `translate` of the text it cuts, so that rule measures it from the box of the text.
- Presentation attributes the renderer writes on the nodes, which a stylesheet should leave alone:
  `fill="none"` on `.gantt__link-path`, `.gantt__link-hit` and `.gantt__row-hover` (so they are not
  filled black without a sheet), `fill="url(#<prefix>-stripes)"` on `.gantt__nonworking-day` in `stripes` mode,
  `text-anchor` and `dy` on SVG label text, `overflow="visible"` on an outside `foreignObject`
  label, and the geometry (`x`, `y`, `width`, `height`, `rx`, `ry`, `points`, `d`, `cx`, `cy`,
  `r`). Never set `r` (or any of those) in CSS: a CSS value out-ranks the attribute.
- `.gantt__nonworking-day` gets its `fill` from the renderer in `stripes` mode (a reference to
  the pattern); set it only for `.gantt__nonworking[data-mode='fill']`.

The package's test suite checks the stylesheet against this contract and this file: every class and
attribute has a rule or is listed as intentionally unstyled, every token is declared in each
theme, and every token is documented here with its default.

## Behaviour

How the chart reacts to the pointer, the scroll and the size of its container.

### Expected progress

With `display.expectedProgress` every task bar, parents included, shows where the task should be by
now: the share of its time that has passed, as a lighter band under the done part. What shows past
the done part is what is late; a task that is ahead covers the band.

- It is counted as the task's progress is, in working or calendar time (`durationMode`), and in
  whole steps of `scheduling.granularity`: with day data, today counts once it is over, so on the
  Wednesday of a Monday to Friday task it is 40%.
- "Now" is the chart's (`now`, the clock of the today line), read again once a minute.
- The task tooltip and the name of a focused bar say it after the progress
  (`strings.expectedProgress`), and `tooltip.render` receives it as `context.expectedProgress`
  (not rounded; on the previewed dates while the task is dragged).
- A milestone, a placeholder and a task without dates have none.
- The same number outside the chart is `dateToProgress` of `@ganttlane/core`, given `now` aligned
  down to your data step.

### Sticky bar labels

With `display.stickyBarLabels` a label inside its bar stays in view while the bar is partly
scrolled out at the start of the viewport: it holds at the edge until the end of the bar takes it
away. A label that is outside its bar, or wider than its bar, scrolls with the chart, as does a
milestone's. It works in a fixed and in an automatic height. Labels move when the browser reports a
scroll to the page, and a browser may scroll ahead of that: during a fast fling a label can lag
behind the edge for a moment.

A custom label (`renderBarLabel`) is held when it is one element, as a React label is; several
nodes scroll with the chart. The browser measures it, so its width needs no estimate, and an element
that fills the bar (`width: 100%`, an ellipsis) stays where it is.

### Group toggle

With `display.groupToggle`, on by default, the bar of a group (a task with children) carries a
chevron that opens or shuts it, so a chart without a [task list](#task-list) can open one group
and not all of them. It points right while the group is shut and down while it is open.

- **Where.** Inside the bar at its start: 22 px wide and as tall as the bar.
  A bar narrower than 46 px (the toggle and 24 px to drag by) and a milestone
  have it just before the bar, clear of the link handle. A label inside the bar is centred in what
  the toggle leaves. While the start of the bar is scrolled out of view the toggle is held at the
  start edge of the view, until the end of the bar takes it away; a sticky label
  (`display.stickyBarLabels`) is held past it, and any other label that scrolls under it is cut
  where the toggle ends. A toggle before a narrow bar scrolls with the bar.
- **Steady while it scrolls.** The browser itself holds the toggle at the edge, with a scroll-driven
  animation (`ScrollTimeline`), in whole device pixels, so it does not shake. That is why its
  drawing is in an HTML element (`foreignObject › div › svg`). Where a browser has none, as Firefox for
  now, the chart moves it after each scroll, and it can trail the edge during a fast one.
- **Pointer.** A click on it calls `toggle(id)`, so `onExpandedChange`, `hierarchy.expandedKeys`
  (the owner's state decides when the keys are controlled, as for any other change) and a
  [task list](#task-list) beside the chart follow, and the history is untouched. It is no click on
  the task: nothing is selected, there is no `taskClick`, and two clicks are never a
  `taskDoubleClick`. No drag or link starts from it, it opens no tooltip, its cursor is the
  pointer, and a touch that starts on it scrolls (a tap toggles). A click on it that would end an
  armed link cancels the link; a link dragged onto it ends on the bar under it. Its hit part is
  `{ kind: 'task', id, part: 'toggle' }`.
- **Keyboard.** With `keyboard.barFocus` the bar of a group says `aria-expanded`, and on the
  focused bar `+` and `=` open the group and `-` shuts it, and so do Right and Left while the
  arrows do not edit (`keyboard.edit`). A key that would change nothing (Right on an open group, any of
  them on a task without children) is left to the browser. A screen reader reads the new state with
  the bar, so nothing is announced; the toggle itself is not in the tab order or the accessibility
  tree (`aria-hidden`).
- **Limits.** A group row without a bar (a placeholder, or a task without dates) has no chevron
  and no keys: only a task list opens it. A bar narrower than 46 px, or a milestone, at the very
  start of an explicit `timeline.range` has its toggle before the start of the content, where
  nothing can be pressed.
- **Where the row goes.** The toggled row stays where it is: the rows above it, and its own, do
  not move, and the timeline does not either, since it spans every task. Only a collapse that
  leaves less than a screen of rows below the scroll position makes the browser clamp it, and then
  the row moves down to the end of the rows and stays in view.
- **Off.** `display.groupToggle: false` draws no toggle and no `aria-expanded`, and the keys do
  nothing: the bars of groups are as any other bar.

### Context menu

The chart has no menu items of its own: give it `contextMenu.render` and a bar has a menu. Without
the option, or when `render` returns `null` or empty content, the browser's own menu opens.

```ts
const gantt = createGantt(container, {
  tasks,
  keyboard: { barFocus: true }, // so that the keyboard reaches the menu
  contextMenu: {
    render: ({ task, permissions }) => ({
      title: task.name,
      actions: [
        { label: 'Open details', onSelect: () => openDetails(task.id) },
        {
          label: 'Mark as done',
          disabled: !permissions.progress,
          onSelect: () => void gantt.updateTask(task.id, { progress: 100 }),
        },
        { label: 'Delete', group: 'danger', destructive: true, onSelect: () => remove(task.id) },
      ],
    }),
  },
});
```

- **What opens it.** A right click on a bar (its label and the toggle of a group too), a long press
  of half a second by touch, and the ContextMenu key or Shift + F10 on a focused bar
  (`keyboard.barFocus`). A long press takes the press over: the bar is not dragged, and the release
  is no click. A finger that moves first scrolls or drags as before.
- **The selection follows `selection.onClick`.** With it the menu selects its task before it shows,
  as a file manager does: a selection that already holds the task stays as it is, another one is
  replaced by it, with `onSelectionChange`. Without it the menu leaves the selection alone, so
  `context.selection` may not hold the task. A menu that does not open (no content) changes nothing.
- **The bar is marked while the menu is open,** either way: it has `data-menu-open`, which the sheet
  outlines with `--gantt-bar-menu-color` and `--gantt-bar-menu-width`. A selected bar keeps the
  outline of a selected one.
- **The context** is `{ task, parent, predecessors, successors, permissions, selection, locale, api }`.
  `permissions` is what the chart would let the user do with the task (`move`, `resize`,
  `progress`, `link`), all off on a read-only chart or a `locked` task: the menu opens there too.
- **Items.** `{ label, onSelect, disabled?, destructive?, group? }`. Neighbours of different
  `group` are divided by a separator, a `disabled` item is `aria-disabled` and does nothing, a
  `destructive` one has `data-destructive`. Other forms of content (a node, `{ html }`) work as in
  a tooltip; give what is chosen there `role="menuitem"` and close the menu with `api.hide()`.
- **Keys.** The focus goes to the first item. Up and Down walk the items and wrap around, Home and
  End go to the first and last, Enter and Space choose, Escape closes and gives the focus back to
  the bar, Tab leaves.
- **When it closes.** On a choice, Escape, a press outside, a scroll that moves the chart (not of a
  list of yours beside it), a selection that leaves its task out, and when the task is gone or
  hidden in a collapsed group; the focus it had goes back to the bar, or to the chart when the bar
  is gone. It is made again in place, keeping the focused item, when the task, its parent or its
  links, the selection, what may be edited, the locale or the strings change. A controlled
  `selectedKeys` that does not take the new selection leaves it open.

### Keyboard focus on the bars

`keyboard: { barFocus: true }` gives the bars a roving tabindex: one tab stop for all of them (the
focused bar, else the one that last was if it is still drawn, else the first drawn). A bar then has
`role="button"`, a name that describes the task in one line (its name, its dates, its progress and
its working days, as the tooltip does, in the chart's `locale` and `strings`; its id, if it has no
name) and, where `selection.onClick` makes a click select it, `aria-pressed`. `.gantt__bar:focus-visible`
draws the ring as an outline on the track, from the keyboard only, so the stroke of a selected,
invalid or conflicting bar stays visible. Off by default, and then a bar has none of these and
nothing listens for the keys.

- **Keys,** on the bar and only while no gesture runs: Up and Down go to the bar of the row above and
  below (a row without one is skipped), Home and End to the first and last, Page Up and Page Down a
  page of rows. Enter and Space are a click: `taskClick` and `selection.onClick` follow, and Ctrl or
  Cmd toggles with `selection.multiple`. Left and Right stay the scroller's, unless `keyboard.edit` is on,
  and on the bar of a group they open and shut it (see [Group toggle](#group-toggle), with `+` and `-`).
- **Editing.** With `keyboard: { barFocus: true, edit: true }` Left and Right move the task one snap
  step earlier and later, Shift with them moves its end, and Alt and Shift its start (Ctrl, Cmd and
  Alt alone belong to the browser and the system). Each press is a whole change, what `nudge` does:
  the snap step of the gesture (`scheduling.snap`, else the view mode's, else the data step), skipped
  non-working days, the minimum length, the propagation to links and children, the before-hooks and
  the permissions of a drag; `onTasksChange` hears it with the reason `move`, `resize-start` or
  `resize-end`. A task that cannot be edited that way does not take the key, and the chart scrolls
  as it did. Off by default.
- **Parts of a bar.** `F2` or `E` on a focused bar enters its parts, a `role="group"` that `Tab`
  walks: a `role="slider"` for the start, the end and the progress (the arrows step them, Home and
  End take the progress to 0 and 100), a button for a new link at each end (Enter, then Up and Down
  choose the target and Left and Right its start or finish, Enter creates, Escape cancels) and the
  links of the task (Enter is a click, so the link menu; Delete removes through `linkMenu.onRemove`).
  `F2`, `E` or Escape goes back to the bar (Escape closes an open tooltip first). The sliders and new links need `keyboard.edit` and the
  permissions of the pointer's handles; the links need only `barFocus`.
- **Tooltip and menus.** The bar with the keyboard focus opens its tooltip (`tooltip.trigger`
  `'hover'` or `'focus'`), Escape closes it; the arrows walk a link menu, and it closes when the
  selection changes.
- **Announcements.** `keyboard.announce`, and `keyboard.edit` with `keyboard.barFocus` (nothing can
  speak without a focusable bar), add `div.gantt__live` (`role="status"`) to the chart. After a keyboard change it says the task with its new dates, progress and working
  days and how many other tasks the change moved, or that the task was not changed (cancelled by a
  hook, or at its minimum length). With `keyboard.announce` it also says when the selection changes
  other than by a press on a bar that says it is pressed (`select()`, a task list), so a selection
  that a click does not make is not silent. The words are `strings.taskChanged`, `notChanged` and
  `selection`.
- **Undo and redo keys.** `keyboard.undo` (with `history`): Ctrl or Cmd + Z undoes, Ctrl or Cmd +
  Shift + Z and Ctrl + Y redo (Cmd + Y is left to the browser). Only a key pressed on a bar or on
  the scroller itself is heard, so an input, a `contenteditable` or a control of a slot keeps its own
  undo; not during a drag or while a change waits to be applied. A key that has nothing to do (no
  history, nothing to undo, a stale entry) is left to the browser, with no `preventDefault`. The
  result is said in the live region when the chart announces (`strings.undone`, `redone`). A Latin
  letter is read from the typed character (Dvorak, AZERTY), a letter of another script (Cyrillic,
  Greek) from the physical Z and Y keys. Holding the key repeats it and unwinds the history one step
  at a time. Off by default.
- **State.** The bar with the browser's focus is `focusTask`, whichever way it got it: a press focuses
  a bar too, with no ring. `focusTask(id)` moves the browser's focus only while a bar has it, and
  `focusTask(undefined)` takes it from the bar to the chart (a window that loses the focus does not
  count: it keeps the bar as the place to return to). `focusBar(id)` moves it from anywhere and
  scrolls to the bar.
- **A bar that leaves.** The focused bar stays in the document when it scrolls out of the window, and
  keeps the focus when rows are sorted. One that goes away with its row hands the focus to the tab
  stop.

### Pointer input

Editing is driven by Pointer Events (mouse, touch and pen) heard on `div.gantt__scroller`, and the
keyboard while a gesture runs:

- **Gestures.** Drag a bar's body to move it, an edge handle to resize it, the progress handle to
  change the progress; drag from a link handle (the round or square handles beside a bar) onto another bar, or
  click the handle and then the target bar, to create a link. The core decides what the pointer
  does (`createInteraction`): the drag threshold (3 px, 8 px for touch), the snap, the preview
  of the tasks that follow, the permissions, the commit. `Escape` cancels, and holding `Alt`
  snaps to the data step. There are no native `click` / `dblclick` listeners: the core reports
  `taskClick`, `taskDoubleClick` and `linkClick`, and no click follows a drag.
- **Labels.** A label beside its bar (`data-placement="outside"`) is part of the bar for the
  pointer, in two ways: hovering it hovers the task, so its tooltip opens as it does for the
  bar (with `tooltip.trigger: 'click'` it takes a click), and a click or a double click on it is
  one on the bar (`taskClick`, `selection.onClick`, the focus). No drag starts from it, it is not
  a target for a link, its cursor is the pointer, and a touch that starts on it scrolls the chart.
  It covers a link line
  that runs under it; `.gantt__bar-label[data-placement='outside'] { pointer-events: none }`
  gives the pointer back to what is under the labels. A label inside a bar takes no events, so
  the bar behaves under it as it does elsewhere. A control in a custom label (`a`, `button`,
  `input`, `select`, `textarea`, `label`, `summary`, `[contenteditable]`, or an element with a
  `tabindex` or the role of a button, link, checkbox, switch, menu item, tab or option) keeps its
  press: the chart neither selects nor drags (in a label inside a bar, give the control
  `pointer-events: auto`; in the content of a whole bar it has it). The same goes for a control in a
  header cell. A `span` with a click handler and none of these is not one: the chart
  holds the pointer for the press, so its click does not reach it. Make it a `button`.
- **Toggles.** The chevron on the bar of a group (`g.gantt__toggle`, `display.groupToggle`) is a
  part of the bar too, `part: 'toggle'`: a click on it opens or shuts the group, and no selection,
  `taskClick`, drag, link or tooltip comes of it, see [Group toggle](#group-toggle).
- **Capture.** A press with the primary button captures the pointer on the scroller, so a drag
  goes on, and is committed, wherever the pointer is released, outside the chart too. A
  `pointercancel`, or a capture lost in the middle, rolls the gesture back. A press on the
  scrollbar is left to the browser. A captured pointer over the sticky header, left of the
  chart or past its scrollbars is over nothing: what the layout has under that point is scrolled
  out of sight, so a link released there creates no link to a hidden task.
- **Coordinates.** The chart is measured when a press starts and when the pointer comes in, and
  that measurement is dropped when the page or an ancestor of the chart scrolls or the window is
  resized, so hover, `data-hovered` and tooltips stay right on a page that scrolls under a
  still pointer. A CSS `transform: scale()` on an ancestor is allowed (rotation is not): offsets
  are converted from page px to chart px. With `height: 'auto'` the page scrolls the chart, and
  the scroller's own rectangle carries that offset already.
- **Touch.** A touch that starts on a bar that may be moved (`data-movable`), on a resize or
  progress handle, or on a link handle drags it instead of scrolling the chart. The body of any
  other bar (read only, or resizable but not movable), a label beside a bar, the toggle of a group,
  a row and the header still scroll it, and
  the swipe is not a refused drag: a tap there (up to 8 px of travel) is a click, a longer
  touch is cancelled, and no `editRefused` is reported for it. The sheet gives the handles and
  every part of a movable bar but its label and its toggle `touch-action: none`, but Chromium ignores
  `touch-action` on SVG elements, so the renderer also cancels the `touchstart` of such a touch
  (the one non-passive listener of the chart, and only for that event; a chart that cannot be
  edited does not listen to it, nor to the keyboard, until editing is turned on). A custom
  stylesheet needs neither, as long as its bars keep `data-movable` while the task may be moved.
- **Edge autoscroll.** Dragging near the left or right edge of the viewport scrolls it, faster
  the closer the pointer is to the edge (`scroll.autoScroll`, px per frame of a 60 Hz display;
  the speed is the same on 120 Hz or 30 Hz ones), and an infinite timeline grows as you go. The
  loop is one `requestAnimationFrame` chain of the chart, alive only while the drag is in the edge
  zone.
- **Ending a gesture.** `Escape` cancels a drag or an armed link. A click-click link that was
  armed is also ended by a press outside the chart and by the window losing focus; the window
  losing focus ends a drag too (its release will not come). Destroying the chart (or the
  renderer) in the middle of a gesture cancels it in the core, which may outlive the chart.
- **Cursor.** While a gesture lasts, the interaction's cursor is `data-cursor` on `div.gantt`
  (`grabbing`, `ew-resize`, `crosshair`, `not-allowed`, …); the sheet turns it into the CSS
  cursor of the whole chart, because browsers differ in whose cursor a captured pointer shows
  (the scroller's or the one under it). Outside gestures the bars and handles have their own
  cursors.
- **Link preview.** While a link is being created, `path.gantt__link-preview` runs from the
  link handle to the pointer or, over a valid target, to the target's anchor. It has
  `data-valid` unless the core refuses the target (itself, a cycle, a duplicate, a task that
  may not be linked).

Targets come from the DOM where it can tell (`.gantt__bar[data-task-id]`, `.gantt__bar-label`,
`.gantt__toggle`, `data-handle`, `data-side`, `[data-link-id]`) and from the core's hit test otherwise, so a custom
stylesheet or bar content keeps working as long as it keeps the unstyled contract below. The helpers behind
this (the adapter from DOM events to the core's input, the target resolver, the autoscroll loop)
are exported from `@ganttlane/dom/dom-utils` for other renderers.

### Right to left

`direction: 'rtl'` runs time from the right edge to the left one: the first date is at the right edge
and later dates go to the left. `direction: 'auto'` takes the direction from `locale` with
`getLocaleDirection` of `@ganttlane/core` (`'rtl'` for Arabic, Hebrew, Persian, Urdu and the other
languages written that way, `'ltr'` for the rest). It never reads the page's `dir` or the browser's
language, so a server and a browser agree, and the default is `'ltr'`: a chart in a right-to-left page
stays left to right until you ask. `setOptions({ direction })` or a new `locale` with `'auto'` turns a
chart over at run time; it keeps the date that was at the start edge there, and draws it again in one frame.

What is mirrored: the scale and the header (cells, today and the markers, with a label that ends at
its line), the grid and the highlights, the bars with their progress, the expected progress, the
handles and grips, the links and their arrows, the labels beside the bars and the sticky ones, the
group toggle, the "Back to tasks" button and its arrow, the
[task list](#task-list) (its toggles, indent, columns and splitter) and the [toolbar](#toolbar). A
label that runs in Arabic or Hebrew is laid out the way it reads. The tooltip and the menus are placed
by the page position of what they belong to, so they need no mirroring. What does not change: the data
(ISO dates, ids), the order of the rows, and the numbers of the core.

- **Keys mean what the arrow shows.** `ArrowLeft` goes to a later date and `ArrowRight` to an earlier one: on
  the scroller (it scrolls to the left for later dates), with `keyboard.edit` on a focused bar (Left is
  later), on the toolbar and on the task list (`ArrowRight` shuts a group and `ArrowLeft` opens it,
  as the toggle points). `Home` and `End` still mean the start and the end of the chart.
- **Pointer and wheel.** A drag to the left moves a bar to a later date, the drag autoscroll goes to the
  side the pointer is at, and the wheel and a pinch keep the date under the pointer.
- **Where the chart is.** The scroller counts `scrollLeft` from the right edge in a right-to-left
  chart, and a browser makes it negative. Read and write it through `inlineScrollOf(scroller)` and
  `scrollInlineTo(scroller, left)` of `@ganttlane/dom/dom-utils`, which count from the start edge in both;
  `isInlineRtl(scroller)` says which way a scroller runs, and `inlineKey(key, direction)` turns an arrow key
  into the one a chart that runs left to right would have (for a keyboard handler of your own).
  `onScroll`, `scrollToDate`, `scrollToTask`, `scrollToToday` and `snapshot.timeline.scrollLeft` do
  already: they are the same numbers for either direction.
- **Placing something over the chart.** The numbers of the library are logical: `x` is the distance from the
  **inline-start** edge, which is the right one in a right-to-left chart, and a later date has a larger `x` in both. So
  `getBarRect(id)` gives `x` from that edge, and `left: bar.x` would put an overlay at the wrong
  side of a right-to-left chart. For a left to right chart nothing changes. For both directions: give the
  overlay the chart's `dir` (`dir="rtl"` when the chart runs that way) and place it with
  `inset-inline-start: <x − scrollLeft>px` (`snapshot.timeline.scrollLeft`), which then counts from the
  right in a right-to-left chart. Or turn the number yourself: `left = viewportWidth − x − width`
  (`snapshot.timeline.viewportWidth`), plus the width of the scrollbar where it takes room: a browser puts the
  vertical one at the **left** of a right-to-left chart, and `viewportWidth` leaves it out. In React `useGanttBar(id).box` has both: **`box.left`** is the
  physical distance from the left edge, as CSS `left` wants it (an overlay with `left: box.left` is right in
  both directions, with no `dir` needed), and **`box.inlineStart`** is the logical one, for
  `inset-inline-start` on an element that has the chart's `dir`. The two are the same number in a chart that
  runs left to right.
- **The markup.** A chart that runs right to left has `dir="rtl"` on `.gantt`, `.gantt__scroller` and
  `.gantt__pin`; a chart left to right has no `dir` at all (so its DOM is the one it always was). The header
  and the markers are HTML and are placed with `right` instead of `left`. The drawing, `svg.gantt__body`, is one
  SVG that the stylesheet turns over (`transform: scaleX(-1)`), so that a clip, a grip and the
  done part of a bar, which are all cut from the start, follow it; the text of a label and the node of
  a custom label are turned back on their own. A replacement stylesheet has to do the same (see
  [Unstyled contract](#unstyled-contract)); write your own CSS with the logical properties
  (`margin-inline-start`, `inset-inline-end`, `text-align: start`), which follow the direction.
- **Where it differs.** The page's own `dir` is not looked at. In Firefox the cut of a clipped label under
  the held toggle of a group can be off by about 2 px (its text box starts a little before the glyphs).

### Scrolling

The scroller (`div.gantt__scroller`) is the only scroll container, and the renderer is the only
thing that writes its position.

- **One trigger for every source.** The wheel, the scrollbar, the keyboard, touch, `scrollTo*`
  and the drag autoscroll all end in a `scroll` event of the scroller, and that event is the
  only thing the infinite timeline (`timeline.infinite`) listens to. It reads `scrollLeft` and
  `scrollTop`, nothing else, and tells the core.
- **No jump.** When the core extends or trims the range, the content is resized and the
  compensated `scrollLeft` is written, with `behavior: 'instant'` so that a page-wide
  `scroll-behavior: smooth` cannot slide it, and the new snapshot is rendered, all in the same
  task, before paint. The date under the left edge moves less than a pixel; the bars in view
  keep their nodes. The handler asks the core again at the new position until it has nothing
  more to do, so the trim that an extension makes necessary comes out of the same event.
- **A request in flight comes first.** Between the moment the application asks for a scroll
  (`scrollToDate`, `setViewMode`, `zoomTo`, `zoomToFit`, …) and the frame that performs it, the scroller still
  shows the picture that is being replaced, and a smooth scroll or a momentum goes on firing
  `scroll` events in that picture's coordinates. The renderer never reports such a position to
  the core: a scroll event first renders the pending request (it moves the scroller to the
  request's picture) and then reports where the scroller is, and the page's geometry is read in
  the frame after the request is performed.
- **A handler of yours that throws does not break the chart.** The renderer's input methods of the
  core (`setViewport`, `scroll`, `send`, `refreshNow`) never throw after they changed something:
  what your `onRangeChange` or `onScroll` threw goes to `onError` when you have one, and to the
  host's unhandled-rejection channel (the console, your error tracker) when you have not.
  Compensation and extension go on working, handler or no handler.
- **The page's `dir` does not matter.** `.gantt` sets `direction: ltr` whatever the host page's
  `dir` is, until the `direction` option says `'rtl'` (see [Right to left](#right-to-left)). A
  right-to-left scroller counts `scrollLeft` from its right edge, down to negative numbers: the
  renderer reads and writes it through `inlineScrollOf` and `scrollInlineTo` of
  `@ganttlane/dom/dom-utils`, which count from the start edge of the chart, `0` and up, in both.
- **Moving the scroller yourself** (your own autoscroll, a keyboard shortcut): use
  `scrollByInstant(scroller, { left, top })` from `@ganttlane/dom/dom-utils`. It is relative to
  where the scroller is now and instant; a write from a position you remembered would undo a
  compensation, and a smooth one never arrives when it restarts every frame.
- **Keyboard.** The scroller is `tabindex="0"` with `role="region"` and an `aria-label` (the
  `chartLabel` string, default "Gantt chart"; see Locale and strings). Chromium and Firefox focus a scroller on their own,
  WebKit does not, and a labelled region is what a screen reader should announce. The arrow keys
  scroll it by the browser's step, PageUp, PageDown, Home and End scroll the rows. The focus ring
  is `:focus-visible` with `--gantt-focus-ring-*`. Bars, links and handles get their own focus
  stops later (roving tabindex), which will replace the role of the scroller.
- Browsers that scroll on the compositor thread (touch fling, smooth wheel) may stop that
  animation when the compensation writes the position: it happens once per extension, which is
  once per `extendBy` of scrolling.

#### Back to tasks

`display.backToTasks`, on by default: while no bar of the rows in view is within the visible range,
a button (`button.gantt__back`) floats over the chart, on the side the nearest of them is on
(`data-side`: `start` or `end`), and scrolls to it, with `scroll.behavior` and at once under
`prefers-reduced-motion`. It waits a fifth of a second before it shows, so that a scroll passing
an empty stretch does not flash it, and stays away while its own scroll is on the way. It is a
button in the tab order, named by `strings.backToTasks`; when it leaves with the focus, the focus
goes to the chart. `display: { backToTasks: false }` draws none.

#### Initial scroll and `scrollTo*`

`scroll.initial` (`today`, `start`, `end`, `first-task`, a date, `none`) and `scrollToDate`,
`scrollToToday` and `scrollToTask` are scroll requests of the core: absolute positions with an
id, which the renderer performs once, in the frame that draws their snapshot, after the content
has its new size. A smooth request first jumps instantly to its `from` (the picture it starts
from, after the range grew at its start), then scrolls. `scrollToTask` moves both axes.

A `scrollToDate`, `scrollToToday` or `scrollToTask` made before the chart has a width to place
it on (a hidden container, a stylesheet that is late) is not lost: the core keeps the latest
such call and the first width performs it, at once, in place of `scroll.initial` (which a later
`setOptions({ scroll: { initial } })` cannot override either). A task that is not there leaves
`scroll.initial` in charge.

#### Height

The `layout.height` option (`height` of `mountRenderer`) decides who scrolls the rows:

| `height` | The chart is             | Vertical scrolling   | Header sticks to        | Horizontal scrolling |
| -------- | ------------------------ | -------------------- | ----------------------- | -------------------- |
| left out | as tall as its container | inside the scroller  | the top of the scroller | inside the scroller  |
| a number | that many px tall        | inside the scroller  | the top of the scroller | inside the scroller  |
| `'auto'` | as tall as its rows      | the page (see below) | the top of the page     | inside the scroller  |

With `'auto'` the scroller cannot hold a sticky header, because a header sticks to its nearest
scroll container, and a scroller that grows to its content does not scroll vertically. So the
header lives in `div.gantt__pin` in front of the scroller (`data-height="auto"` on the root):
the pin sticks to the top of what scrolls the chart, and follows the scroller sideways by the
renderer scrolling it in the same task as the scroller (in a browser that scrolls on the
compositor thread the header may trail the rows by a frame while a wheel or touch scroll is in
flight). The scroller keeps the header's room as padding under the pin, so its box is the
header plus the rows in every mode.

What scrolls the chart is its host: the nearest ancestor with `overflow-y: auto`, `scroll` or
`overlay` that has something to scroll (its `scrollHeight` is more than its `clientHeight`), or
the page. An ancestor that fits its content is no host: a wrapper with `overflow-x: auto` alone
computes to `overflow-y: auto` as well, grows with the chart and never scrolls, and asking it
would draw every row. Whether an ancestor can scroll is a fact of the moment, so the host is
looked up when the mode is set and again whenever the chart's height changes (the first render,
rows added or collapsed) and the host or the window is resized; a change of host is told to the
core in the same frame. `overflow: hidden` on an ancestor between the chart and its host stops
the header sticking (a clipping ancestor is a scroll container that never scrolls), and so does
a wrapper that fits (the header sticks to the nearest ancestor that is a scroll container,
whether it scrolls or not). The core is told the height of the host that is below the header's
sticky position as the viewport and, as its `scrollTop`, the body position at the bottom of the
stuck header, so it still draws only the rows that are visible and `scrollToTask` aims at them:
the renderer turns the `top` of a request into a `scrollBy` of the host, with the request's
`behavior`. The host's scroll and resize handlers only set a flag; the frame that follows reads
the geometry (one `getBoundingClientRect` of the scroller, plus one of the host when it is not
the page, and the computed `padding-top`, `scroll-padding-top` and the pin's `top`), so no
handler reads layout.

With `'auto'` the horizontal scrollbar is at the bottom of the chart, as far down the page as
the last row; the wheel (with Shift), a trackpad, touch and the keyboard (focus the chart first)
scroll sideways wherever the pointer is, over the header too: the header's pin covers the
scroller there and scrolls nothing by hand, so the renderer passes a sideways wheel and a
sideways touch on it on to the scroller (`forwardScroll` in `@ganttlane/dom/dom-utils`; the pin
has `touch-action: pan-y`, so a vertical touch still scrolls the page; a touch drag has no
fling).

A sticky header of your own above the chart is accounted for. Give `.gantt__pin` the `top` it
sticks at (`.gantt__pin { top: 64px }`); the part of the host that shows rows starts below it.
The host's `padding-top` counts too (an element's sticky children stick inside its padding, the
page's do not), and so does `scroll-padding-top` of the host (`html { scroll-padding-top: 64px }`
is the usual way to keep a header clear): a row that `scrollToTask` aims at the top lands below
whichever of the two is more. Both are read in the frame, and again when the host or the window
is resized; a `top` that you change at run time is noticed at the next such moment.

`gantt.setOptions({ layout: { height } })` changes the mode of a mounted chart (`setHeight` of a
renderer made with `mountRenderer`); `height: undefined` makes it fill its container again.

### Performance

The chart draws what is on screen, not what is in the plan:

- **The window.** The core publishes `snapshot.window`: the visible rows and time plus an
  overscan (5 rows, 400 px). Header cells, grid rows, days and lines, bars and links exist only
  for it, so the DOM holds a few hundred elements whether the plan has 100 or 10 000 tasks.
  Bars and links follow the window exactly; the header and the grid, which redraw many small
  nodes at once, keep what they drew until the viewport is within half an overscan of its edge,
  so a few pixels of scroll write nothing to the DOM at all (but for the bar labels that
  `display.stickyBarLabels` holds, and the toggle of a group whose bar starts out of view, which
  `display.groupToggle` holds at the edge where the browser cannot, and the label under it).
- **One render per frame.** Every change (data, options, scroll, the clock, display options) only
  asks the frame scheduler for a render, which coalesces them: any number of changes before a
  frame make one render of the latest snapshot. The one exception is the scroll compensation of
  the infinite timeline, which renders at once, in the scroll handler, so that the date under
  the left edge does not move before paint.
- **No layout reads.** Nothing on the scroll or render path measures the DOM (`getBBox`,
  `getBoundingClientRect`, `offsetWidth`, `getComputedStyle`): the scroll handler reads
  `scrollLeft` and `scrollTop`, label texts are estimated, and geometry comes from the core. The
  widths of custom labels are read when they change, not while the chart scrolls.
  The package's test suite fails on any such read.
- **One timer.** The renderer asks the core to read its clock once a minute (`refreshNow`), from
  a single timeout aligned to the minute boundary, so the today line follows `snapshot.now`.
  `destroy()` clears it.

The benchmark page of the playground (`pnpm dev`, then `/bench/?bench=1k` or `/bench/?bench=10k`,
`&run=1` to start at load) auto-scrolls and drags a generated plan and shows the first paint, the
frame times, the script work per frame, the node count and the DOM churn per frame, and the cost
of `core.send` for a drag. An end-to-end test runs it in Chromium, Firefox and WebKit, and
`pnpm bench` in the repository prints the numbers against their targets.

## Bindings and building blocks

- **`mountRenderer(container, core, options)`** is the renderer alone, for a core you create and
  share yourself (`createGanttCore` of `@ganttlane/core`, or any object with the methods of
  `RendererCore`). It takes the renderer's options (`theme`,
  `strings`, `height`, `display`, `idPrefix`, `layers`, `frames`), returns
  `{ destroy(), setDisplay, setStrings, setHeight, setTheme, hideTooltip, focusBar, display, strings, core }`
  and leaves the core alone on `destroy()`.
- **`@ganttlane/dom/facade`** is the part of `createGantt` that needs no DOM: `createChart(options)`
  makes the same chart, with the same routing of the options to the core and the renderer, the same
  validation and the one list of issues, but draws nothing and touches no DOM, so
  `chart.gantt.core.getSnapshot()` already answers, also on a server. `chart.mount(container)` draws
  the renderer, `chart.unmount()` takes it away (the core and its state stay) and `mount` draws it
  again, with whatever `setOptions` changed meanwhile. It is what a binding for another framework
  needs, and what [`@ganttlane/react`](https://github.com/ganttlane/ganttlane/blob/main/packages/react/README.md) is built on; application code uses
  `createGantt`, which is `createChart(options, container).gantt`.

  ```ts
  import { createChart } from '@ganttlane/dom/facade';

  const chart = createChart({ tasks, viewMode: 'week' });
  chart.gantt.setOptions({ theme: 'dark' }); // kept until the chart is mounted
  chart.mount(element); // or later, again and again: unmount(), mount(other)
  chart.gantt.destroy(); // ends the renderer and the core
  ```

- **`@ganttlane/dom/dom-utils`** holds the helpers the renderer and other renderers share, none of
  which knows the layers or the core:
  - lifetime and ids: `createDisposables`, `listen` (the signal is required), `allocateIdPrefix` /
    `prefixedId` and `DEFAULT_ID_BASE` (`'gantt'`, the first part of the generated prefixes
    `gantt-1`, `gantt-2`, …), and `ROOT_CLASS` (`'gantt'`, the class of the chart's root element,
    which the default stylesheet is written against);
  - size: `observeSize` / `measureSize` for an element, and `measureHost` / `observeHostSize` for
    the host that scrolls a chart with `layout.height: 'auto'` (where its header sticks, the height
    below it, where a row is scrolled to; `measureHost` forces layout, so call it in a frame task,
    never in a scroll handler);
  - input: the Pointer Events adapter (`pointerInput`, `keyInput`, `measureFrame`, `hitTargetOf`,
    `pointerOnScrollbar`, `pointerOutsideBody` for a pointer that is over the header, left of the
    chart or past its scrollbars, where there is no target to hit-test) and the drag autoscroll
    loop (`createAutoScroller`);
  - popovers: `placePopover` with the geometry it is built from (`pointRect` for "above the
    cursor", `CURSOR_SIZE`, the height of the cursor image that a popover below a point clears,
    `intersectRects` and `viewportRect`, the visible area of the page, which reads layout), and the
    rule for markup that shows nothing (`showsNothing`);
  - scrolling: `scrollByInstant`, `scrollHostOf` and `forwardScroll`.
- **The rest of the main entry:** `DISPLAY_DEFAULTS` and `resolveDisplay`, `DEFAULT_STRINGS` and
  `resolveStrings`, `LAYER_ORDER`, `VERSION`, and the types of every option and context.

## Accessibility

What the chart does today:

- The scroller is a **named, focusable region** (`role="region"`, `tabindex="0"`, `aria-label` from
  `strings.chartLabel`, default "Gantt chart"). The arrow keys scroll it, Page Up, Page Down, Home
  and End scroll the rows, and the focus ring (`:focus-visible`, `--gantt-focus-ring-*`) shows where
  the focus is.
- A **tooltip** is `role="tooltip"` and the bar it describes gets `aria-describedby`. A **link menu**
  is `role="menu"` with `role="menuitem"` buttons: the focus goes to its first item, Tab moves between
  the items, `Escape` closes it and gives the focus back to where it was.
- **Motion** respects `prefers-reduced-motion`: every transition is off.
- Colours come from tokens, in a light and a dark theme (`prefers-color-scheme` when `theme` is
  `'auto'`).

The [toolbar](#toolbar) is a `role="toolbar"` with one tab stop that the arrow keys walk. The
[task list](#task-list) is a `role="treegrid"` that the keyboard walks, with a focusable
splitter, and it is the way to give keyboard users the plan as a table. Beside the chart, switch on
`keyboard.barFocus`, `keyboard.edit` and `keyboard.announce`, and the bars are a second way in: each
is a button named with its dates and progress (the expected one too, when on), the arrow keys move and resize it, `F2` enters
its parts, and a live region says what happened. The chart has no grid roles of its own: the list is the grid.

What it does not do: there is no keyboard way to move a link to other tasks or to edit its `lag`, and
the sliders were not tried with a screen reader on a touch screen. The contrast of the default themes is pinned by a test (WCAG AA for
text, 3:1 for bars, links, the focus ring and states). If your users rely on assistive technology,
give them the same plan as a table or a list next to the chart (the task list is one), and let them
edit it there.

## Browser support

The last two versions of Chrome, Edge, Firefox and Safari, and iOS Safari 16.4 or newer. (16.4 is the
oldest iOS Safari that can load the core, which uses a regular expression with a lookbehind; the
stylesheet alone needs 16.2, for `color-mix()`.) The chart uses Pointer Events, `ResizeObserver`,
SVG, and in the stylesheet cascade layers, `:is()`, `overflow: clip` and `color-mix()`, see
[CSS support](#css-support). It is tested in Chromium, Firefox and WebKit (Playwright); real touch
input is tested in Chromium only, and iOS momentum scrolling is not tested automatically. React 18.3 and 19 for [`@ganttlane/react`](https://github.com/ganttlane/ganttlane/blob/main/packages/react/README.md).

## Size

Minified and gzipped, the JavaScript of this package is about 39 kB on top of
[`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md#size), which is about 62 kB for the part `createGantt` uses.
The [task list](#task-list), a subpath of its own, adds about 5.8 kB when you import it. The [toolbar](#toolbar) is a subpath of its own too.
The stylesheet (`@ganttlane/dom/styles.css`) is shipped as written, not minified: 64 kB, which is
14 kB gzipped. A build that minifies your CSS brings it to about 39 kB, 6.3 kB gzipped. The optional
`toolbar.css` is a small file beside it.
`pnpm size` in the repository checks the budgets, `pnpm size:report --package dom` breaks the
package down by layer, and `pnpm bench` measures the performance numbers.

## Limits and roadmap

Limits you should know about today (what is planned for 1.0 is listed at the end):

- The container is an **element**, not a selector (`createGantt` throws a `TypeError` for anything
  else), and it should be empty. A chart in an open shadow root works (adopt the stylesheet into the
  root); a closed one is not supported.
- **A browser is needed.** `createGantt` draws into a DOM element: on a server import types only,
  or use `@ganttlane/core`. There is no server-rendered markup of the vanilla chart;
  `@ganttlane/react` renders its container on a server and draws the chart after hydration.
- **There is no** Shift + click range.
- **Zoom keeps the view mode's units:** far out the header cells get narrow and their labels are
  left out; `setViewMode` changes the units.
- With `layout.height: 'auto'` no ancestor between the chart and what scrolls it may clip
  (`overflow: hidden`), and vertical autoscroll during a drag is not implemented.
- The infinite timeline trims its content down to about 4 000 000 px and never grows past twice
  that, because browsers cap the size of an element.
- The core's limits apply: floating time without time zones, a working day is 24 hours, `granularity`
  divides a day, a task spans at most 10 years (see
  [`@ganttlane/core`](https://github.com/ganttlane/ganttlane/blob/main/packages/core/README.md#limits-and-roadmap)).

The generated [API reference](https://ganttlane.github.io/ganttlane/api/) is not on that list: it
exists, on the [documentation site](https://ganttlane.github.io/ganttlane/), next to the guides and
the live examples.

## Examples

[`examples/`](https://github.com/ganttlane/ganttlane/tree/main/examples) has copy-pasteable examples, one folder each, with the data, the options, the
vanilla code and the React code: a basic chart, controlled data, an edit session with Save and
Cancel, working days at hourly granularity, a custom tooltip and a release plan. They run live on the
[documentation site](https://ganttlane.github.io/ganttlane/examples/), next to the code that runs them. The playground is the demo of everything: `pnpm dev`
in the repository, then `/vanilla/`, `/edit/`, `/scroll/`, `/bench/`, `/react/`, `/react-edit/` and
`/react-ssr/` (the root README says [what each page shows](https://github.com/ganttlane/ganttlane/blob/main/README.md#the-playground)).

## License

[MIT](https://github.com/ganttlane/ganttlane/blob/main/LICENSE). See [NOTICE](https://github.com/ganttlane/ganttlane/blob/main/NOTICE) for attribution to frappe-gantt.
