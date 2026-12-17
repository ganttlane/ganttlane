# @ganttlane/react

## 1.0.1

### Patch Changes

- Updated dependencies [686988e]
  - @ganttlane/dom@1.0.1
  - @ganttlane/core@1.0.1

## 1.0.0

### Major Changes

- 1a12576: The API is stable. From here a breaking change comes only with a new major version; what that covers, down
  to class names, `data-*` attributes and tokens, is in
  [Versioning and stability](https://ganttlane.github.io/ganttlane/guides/versioning/).

  - **Breaking: a click on a bar selects its task by default,** and a click on an empty part of the chart
    clears the selection. `selection: { onClick: false }` brings back a chart that selects only from your
    code; the context menu follows the same option.
  - **Breaking: bars take the keyboard focus by default,** with one tab stop for all of them, a name with
    the dates and the progress, and the keys of `keyboard.barFocus`. `keyboard: { barFocus: false }` turns it
    off. `keyboard.edit`, `announce` and `undo` stay off until you ask for them.
  - **Breaking: the context of `renderBar`** has `isSelected` and `isDragging` in place of `selected` and
    `dragging`, as `useGanttBar` does.
  - **Breaking: Node 22 or newer** (it was 20) for `@ganttlane/core` on a server. TypeScript 5.2 is the oldest
    one the declarations are checked with.
  - A small scroll no longer rewrites `aria-keyshortcuts` on the bars it leaves in view.
  - A press on a bar that takes the focus no longer draws the ring Chromium has for elements of an SVG.

### Patch Changes

- Updated dependencies [1a12576]
  - @ganttlane/core@1.0.0
  - @ganttlane/dom@1.0.0

## 0.10.0

### Minor Changes

- 8186cb1: The second round of the compound API.

  - **The hooks work in the slots.** `useGanttContext`, `useGanttState(selector)`, `useGanttBar` and
    `useGanttLink` see the chart in the content of `renderTooltip`, `renderLinkMenu`,
    `renderContextMenu` and `renderBarLabel`, of a `<Gantt>` and of `useGantt` too. In the slots of a
    `<Gantt>` below a `GanttRoot` they now see that chart, not the root's.
  - **`<GanttBarOverlay task={id}>`** puts your own content beside the bar of a task, follows it
    through a scroll and a drag, and hides it while the bar is out of view. It has no look of its own.
  - **`useGanttLink(id)`** follows one link: its record, its two tasks, selection, hover and the box of
    its line.
  - **`useGanttToolbar()`** gives the items, names, actions and view modes of a toolbar with no
    markup, for controls of your own. `<Toolbar>` is drawn over it, unchanged.

- b54cf43: Whole bars and header cells can be drawn by your own code.

  - `display.renderBar` returns a node for a bar, in place of the drawn track and progress, and
    `display.renderHeaderCell` a string or a node for a header cell, in place of its label. `null` leaves
    the chart's own. The chart keeps the drag, the resize, the handles, the links, the selection, the
    focus and the tooltip, and a button in a bar keeps its own press.
  - In React they are the props `renderBar` and `renderHeaderCell`, which return a `ReactNode` with the
    guarantees of the other slots: your context, kept state, errors in `onError`.
  - A bar has three new classes with such content: `gantt__bar-hit`, `gantt__bar-content` (the part
    `barContent` of `classNames`) and `gantt__bar-box`. A stylesheet of your own needs a rule for the last
    two, see the unstyled contract in the README of `@ganttlane/dom`.
  - In React a bar that enters or leaves the window no longer renders the labels of the others.

- c46594e: **Breaking:** the look of the toolbar is a stylesheet of its own, and optional.

  - `styles.css` no longer styles `createToolbar` and `<Toolbar>`. Add one import to keep their look:
    `import '@ganttlane/dom/toolbar.css'`, or `import '@ganttlane/react/toolbar.css'` in React. On a page
    without a bundler it is `dist/toolbar.min.css`, beside `dist/styles.min.css`. With it the toolbar is
    drawn exactly as before.
  - An application with buttons and selects of its own leaves the file out. The toolbar works the same
    and has the same classes, attributes and `classNames`; its controls are the browser's until you style
    them.

### Patch Changes

- Updated dependencies [b54cf43]
- Updated dependencies [c46594e]
  - @ganttlane/dom@0.10.0
  - @ganttlane/core@0.10.0

## 0.9.0

### Minor Changes

- 2c3aaf5: Classes of your own on every part of the chart, so that Tailwind and other utility frameworks can style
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

- 7ff11b7: Right-to-left charts with a mirrored time scale.

  - `direction: 'rtl'` runs time from the right edge to the left one: the header, grid, today line,
    markers, highlights, bars with their progress, handles and grips, links and arrows, labels (sticky
    ones too), the group toggle, the button back to tasks, `<TaskList>` and `<Toolbar>` are mirrored,
    and an arrow key goes the way it points (`ArrowLeft` is a later date). `direction: 'auto'` takes the
    direction from `locale` and never from the page; the default stays `'ltr'`. `setOptions({ direction })`
    turns a chart over at run time and keeps the date at the start edge. `direction: 'rtl'` is no longer an
    `unsupported-option` issue.
  - `getLocaleDirection(locale)` in `@ganttlane/core` and the type `DirectionOption`.
  - The numbers of the core do not mirror: `x` is measured from the inline-start edge and grows with time
    in both directions, so `dateToX`, `getBarRect`, link routes and `scrollLeft` are the same for both.
    `useGanttBar(id).box.left` stays the physical distance from the left edge (`left: box.left` works in
    both directions); `box.inlineStart` is the logical one, for `inset-inline-start`.
  - `inlineScrollOf`, `scrollInlineTo`, `isInlineRtl` and `inlineKey` in `@ganttlane/dom/dom-utils`:
    a native scroller counts `scrollLeft` from the right, down to negative numbers.
  - A chart that runs left to right is drawn exactly as before and has no `dir` attribute.

### Patch Changes

- Updated dependencies [2c3aaf5]
- Updated dependencies [7ff11b7]
  - @ganttlane/core@0.9.0
  - @ganttlane/dom@0.9.0

## 0.8.0

### Minor Changes

- e624388: The resize, progress and link handles of a bar are redrawn, and their whole look is tokens.

  - **New look.** A resize handle is a narrow mark beside the bar (3 px wide, as tall as the
    bar, in the middle between the bar and the link handle), no longer a strip inside its edge, so the ends of the bar body are for dragging the
    whole bar. The progress handle is the same width, 14 px tall, centred on the bar's bottom border
    at the end of the done part, drawn above the label and moved down off the label's line. It stays in its row: where
    there is little room under the bar, it is shorter. The link handles sit further out than before
    (18 px, they were 10). All of them show on hover, selection and drag, as
    before, and the keyboard knobs of `F2` match them. A bar widened by `zoom.minBarWidth` still has
    no resize or progress handle.
  - **Two nodes per handle.** `rect.gantt__handle[data-handle]` is the zone the pointer finds
    (transparent, at least 8 px wide, no dead gap between the bar and a link handle);
    `rect.gantt__grip[data-grip]` is the mark drawn in it and takes no pointer. A stylesheet of your
    own needs a rule for `.gantt__grip`, and the rule that hid `.gantt__handle` until hover now hides
    `.gantt__grip`.
  - **Link handles and the progress knob are `rect`, not `circle`.** A circle is what the default
    radius makes of them; `--gantt-link-handle-radius: 0` makes squares.
  - **Grey at rest, the colour of the text in use.** The handles are drawn in the colour of the links
    (`--gantt-link-color`), no longer in the blue of a selected link. The one under the pointer, or
    being dragged, has `data-active` and is filled with `--gantt-foreground-color`: near white on a
    dark chart, near black on a light one.
  - **Tokens.** New optional tokens, none declared by the sheet: `--gantt-handle-size`,
    `--gantt-handle-gap`, `--gantt-resize-handle-height`, `--gantt-progress-handle-height`,
    `--gantt-progress-handle-offset`, `--gantt-handle-background-color`, `--gantt-handle-width`,
    `--gantt-link-handle-size`, `--gantt-link-handle-radius`, `--gantt-link-handle-gap`,
    `--gantt-handle-hover-color`, `--gantt-handle-hover-background-color`,
    `--gantt-link-handle-hover-color` and `--gantt-link-handle-hover-background-color`. The two gaps are
    between what is seen, lines included: `--gantt-handle-gap` (3 px) is both of them, unless
    `--gantt-link-handle-gap` gives the second one.
    `--gantt-handle-radius` now defaults to half the handle's width, and `0` makes square handles.
    The Planner and Signal example themes use them for square handles.
  - **`--gantt-handle-color` changes meaning.** It was the fill of the resize and progress handles
    (a translucent white); it is now their line, and the fill is `--gantt-handle-background-color`.
    The sheet no longer declares it, so unset it falls back to the link-handle colour, which falls back to that of the links. A theme that
    set it to a fill colour sets `--gantt-handle-background-color` instead.
  - **The renderer reads the size tokens** (lengths in `px`, or numbers) from the chart's computed
    style, when it is mounted and at every `setOptions`, and gives them to the core as
    `interaction.handles`, so the pointer finds a handle where the theme draws it. A size given in
    `interaction.handles` wins over its token. After changing a class or a variable by hand, call
    `gantt.setOptions({})`. A renderer made with `mountRenderer` alone, without `createGantt`, does
    not read them.
  - **Core.** `interaction.handles` takes `gripWidth`, `gripGap`, `gripLine`, `resizeHeight`, `progressHeight`,
    `progressOffset` and `labelHeight`. The defaults of the old fields change: `resize` 12 (outside the
    bar, it was 8 inside), `progress` 7 (was 6), `linkOffset` 18 (was 10). `BarGeometry` has
    `clearance`, the room between a bar and the edge of its row. `barHandles` returns the
    boxes as before with a new `grips` (type `BarGrips`), all of them plain boxes, and the link
    handles are found by their box. A label beside the bar starts 8 px further out. A group's toggle no longer yields to a resize zone inside the bar.
  - **Fewer pointer surprises.** A press on the edge of the bar body, which used to start a resize,
    now moves the bar; a resize starts only from the handle beside it.

- 4d88368: The handles, the progress, new links and the links of a task from the keyboard.

  - **Parts of a bar.** With `keyboard.barFocus`, `F2` (or `E`) on a focused bar enters its parts and
    `Tab` walks them: a `role="slider"` for the start, the end and the progress, a button for a new
    link at each end and the links of the task. `Escape` goes back to the bar. A new link is chosen
    with the arrows, all four types, with the checks and hooks of a link drawn with the pointer; a
    link opens its menu with Enter and is removed with Delete. The live region says what happens.
  - **Tooltip on focus.** With `keyboard.barFocus` the bar with the keyboard focus opens its tooltip
    and `Escape` closes it, also with the default `tooltip.trigger: 'hover'`; `trigger: 'focus'` now
    works. The arrows walk a link menu, and it closes when the selection changes.
  - **Methods.** `nudge(id, 'progress', -1 | 1, { toLimit })` changes the progress with the reason
    `'progress'`; `canConnect(link)` and `connect(link)` create a link with the permissions of the
    user's gesture and resolve a `ConnectResult`.
  - **Task list.** A list beside the chart no longer takes the focus back from a part of a bar or an
    open popover when the chart draws again.
  - **Strings.** `partsLabel`, `startHandle`, `endHandle`, `progressHandle`, `linkFromStart`,
    `linkFromEnd`, `linkName`, `linkStarted`, `linkTarget`, `linkRefused`, `linkFailed`,
    `linkCreated`, `linkRemoved` and `linkCancelled`: a chart with translated strings wants them.
  - **Styling.** The parts are `g.gantt__parts` with `.gantt__part[data-part]`; the knobs follow the
    link-handle and focus-ring tokens. A stylesheet of your own needs rules for them: without one
    the focusable copy of a link's path is filled black.

  A chart without `keyboard.barFocus` does not change.

- be6d16a: A context menu of a bar, and a button back to the tasks.

  - **Context menu.** `contextMenu.render` (React: `renderContextMenu`) gives a bar a menu of your
    own items, opened by a right click, a long press and, on a focused bar, the ContextMenu key or
    Shift + F10. Items can be grouped (`group`), `disabled` and `destructive`; the arrow keys walk
    them. The bar is outlined while its menu is open (`data-menu-open`,
    `--gantt-bar-menu-color`, `--gantt-bar-menu-width`). With `selection.onClick` opening the menu
    also selects the task, unless the selection already holds it. Without the
    option the browser's own menu opens, as before.
  - **Back to tasks, on by default.** While no task of the rows in view is in the visible range, a
    button now floats over the chart and scrolls back to the nearest of them.
    `display: { backToTasks: false }` draws none. Its text is `strings.backToTasks`, so a chart with
    translated strings wants the new key. A stylesheet of your own wants a rule for
    `.gantt__back`: without one the button sits under the chart.
  - **Styling.** The items and the button follow the `--gantt-control-*` tokens of the other
    buttons; `--gantt-menu-*` and `--gantt-back-button-*` set them apart. A `disabled` action of any
    popover takes no hover look, and is faded by `--gantt-control-disabled-opacity`.
  - **`onScroll`** reports `range: { start, end }`, the dates in view.
  - A hovered highlighted day no longer replaces a popover that stays open (a menu, a click tooltip).
  - A link menu drawn as a `Node` or `{ html }` takes clicks, and a menu that closes on its own (its
    link goes, the chart scrolls) gives the focus back instead of losing it.

- 3663d1f: A click on an empty part of the chart clears the selected tasks wherever a click selects them:
  `selection.clearOnEmptyClick` is on with `selection.onClick` now, where it had to be turned on apart.

  **Behaviour change.** A chart with `selection: { onClick: true }` used to keep its selection on such a
  click. To keep it that way, set `selection: { onClick: true, clearOnEmptyClick: false }`.

- 09c1779: The range of the hovered bar is highlighted in the last row of the header only (the days, in the day
  view), no longer over the month above it. The renderer writes the `top` of `.gantt__header-range`; a
  stylesheet that pins it to the top and bottom of the header needs no change. `--gantt-header-range-inset`
  keeps it off the edges of its row, for a pill with `--gantt-header-range-radius`.
- 7236f89: Markers and a toolbar.

  - **Markers:** the `markers` option (a prop in React) draws a line at a date with a label in the
    header, for deadlines and releases.
  - **Toolbar:** `createToolbar` of the new entry `@ganttlane/dom/toolbar` and `<Toolbar>` of
    `@ganttlane/react` draw Today, a view mode switcher, zoom out and in, and fit.
  - **Zoom steps:** `zoomIn()`, `zoomOut()`, `canZoomIn` and `canZoomOut`.
  - `strings` gains `toolbarLabel` and `zoomToFit`, and `getAppearance()` returns the `strings` in use.

  Breaking:

  - The reserved `toolbar` option of `createGantt` and its `ToolbarOptions` type are gone (the option
    drew nothing). `ToolbarOptions` is now the options of `createToolbar`, from
    `@ganttlane/dom/toolbar`.
  - `fromFrappeGanttOptions` no longer produces `toolbar: false`, and the `'unsupported'` reason is
    gone: a switched-off `today_button` or `view_mode_select` is a note, a switched-on one is
    `'manual'` and points to the toolbar entry.

- 76ddf9c: `--gantt-bar-progress-end-radius` sets the corners of the end of the done part (and of the expected
  part): `0px` draws a straight edge inside a pill. Both parts are cut to the shape of the bar now, so a
  small progress no longer sticks out of the round start of a pill. For this the renderer writes
  `--gantt-bar-rest` on them, and `--gantt-bar-layout-radius` there is the radius of the whole bar; a
  stylesheet of your own that copies the bar rules copies the `clip-path` too.
- 78a33ce: "Remove dependency" in the menu of a link is red, as an action that takes something away: it is a
  `destructive` action now and has `data-destructive`. A destructive button stays red under the pointer
  too, where it used to take the hover look of any button. `--gantt-control-destructive-text-color`,
  `--gantt-control-destructive-background-color`, `--gantt-control-destructive-border-color`,
  `--gantt-control-destructive-hover-text-color` and `--gantt-control-destructive-hover-background-color`
  change that look.
- a18badf: The chevron of a group no longer shakes at the start edge of the view while the chart scrolls, and
  stands right at the edge, without the gap of 3 px. The browser holds it there with a scroll-driven
  animation; a browser without them (Firefox for now) keeps the old way, where the chevron can trail a
  fast scroll. For that the hit area and the chevron are now in a `foreignObject › div › svg` inside
  `g.gantt__toggle`, with the classes they had: a stylesheet of your own needs no rule for it, unless
  it selects them as children (`.gantt__toggle > .gantt__toggle-hit`).
- ca1e32f: Every visible part of the default look can be changed with a token. The default look is the same.

  - **New optional tokens** for type, header cells, today marker, grid lines, bars, group bars and
    milestones, handles, links, popover, buttons and the task list. The full table is in the README of
    `@ganttlane/dom`, section "Optional tokens". The stylesheet declares none of them: each is read with
    its default where it is used, so it can be set on the chart or on any element above it, and no
    existing token changes its name or its value.
  - **A centred header label stays in view.** With `--gantt-header-cell-justify: center` the name of a
    long month holds on to both edges of the chart, not only to the leading one, also while the start of
    the month is in view and its middle is not: up to two labels of a header row have `data-sticky` now.
  - **`data-group` on the bar of a task with children**, so a stylesheet can give groups their own
    look (`--gantt-group-bar-color` does it without one).
  - **The radius of a bar can be set in CSS** with `--gantt-bar-radius`. It replaces the
    `layout.barRadius` option and is capped at half the bar, so a large value makes pills. The renderer
    writes `--gantt-bar-layout-radius` and `--gantt-bar-max-radius` on each bar rectangle for this; a
    stylesheet of your own that copies the bar rules copies that `rx` / `ry` rule too. Row height and
    bar height stay options, because layout and pointer handling depend on them.

- 58009a2: **Breaking:** the first day of the week and the weekend now follow the `locale` option, and headers
  can show ISO week numbers.

  - `weekStartsOn`: a new option, `0` (Sunday) … `6` (Saturday) or `'locale'`, the default. With the
    default `locale: 'en'` **weeks now start on Sunday**, not on Monday. `'en-GB'`, `'uk'` or `'de'`
    keep Monday.
  - `calendar.weekends` also takes `'locale'`, which is now the default of the chart. Saturday and
    Sunday stay in most locales. In one with another weekend (`'he-IL'`, `'ar-EG'`) shading, working
    durations and the dates derived from a task's `duration` change. No task is rewritten.
  - A new `locale` can therefore change the calendar, which clears the undo history of an
    uncontrolled chart.
  - **To keep what the chart did before**, give the days:
    `weekStartsOn: 1, calendar: { weekends: [0, 6] }`.
  - `createWorkCalendar` and `createFloatingAdapter` have no locale and keep Saturday and Sunday, and
    Monday.
  - `getLocaleWeek(locale)` returns both days for your own code.
  - `formatIsoWeek` is a header format for a week row of a custom view mode.
  - The store of `createStore` has a new option, `defaultWeekends`, the weekend where
    `calendar.weekends` is not given.

### Patch Changes

- Updated dependencies [a82b6b7]
- Updated dependencies [e624388]
- Updated dependencies [4d88368]
- Updated dependencies [be6d16a]
- Updated dependencies [3663d1f]
- Updated dependencies [09c1779]
- Updated dependencies [7236f89]
- Updated dependencies [76ddf9c]
- Updated dependencies [78a33ce]
- Updated dependencies [a18badf]
- Updated dependencies [ca1e32f]
- Updated dependencies [58009a2]
  - @ganttlane/dom@0.8.0
  - @ganttlane/core@0.8.0

## 0.7.0

### Minor Changes

- 3a35f6f: A chevron on the bar of a group opens and shuts it, so a chart with no task list can do it.

  - **New `display.groupToggle`, on by default.** The bar of a task with children has a chevron, right
    while the group is shut and down while it is open. It sits inside the bar at its start (a bar
    narrower than 62 px and a milestone have it just before the bar) and, while the start of the bar is
    scrolled out of view, it stays at the edge of the view until the end of the bar takes it away. A
    label gives way to it: a label inside the bar is centred in what is left, a sticky one is held
    past it, and any other that scrolls under it is cut where it ends. `display: { groupToggle: false }`
    gives the old bars back, with no chevron, no `aria-expanded` and no keys. A chart that has groups
    and a stylesheet of its own: the chevron is `g.gantt__toggle` (`rect.gantt__toggle-hit` and
    `path.gantt__toggle-icon`, state in `data-open`), and a label under it is cut by
    `.gantt__bar-label[data-clipped] { clip-path: inset(0 0 0 var(--gantt-bar-label-clip, 0px)) view-box }`
    (with the rules for `data-stuck`, also `text.gantt__bar-label[data-clipped]`, which measures the
    cut from the box of the text): copy those rules and the `touch-action` selector of the shipped
    sheet, which now leaves the toggle out.
  - **Pointer.** A click on it calls `toggle(id)`, so `onExpandedChange`, `hierarchy.expandedKeys` (a
    controlled one decides, as for any change) and a task list beside the chart follow, and the undo
    history is not touched. It is no click on the task: nothing is selected, there is no `taskClick`,
    and two clicks are never a `taskDoubleClick`. No drag or link starts from it, it opens no tooltip,
    and a touch that starts on it scrolls (a tap toggles). The row that is toggled stays where it is.
    `TaskPart` has the new value `'toggle'`, so an exhaustive `switch` over it needs one more case.
  - **Keyboard.** With `keyboard.barFocus` the bar of a group says `aria-expanded`, and on the focused
    bar `+`, `=` and Right open the group and `-` and Left shut it (Right and Left only while
    `keyboard.edit` is off, when they would scroll; a key that changes nothing is left to the browser).
    The new state is read with the bar, so nothing is announced on top of it.

- de01e2d: Bar labels that do not fit their bars: reachable by the pointer, and placed by their real width.

  - A label drawn beside its bar (`data-placement="outside"`) acts as the bar for the pointer in two
    ways. Hovering it opens the task's tooltip as hovering the bar does (a `tooltip.trigger` of
    `'click'` opens it with a click), and clicking it selects or focuses the task as a click on the
    bar does, so a bar too small to aim at is reached by its name. No drag starts from it (a press and
    a move on it moves nothing and starts no link), its cursor is the pointer, and a touch that starts
    on it scrolls the chart. A label inside a bar still takes no pointer events, and a control in a
    custom label (`a`, `button`, `input`, an element with a `role` of button or link or a `tabindex`)
    keeps its own press. To let the pointer through outside labels too, set
    `.gantt__bar-label[data-placement='outside'] { pointer-events: none }`. A renderer of your own
    reports such a label as `{ kind: 'task', id, part: 'label' }`: `TaskPart` has the new value, so an
    exhaustive `switch` over it needs one more case.
  - `display.barLabel: 'auto'` places a custom label by its real width. A node returned by
    `renderBarLabel` (plain, or a `DisposableNode`, which `auto` used to put inside the bar whatever
    its width) is read once it is drawn, and again when what is in it changes size, so an avatar
    counts and a framework that renders later is waited for. Scrolling and zooming read nothing (a
    node as wide as its bar is read again when the bar resizes), the labels of one report are read
    together, and a label is never seen moving from one place to the other. A sheet that replaces
    `styles.css` copies `.gantt__bar-label-content[data-measure] { width: max-content }`; without it
    custom labels are placed by an estimate.
  - In React, a string or a number that `renderBarLabel` returns is text, measured at once, exactly as
    in vanilla; a React node is read after it has rendered.

### Patch Changes

- Updated dependencies [36eb4f3]
- Updated dependencies [3a35f6f]
- Updated dependencies [de01e2d]
- Updated dependencies [36eb4f3]
  - @ganttlane/core@0.7.0
  - @ganttlane/dom@0.7.0

## 0.6.0

### Minor Changes

- e97908a: `updateTask(id, update, { snap: true })` snaps a change from code like the drag it stands for:
  `start` alone (or both edges shifted by the same amount) with the move step, `end` alone with the
  resize step, edges that change by different amounts as two edge drags, and `progress` with the
  progress step. The snap mode, `keepDayPrecision` and `skipNonWorkingDays` apply as they do to a
  drag. A value off the granularity is then rounded by the snap, without a `misaligned` issue and
  without being refused by `alignInput: 'reject'`. The new type is `UpdateTaskOptions`. Without the
  option nothing changes.
- f568ac1: Zoom: `Ctrl` + wheel and pinch gestures, `zoomToFit`, and a scale that moves in zoom levels.

  New:

  - The `zoom` option: `strict`, `minBarWidth` (default `4`), `min`, `max`, and the gestures `wheel`
    and `pinch`, both off by default.
  - `zoomToFit(target?, { behavior })` shows all tasks, a list of ids or a range of dates.
  - `GanttSnapshot.zoom`, `BarGeometry.widened`, and the `data-widened` and `data-pinch` attributes.

  What changes in a chart you already have:

  - **The scale takes only zoom levels**, values at which each snap step is a whole number of pixels,
    or one pixel a whole number of steps (the whole days of a day task included). With a data step (`scheduling.granularity`) of an hour or
    finer, the `quarter-day` view is drawn at 168 px per day instead of 160, and `half-day` at 72
    instead of 80. With the default data step of a day they stay at 160 and 80.
  - **A `scheduling.snap` of your own can move other presets too.** With a snap of an hour, `day` is
    drawn at 48 px per day instead of 40 and `week` at 24 instead of 20; with a snap of a minute,
    `hour` at 720 instead of 960.
  - A `pxPerDay` of your own and the value given to `zoomTo` go to the nearest level. If your zoom
    buttons multiply the scale by less than 2, a step can round back to the level in use.
  - **A bar of a task that takes time is at least 4 px wide.** While it is drawn wider than its time
    it has no resize or progress handle; it still moves, and keyboard editing still changes its dates.
  - Bar edges are on whole pixels.
  - A custom renderer that passes its own core to `mountRenderer` needs `zoomTo` and
    `scrollTo` on it (`RendererCore`).

### Patch Changes

- Updated dependencies [da0663a]
- Updated dependencies [e97908a]
- Updated dependencies [f568ac1]
  - @ganttlane/core@0.6.0
  - @ganttlane/dom@0.6.0

## 0.5.0

### Minor Changes

- 4cb1652: Compound components and a hook that follows one task. Nothing changes for an app that uses
  `<Gantt>`, `useGantt`, `useGanttState(gantt, selector)` or `<TaskList gantt>`: they take the same
  props, give the same results, and an app that imports only `<Gantt>` ships no code of the new parts.

  - `<GanttRoot {...options}>` makes a chart (it takes the props of `<Gantt>`) and shares it with the
    components below it. It draws no element of its own, and the portals of the slots are inside it, so
    what `renderTooltip`, `renderLinkMenu` and `renderBarLabel` return sees its context.
  - `<GanttChart>` is the `div` the chart is drawn into, with the `id`, `className`, `style`, `aria-*`
    and `data-*` props of `<Gantt>`. A root has one; a second one is reported in development.
  - `useGanttContext()` is the chart of the root. `useGanttState(selector, isEqual?)` reads a slice of
    it, and `<TaskList>` takes it when it is given no `gantt`. They throw, with a message that names
    them, outside a root. A context cannot know the type of `task.data`: `GanttRoot` infers it from its
    props, below it you name it (`useGanttContext<MyData>()`).
  - `useGanttBar(id, gantt?)` follows one task: its record, `draft` (the dates and progress the chart
    shows while the bar is dragged, or a change of controlled data that is not applied yet),
    `isDragging`, `isSelected`, `isFocused` and `box`, where its bar is drawn in px from the corner of the
    chart's element, for a panel that goes with the bar. It renders again only when one of these changes.
  - Not components: the header, the grid, the bars and the links. The vanilla renderer draws them as
    one skeleton, so there is no `Gantt.Header` or `Gantt.Bars` to compose; style them with CSS.
  - The `TaskListProps.gantt` prop is now optional in the types.
  - A guide (Composing a chart in React), the `react-compound` example and the README of the package.

- 5d2b76a: Hotkeys for undo and redo. Off by default, so existing charts behave as they did: nothing listens for
  the keys unless you ask.

  - `keyboard.undo` (with `history`): Ctrl or Cmd + Z undoes the last action, Ctrl or Cmd + Shift + Z and
    Ctrl + Y redo it. The keys are heard only with the focus on a bar or on the chart's scrollable region,
    so an input, a `contenteditable` or a control of a slot keeps its own undo. They do nothing during a
    drag or while a change waits to be applied, and a key that has nothing to do (no `history`, nothing to
    undo) stays with the browser. A Latin letter is read from the typed character; on a layout that types
    a letter of another script (Cyrillic, Greek) the physical Z and Y keys are used. The `keyboard` prop
    of `<Gantt>` and `useGantt` takes it too.
  - With `keyboard.announce`, or `keyboard.edit` with `barFocus`, the live region says the result: two new
    `strings`, `undone` and `redone`, functions of the first changed task's description and the locale.
    A custom `strings` object that lists every key (a full translation) should add them; one that is
    merged over the defaults needs nothing.

### Patch Changes

- Updated dependencies [39f5a3f]
- Updated dependencies [5d2b76a]
  - @ganttlane/dom@0.5.0
  - @ganttlane/core@0.5.0

## 0.4.0

### Minor Changes

- a89096f: Keyboard editing, a live region and bars that tell what they are. The new options are off by default,
  so existing charts behave as they did, apart from three things: the name of a bar that takes the focus
  is longer, a context menu on a press cancels the gesture, and `RendererCore` (what `mountRenderer`
  takes), `Gantt` and the full `GanttStrings` object have new members (`nudge`, `taskChanged`,
  `notChanged`, `selection`), which a custom core or a complete set of strings of your own has to add.

  - `keyboard.edit` (with `keyboard.barFocus`): Left and Right move the focused task one snap step
    earlier and later, Shift with them moves its end, and Alt and Shift its start. Each press is a
    whole change with the permissions, the before-hooks and the propagation of the same drag, reported
    as one `onTasksChange` with the reason `move`, `resize-start` or `resize-end`. A task that cannot be
    edited that way leaves the key to the chart, which scrolls.
  - `nudge(id, gesture, direction)` on the core, the chart and the React handle: the same step from
    code, for buttons of your own.
  - `keyboard.announce`, and `keyboard.edit` with `barFocus`: a hidden live region (`div.gantt__live`,
    `role="status"`) says the result of a keyboard change (the task, its new dates, working days, how
    many other tasks it moved); `announce` also says when the selection changes other than by a press
    on a bar. New strings: `taskChanged`, `notChanged` and `selection`.
  - A bar that takes the focus is named with its dates, progress and working days, as its tooltip
    describes the task (`Design, Mar 3, 2026 – Mar 7, 2026, 80% done · 4 working days`), in the chart's
    `locale` and `strings`.
  - `focusTask(undefined)` takes the focus from a bar to the chart, and a window that loses the focus
    keeps the bar as the focused task.
  - A context menu cancels the gesture it came from. Safari on macOS opens one on Ctrl + click and
    sends no release, so the bar was dragged with the button up once the menu closed.
  - The task list: `cellNavigation` walks it cell by cell, as a treegrid does.
  - Tests: axe over the chart and the list in Chromium, Firefox and WebKit on both renderers, and the
    contrast of the default themes pinned by their tokens.

- d775ddd: Moving from frappe-gantt, and checking your data. Nothing changes in the production build of
  `createGanttCore`, and the main entry of the production build is as large as it was.

  - `@ganttlane/core/migrate` exports `fromFrappeGanttOptions(options)`: it turns the options of
    frappe-gantt into options of ganttlane and reports what it could not turn. Every key is either in
    the result or in `unmapped`, with a reason (`'manual'`, `'unsupported'`, `'removed'` or `'unknown'`);
    `notes` mark what was converted but behaves differently (`padding`, `column_width`). Tasks and event
    handlers are not converted.
  - `@ganttlane/core/schema` exports `TaskSchema` and `LinkSchema`, the valibot schemas the core checks
    its input with, to validate data from an API and to extend a task with your own payload:
    `v.object({ ...TaskSchema.entries, data: MyDataSchema })`.
  - The development build (export condition `development`, which Vite and webpack pick in dev mode)
    reports a top-level option key the core does not know as an `unknown-option` warning in
    `getIssues().options` and `onIssues`, and for a name from frappe-gantt it says where the option lives
    now (`bar_height` is `layout.barHeight`). The key is ignored as before. The production build does not
    look for unknown keys and does not carry the hints. A test of yours that runs with the `development`
    condition and expects `getIssues().options` to be empty will see the warning for a key the core does
    not know. The development build is about 0.9 kB larger.

### Patch Changes

- Updated dependencies [a89096f]
- Updated dependencies [d775ddd]
  - @ganttlane/core@0.4.0
  - @ganttlane/dom@0.4.0

## 0.3.0

### Minor Changes

- d187916: Selecting several tasks by click, and keyboard focus on the bars. Both are off by default, so existing
  charts behave as they did.

  - `selection.multiple`: with `selection.onClick`, Ctrl or Cmd + click adds a task or takes it out. A
    plain click still selects one task, a drag never changes the selection, and with the modifier a click
    on an empty part clears nothing. A task list follows it too, on a click and on Enter or Space with
    the modifier, and says `aria-multiselectable`.
  - `keyboard.barFocus`: a roving tabindex on the bars, with one tab stop for all of them. Up, Down, Home,
    End, Page Up and Page Down walk the bars, and Enter and Space are a click (`taskClick` and the
    selection follow). Left and Right stay the scroller's. The ring is an outline beside the stroke of a
    selected, invalid or conflicting bar, and shows from the keyboard only. A bar then has
    `role="button"`, its task's name as `aria-label`, and `aria-pressed` where a click selects it. The
    focused bar stays in the document when it scrolls away and keeps the focus when rows are sorted, and
    one that goes away with its row hands the focus to the tab stop.
  - `gantt.focusBar(id)` moves the browser's focus to a bar and scrolls to it.
  - `focusTask`, `snapshot.focusedTask` and `onFocusChange` now mean the task's row or bar. A task list
    and focusable bars share one focused task, and the surface that holds the browser's focus keeps it.
    `focusTask(undefined)` does not take the focus from a bar, which is the focused task again at the
    next draw.
  - `getAppearance()` has `multiSelect`, and `core.send` takes a `ClickInput`, a click that no pointer
    made.
  - `@ganttlane/dom/facade`'s `MERGED_OPTION_GROUPS` now lists `selection`, which `setOptions` already
    merged, and `keyboard`. In React, a field taken off the `selection` prop now returns to its default
    instead of keeping its value.

### Patch Changes

- 4783ebc: A focused row of the task list keeps the focus when rows are sorted. In Chromium a sort moves the row's
  node, which takes the browser's focus from it: the vanilla list lost the focus to the page, and in both
  lists `onFocusChange` heard a `null`. Now the same row keeps the focus, `focusedTask` does not change, and
  no `null` is heard.
- Updated dependencies [d187916]
- Updated dependencies [4783ebc]
  - @ganttlane/core@0.3.0
  - @ganttlane/dom@0.3.0

## 0.2.0

### Minor Changes

- c518480: A built-in task list beside the chart: `createTaskList` from the new subpath
  `@ganttlane/dom/task-list`, and `<TaskList>` from `@ganttlane/react`. It has columns, expand toggles,
  a splitter and the keyboard (`role="treegrid"`), draws only the rows the chart draws, and keeps the
  expanded rows, the selection, the hover, the focus, the vertical position, the theme and the sizes in
  sync with the chart. With `layout.height: 'auto'` one box scrolls both and they cannot differ; with a
  fixed or filling height each has its own scroller, and the list can be a frame behind during a fast
  fling. Existing charts look as they did: `--gantt-row-hover-color` is `transparent` unless a task
  list is attached, `display.rowHover` is on or you set the token yourself.

  The public API it is built on, all usable on its own:

  - `scrollTo({ left, top, behavior })`, and `align` / `alignY` of `scrollToTask` also take `'nearest'`
    and `false`.
  - `getRows()` with `onRowsChange`, `getRowWindow()`, `getLayoutMetrics()`, and on `Gantt`
    `getAppearance()` with `on('appearanceChange')`.
  - `toggle(id)`, and `onExpandedChange` gets the expanded parents as a list in a new second argument.
  - `setHoveredRow(id)` with `onRowHoverChange` and `snapshot.hoveredRow`; `.gantt__row` gets
    `data-hovered` and `data-focused`.
  - `focusTask(id)` with `onFocusChange` and `snapshot.focusedTask`.
  - `selection: { onClick, clearOnEmptyClick }`, both off by default.
  - `display.rowHover`, the tokens `--gantt-row-hover-color`, `--gantt-row-highlight-color` and
    `--gantt-row-selected-color`, and the class `gantt-scope`, which gives anything beside a chart the
    `--gantt-*` tokens.

### Patch Changes

- Updated dependencies [c518480]
  - @ganttlane/core@0.2.0
  - @ganttlane/dom@0.2.0

## 0.1.0

### Minor Changes

- 479dbd5: First public release.

  - `@ganttlane/core`: headless gantt core with floating wall-clock time, a work calendar (weekends,
    holidays, exceptions), a linear time scale with seven view-mode presets, data granularity and
    alignment, link types with lag, propagation and conflicts, hierarchy, edit sessions with
    Save / Cancel, undo / redo, issues instead of exceptions, and `patchTasks` for controlled data.
  - `@ganttlane/dom`: `createGantt` with the vanilla DOM renderer: bars, links, header and grid,
    pointer editing (move, resize, progress, links), tooltips and the link menu, scrolling with an
    optional infinite timeline, a default theme of `--gantt-*` custom properties and an unstyled
    contract.
  - `@ganttlane/react`: `<Gantt>`, `useGantt` and `useGanttState` over the vanilla renderer, with
    controlled and uncontrolled props, slots for the tooltip, the link menu and bar labels, a
    `ref` handle, StrictMode, SSR and React 18.3 / 19 support.

### Patch Changes

- Updated dependencies [479dbd5]
  - @ganttlane/core@0.1.0
  - @ganttlane/dom@0.1.0
