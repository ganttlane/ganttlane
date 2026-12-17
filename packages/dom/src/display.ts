import type { CalendarDay, DateInput, HeaderRowSpec, Task, TaskId } from '@ganttlane/core';

import type {
  ContextMenuOptions,
  HighlightTooltipOptions,
  LinkMenuOptions,
  TooltipOptions,
} from './layers/popover/types';
import { type DisposableNode, type GanttClassNames, resolveClassNames } from './shared';
import type { MarkerInput } from './shared/markers';

/** Which grid lines the body draws. */
export type GridLinesOption = 'none' | 'vertical' | 'horizontal' | 'both';

/** How non-working days are shown: a fill, a striped pattern, or not at all. */
export type NonWorkingDaysOption = 'fill' | 'stripes' | false;

/** Zebra stripes of the rows: by row, by group (a parent with its children), or off. */
export type RowStripesOption = 'row' | 'group' | false;

/** Where a bar's label goes: `auto` puts it inside when it fits, else outside. */
export type BarLabelOption = 'auto' | 'inside' | 'outside' | 'none';

/**
 * A visual highlight of days: it has no effect on scheduling. Days come from `dates`,
 * a `range` (both ends inclusive) or a `match` predicate, in any combination.
 */
export interface HighlightInput {
  /** Stable id, used as the key of the highlight's nodes and in `data-highlight`. */
  readonly id: string;
  /** Single days. */
  readonly dates?: readonly DateInput[] | undefined;
  /** A run of days, both ends inclusive. */
  readonly range?: { readonly start: DateInput; readonly end: DateInput } | undefined;
  /** Days the predicate accepts. */
  readonly match?: ((day: CalendarDay) => boolean) | undefined;
  /** Text shown for a highlighted day (tooltip): a string, or one per day. */
  readonly label?: string | ((day: CalendarDay) => string) | undefined;
  /** Extra class on the highlight's nodes. */
  readonly className?: string | undefined;
  /** Colour, set as `--gantt-highlight-color` on the highlight's nodes. */
  readonly color?: string | undefined;
}

export type { MarkerInput } from './shared/markers';

/**
 * What {@link BarLabelRenderer} is told about the bar it labels.
 *
 * @typeParam TData - Type of `task.data`.
 */
export interface BarLabelContext<TData = unknown> {
  /** Task id. */
  readonly id: TaskId;
  /** Task name. */
  readonly name: string;
  /** The caller's task, as given. */
  readonly task: Task<TData>;
  /** Progress in percent, `0` … `100`. */
  readonly progress: number;
}

/**
 * Custom bar label content: a node, a {@link DisposableNode} (a node that is told
 * when the bar is done with it), or a string (inserted as text, never parsed). `null` /
 * `undefined` falls back to the task name. For `auto` placement a plain node's width is that of
 * its text when the renderer returns; a `DisposableNode`'s width is unknown and counts as 0, so it
 * goes inside the bar (unless the bar is narrower than twice the label padding).
 *
 * @typeParam TData - Type of `task.data`.
 */
export type BarLabelRenderer<TData = unknown> = (
  context: BarLabelContext<TData>,
) => Node | DisposableNode | string | null | undefined;

/**
 * What {@link BarRenderer} is told about the bar it draws.
 *
 * **What asks again.** The renderer is asked again for a bar when `task`, `progress`, `isSelected` or
 * `isDragging` changes (and for every bar when the function is another one). `width` and `height` are
 * the size of the bar when it was asked: a resize and a zoom ask nothing, they change the box the
 * content is in. Size the content with CSS (`width: 100%`, flex, container queries).
 *
 * The same states, and the ones that are not here (hovered, locked, invalid, in conflict, a
 * group), are `data-*` attributes of the bar's group, for CSS that asks the renderer nothing:
 * `.gantt__bar[data-hovered] .my-bar { … }`.
 *
 * @typeParam TData - Type of `task.data`.
 */
export interface BarContext<TData = unknown> {
  /** Task id. */
  readonly id: TaskId;
  /** Task name. */
  readonly name: string;
  /** The caller's task, as given. */
  readonly task: Task<TData>;
  /**
   * Progress in percent, `0` … `100`; the previewed one while it is dragged, and while an edge is:
   * what is done of a task stays done, so its share changes with the duration, a snapped step at a
   * time.
   */
  readonly progress: number;
  /** The width of the bar in px when the renderer was asked; it is not asked again for a new one. */
  readonly width: number;
  /** The height of the bar in px when the renderer was asked, see {@link BarContext.width}. */
  readonly height: number;
  /** Whether the task is selected. */
  readonly isSelected: boolean;
  /** Whether the bar is being moved or resized, or its progress dragged. */
  readonly isDragging: boolean;
}

/**
 * Custom content for a whole bar: a node, a {@link DisposableNode} (a node that is told when the
 * bar is done with it), or `null` / `undefined` for the chart's own bar, so that some tasks may have
 * a bar of yours and the rest not.
 *
 * @typeParam TData - Type of `task.data`.
 */
export type BarRenderer<TData = unknown> = (
  context: BarContext<TData>,
) => Node | DisposableNode | null | undefined;

/** What {@link HeaderCellRenderer} is told about the header cell it fills. */
export interface HeaderCellContext {
  /** The header row of the cell, `0` for the top one. */
  readonly row: number;
  /** The unit of that row (`'month'`, `'day'`, …). */
  readonly unit: HeaderRowSpec['unit'];
  /** First moment of the cell. */
  readonly start: Date;
  /** First moment after the cell. */
  readonly end: Date;
  /** The text the chart has for the cell, in its locale. */
  readonly label: string;
}

/**
 * Custom content for a header cell, in place of its label: a string (inserted as text, never
 * parsed), a node, a {@link DisposableNode}, or `null` / `undefined` for the chart's own label.
 */
export type HeaderCellRenderer = (
  context: HeaderCellContext,
) => Node | DisposableNode | string | null | undefined;

/**
 * Display options of the renderer (`display` plus the visual extras).
 * `createGantt` takes the plain ones under `display` and lifts `highlightDays`, `tooltip`,
 * `linkMenu`, `contextMenu` and `highlightTooltip` to its top-level options (`highlights`,
 * `tooltip`, `linkMenu`, `contextMenu`, `highlightTooltip`).
 *
 * @typeParam TData - Type of `task.data`.
 */
export interface DisplayOptions<TData = unknown> {
  /** Grid lines. Default `'both'`. */
  readonly gridLines?: GridLinesOption | undefined;
  /** The today line and marker. Default `true`. */
  readonly today?: boolean | undefined;
  /** Non-working days. Default `'fill'`. */
  readonly nonWorkingDays?: NonWorkingDaysOption | undefined;
  /** Whether {@link highlightDays} are drawn. Default `true`. */
  readonly highlights?: boolean | undefined;
  /** Highlighted days. Default none. */
  readonly highlightDays?: readonly HighlightInput[] | undefined;
  /** Vertical lines at dates, with labels. Default none. `createGantt` takes it as `markers`. */
  readonly markers?: readonly MarkerInput[] | undefined;
  /** Row stripes. Default `false`. */
  readonly rowStripes?: RowStripesOption | undefined;
  /**
   * Lights the row under the pointer with the theme's colour (`--gantt-row-highlight-color`), by
   * turning on `--gantt-row-hover-color`, which is otherwise `transparent`. Default `false`; a task
   * list attached to the chart turns it on.
   */
  readonly rowHover?: boolean | undefined;
  /**
   * Whether bars take the keyboard focus (a roving tabindex). Default `true`. `createGantt` takes
   * it as `keyboard.barFocus`.
   */
  readonly barFocus?: boolean | undefined;
  /**
   * Whether the arrow keys edit the bar that has the focus (`bar focus` on). Default `false`.
   * `createGantt` takes it as `keyboard.edit`.
   */
  readonly keyEdit?: boolean | undefined;
  /**
   * Whether the chart says what happens in a live region. Default `false`; keyboard editing says it
   * whatever this is. `createGantt` takes it as `keyboard.announce`.
   */
  readonly announce?: boolean | undefined;
  /**
   * Whether Ctrl or Cmd + Z undoes and Ctrl or Cmd + Shift + Z, Ctrl + Y redo, while the focus is
   * on the chart or a bar. Default `false`. `createGantt` takes it as `keyboard.undo`.
   */
  readonly keyUndo?: boolean | undefined;
  /**
   * Whether a click on a bar selects it, so that a bar can say it is pressed and the context menu
   * selects its task. Default `true`, like the core's.
   * `createGantt` takes it from `selection.onClick`.
   */
  readonly clickSelects?: boolean | undefined;
  /** Whether Ctrl or Cmd adds to the selection. Default `false`. From `selection.multiple`. */
  readonly multiSelect?: boolean | undefined;
  /**
   * Whether Ctrl + wheel, and so a pinch on a trackpad, zooms. Default `false`. `createGantt` takes
   * it as `zoom.wheel`.
   */
  readonly zoomWheel?: boolean | undefined;
  /** Whether a pinch on a touch screen zooms. Default `false`. From `zoom.pinch`. */
  readonly zoomPinch?: boolean | undefined;
  /**
   * The lowest px per day a zoom gesture goes to; default a tenth of the view mode's scale. From
   * `zoom.min`, which the core applies to every scale.
   */
  readonly zoomMin?: number | undefined;
  /** The highest, default ten times the view mode's scale. From `zoom.max`. */
  readonly zoomMax?: number | undefined;
  /** Bar labels. Default `'auto'`. */
  readonly barLabel?: BarLabelOption | undefined;
  /** Custom bar label content. Default the task name. */
  readonly renderBarLabel?: BarLabelRenderer<TData> | undefined;
  /**
   * Content of yours for a whole bar, in place of the drawn track, progress and expected progress.
   * Default the chart's own bar, which is also what a task gets when the function returns `null`,
   * `undefined` or throws (the error is reported).
   *
   * **Box.** The content fills the box of the bar, exactly its width by its height, is cut to its
   * rounded shape, and follows it through a drag, a resize and a zoom without being asked for again
   * (see {@link BarContext}).
   *
   * **What stays the chart's.** The bar's group with its `data-*` attributes and focus, the outline
   * of a state (hovered, selected, invalid, in conflict), the handles, the toggle of a group, the
   * links, the tooltip and every gesture. The content is not in the way of the pointer; only a
   * control in it (a `button`, a link, an `input`, …) keeps its own press.
   *
   * **Label.** A label `barLabel` puts inside the bar is not shown over your content; one it puts
   * beside the bar is, so with `'auto'` a bar too narrow for its name has the name beside it.
   *
   * **Every kind of bar is asked for:** a group, a milestone (`task.type`, a square box), a
   * bar widened to be seen, an invalid task and one in conflict. Return `null` for those the chart
   * should draw.
   */
  readonly renderBar?: BarRenderer<TData> | undefined;
  /**
   * Content of yours for a header cell, in place of its label. Default the chart's own label, which
   * is also what a cell gets when the function returns `null`, `undefined` or throws (the error is
   * reported). It is asked for when a cell is made and when its unit, dates or label change, not
   * when the chart scrolls over it. The content is in the label's element, so it is held in view
   * as the label of a long cell is (`data-sticky`), and the cell keeps its `data-*` attributes.
   */
  readonly renderHeaderCell?: HeaderCellRenderer | undefined;
  /** Highlight a hovered bar's range in the last row of the header. Default `true`. */
  readonly headerRangeHighlight?: boolean | undefined;
  /** Largest corner radius of link routes, in px. Default `5`. */
  readonly linkCurveRadius?: number | undefined;
  /**
   * Bar labels that stay in view while scrolling sideways. Default `false`. A label inside its bar
   * is held at the start edge of the view while the bar is partly scrolled out there, until the
   * end of the bar takes it away. A label outside its bar, one wider than its bar and a
   * milestone's scroll with the chart, as does a custom label that is not one element. The
   * stylesheet does the holding.
   */
  readonly stickyBarLabels?: boolean | undefined;
  /**
   * A chevron on the bar of a group (a task with children) that opens or shuts the group, so that
   * a chart without a task list can open one group and not all of them. Default `true`. It is
   * drawn inside the bar at its start, past the resize zone, 22 px wide and as tall as the bar; a
   * bar narrower than 46 px has it just before the bar. While the start of the bar is scrolled
   * out of view the chevron is held at the edge of the view, until the end of the bar takes it
   * away. A click on it opens or shuts the group (`GanttCore.toggle`, so a task list and
   * `expandedKeys` follow) and is no click on the task: it selects nothing, starts no drag or
   * link and opens no tooltip. With `keyboard.barFocus` the bar of a group says
   * `aria-expanded`, and Right opens and Left shuts the group while the arrows do not edit
   * (`keyboard.edit`); `+`, `-` and `=` do it always. A group row without a bar (no dates) has no
   * chevron, and a milestone has it just before its bar. Off, a group's bar is as any other.
   */
  readonly groupToggle?: boolean | undefined;
  /**
   * Where each task should be by now. Default `false`. A lighter band under the done part shows
   * the share of the task's time that has passed, counted as progress is (working or calendar
   * time, `durationMode`) and in whole steps of `scheduling.granularity`, so today counts once it
   * is over. The tooltip and the name of a focused bar say it
   * (`strings.expectedProgress`). Milestones show none.
   */
  readonly expectedProgress?: boolean | undefined;
  /**
   * A button over the chart while no bar of the rows in view is in the visible range: it sits on
   * the side the nearest of them is on, points there, and scrolls to it (`scroll.behavior`, at
   * once under `prefers-reduced-motion`). Default `true`; `false` draws none. Its text is
   * `strings.backToTasks`.
   */
  readonly backToTasks?: boolean | undefined;

  /**
   * Classes of yours for the parts of the chart, by part ({@link GanttClassNames}), added to the
   * library's. Merged part by part over the ones set before. Default none. `createGantt` takes it
   * as `classNames`.
   */
  readonly classNames?: GanttClassNames | undefined;

  // ---- popovers. Each is a group taken as a whole: `setDisplay` replaces it,
  // and the popover layer applies the defaults of its fields when it reads them. ----

  /** The task tooltip: trigger, cursor following, content. */
  readonly tooltip?: TooltipOptions<TData> | undefined;
  /** The menu a click on a link opens. */
  readonly linkMenu?: LinkMenuOptions<TData> | undefined;
  /** The menu of a task's bar: right click, long press, the ContextMenu key. */
  readonly contextMenu?: ContextMenuOptions<TData> | undefined;
  /** The tooltip of highlighted and holiday days. */
  readonly highlightTooltip?: HighlightTooltipOptions | undefined;
}

/** The display options of the popover groups, which `createGantt` lifts to its top level. */
export type GroupKey = 'tooltip' | 'linkMenu' | 'contextMenu' | 'highlightTooltip';

/** The display options that are plain values, which `createGantt` takes under `display`. */
export type PlainDisplayKey = Exclude<
  keyof DisplayOptions,
  | GroupKey
  | 'classNames'
  | 'highlightDays'
  | 'markers'
  | 'barFocus'
  | 'keyEdit'
  | 'announce'
  | 'keyUndo'
  | 'clickSelects'
  | 'multiSelect'
  | 'zoomWheel'
  | 'zoomPinch'
  | 'zoomMin'
  | 'zoomMax'
>;

/** {@link DisplayOptions} with every default applied. Frozen. */
export interface ResolvedDisplay {
  readonly gridLines: GridLinesOption;
  readonly today: boolean;
  readonly nonWorkingDays: NonWorkingDaysOption;
  readonly highlights: boolean;
  readonly highlightDays: readonly HighlightInput[];
  readonly markers: readonly MarkerInput[];
  readonly rowStripes: RowStripesOption;
  readonly rowHover: boolean;
  readonly barFocus: boolean;
  readonly keyEdit: boolean;
  readonly announce: boolean;
  readonly keyUndo: boolean;
  readonly clickSelects: boolean;
  readonly multiSelect: boolean;
  readonly zoomWheel: boolean;
  readonly zoomPinch: boolean;
  readonly zoomMin: number | undefined;
  readonly zoomMax: number | undefined;
  readonly barLabel: BarLabelOption;
  readonly renderBarLabel: BarLabelRenderer | undefined;
  readonly renderBar: BarRenderer | undefined;
  readonly renderHeaderCell: HeaderCellRenderer | undefined;
  readonly headerRangeHighlight: boolean;
  readonly linkCurveRadius: number;
  readonly stickyBarLabels: boolean;
  readonly groupToggle: boolean;
  readonly expectedProgress: boolean;
  readonly backToTasks: boolean;
  readonly classNames: GanttClassNames;
  readonly tooltip: TooltipOptions;
  readonly linkMenu: LinkMenuOptions;
  readonly contextMenu: ContextMenuOptions;
  readonly highlightTooltip: HighlightTooltipOptions;
}

/** The display defaults. */
export const DISPLAY_DEFAULTS: ResolvedDisplay = Object.freeze({
  gridLines: 'both',
  today: true,
  nonWorkingDays: 'fill',
  highlights: true,
  highlightDays: Object.freeze([]),
  markers: Object.freeze([]),
  rowStripes: false,
  rowHover: false,
  barFocus: true,
  keyEdit: false,
  announce: false,
  keyUndo: false,
  clickSelects: true,
  multiSelect: false,
  zoomWheel: false,
  zoomPinch: false,
  zoomMin: undefined,
  zoomMax: undefined,
  barLabel: 'auto',
  renderBarLabel: undefined,
  renderBar: undefined,
  renderHeaderCell: undefined,
  headerRangeHighlight: true,
  linkCurveRadius: 5,
  stickyBarLabels: false,
  groupToggle: true,
  expectedProgress: false,
  backToTasks: true,
  classNames: Object.freeze({}),
  tooltip: Object.freeze({}),
  linkMenu: Object.freeze({}),
  contextMenu: Object.freeze({}),
  highlightTooltip: Object.freeze({}),
});

/**
 * What an option accepts: the test a value passes, and the plain value that replaces one that
 * fails and is suggested in its issue (`undefined`: none to suggest).
 */
export type Rule = readonly [valid: (value: unknown) => boolean, fallback?: unknown];

/** A rule for a fixed set of values; the first is the default. */
const oneOf = (...values: readonly unknown[]): Rule => [
  (value) => values.includes(value),
  values[0],
];
/** A rule for a boolean whose default is `fallback`. */
export const flag = (fallback: boolean): Rule => [(value) => typeof value === 'boolean', fallback];
/** A rule for a function. */
export const func: Rule = [(value) => typeof value === 'function'];
/** A rule for a finite number, 0 or more, whose default is `fallback`. */
const size = (fallback?: number): Rule => [
  (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0,
  fallback,
];
const object: Rule = [(value) => typeof value === 'object' && value !== null];

const D = DISPLAY_DEFAULTS;

/**
 * What each plain display option accepts; anything else is replaced by the option's default
 * (`DISPLAY_DEFAULTS`), which `createGantt` suggests in its issue.
 */
export const DISPLAY_RULES: Readonly<Record<PlainDisplayKey, Rule>> = {
  gridLines: oneOf(D.gridLines, 'none', 'vertical', 'horizontal'),
  today: flag(D.today),
  nonWorkingDays: oneOf(D.nonWorkingDays, 'stripes', false),
  highlights: flag(D.highlights),
  rowStripes: oneOf(D.rowStripes, 'row', 'group'),
  rowHover: flag(D.rowHover),
  barLabel: oneOf(D.barLabel, 'inside', 'outside', 'none'),
  renderBarLabel: func,
  renderBar: func,
  renderHeaderCell: func,
  headerRangeHighlight: flag(D.headerRangeHighlight),
  linkCurveRadius: size(D.linkCurveRadius),
  stickyBarLabels: flag(D.stickyBarLabels),
  groupToggle: flag(D.groupToggle),
  expectedProgress: flag(D.expectedProgress),
  backToTasks: flag(D.backToTasks),
};

/** The fields of the three popover groups, with the rule of each. */
export const GROUP_RULES: Readonly<Record<GroupKey, Readonly<Record<string, Rule>>>> = {
  tooltip: {
    trigger: oneOf('hover', 'click', 'focus', 'none'),
    followCursor: flag(false),
    showWhileDragging: flag(true),
    render: func,
    delay: size(150),
    placement: oneOf('top', 'bottom'),
  },
  linkMenu: { render: func, onRemove: func },
  contextMenu: { render: func },
  highlightTooltip: { followCursor: flag(false) },
};

/** Every display option with its rule: the plain ones and the four that are lists or groups. */
const ALL_RULES: { readonly [K in keyof ResolvedDisplay]: Rule } = {
  ...DISPLAY_RULES,
  barFocus: flag(D.barFocus),
  keyEdit: flag(D.keyEdit),
  announce: flag(D.announce),
  keyUndo: flag(D.keyUndo),
  clickSelects: flag(D.clickSelects),
  multiSelect: flag(D.multiSelect),
  zoomWheel: flag(D.zoomWheel),
  zoomPinch: flag(D.zoomPinch),
  // The core checks the limits and reports what is unusable.
  zoomMin: size(),
  zoomMax: size(),
  highlightDays: [Array.isArray],
  markers: [Array.isArray],
  classNames: object,
  tooltip: object,
  linkMenu: object,
  contextMenu: object,
  highlightTooltip: object,
};

/**
 * Resolves display options: every field merged over `base`, an unusable value replaced by its
 * default (`createGantt` reports those as issues). Returns `base` itself when nothing
 * changes, so layers can compare `context.display` by identity.
 *
 * @param patch - New values; a field left out keeps its value in `base`.
 * @param base - The current display. Default {@link DISPLAY_DEFAULTS}.
 * @returns The resolved display.
 */
export function resolveDisplay(
  patch: DisplayOptions | undefined,
  base: ResolvedDisplay = DISPLAY_DEFAULTS,
): ResolvedDisplay {
  if (patch === undefined) return base;
  const next: { -readonly [K in keyof ResolvedDisplay]: ResolvedDisplay[K] } = { ...base };
  let changed = false;
  for (const key of Object.keys(ALL_RULES) as (keyof ResolvedDisplay)[]) {
    if (!(key in patch)) continue;
    const value: unknown = patch[key];
    const used = (
      key === 'classNames'
        ? resolveClassNames(value, base.classNames)
        : ALL_RULES[key][0](value)
          ? value
          : D[key]
    ) as never;
    if (used === base[key]) continue;
    next[key] = used;
    changed = true;
  }
  return changed ? Object.freeze(next) : base;
}
