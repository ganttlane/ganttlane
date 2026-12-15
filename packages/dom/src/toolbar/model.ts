/**
 * What the two toolbars share (`createToolbar` and the `Toolbar` of `@ganttlane/react`): what they
 * show, what a press does and where the arrow keys go. Public API of the chart only.
 */

import { VIEW_MODE_PRESETS, type ViewMode } from '@ganttlane/core';

import type { Gantt, GanttAppearance } from '../create-gantt';
import { withClass } from '../shared/class-name';
import type { ThemeOption } from '../skeleton';

/** A control of the toolbar. */
export type ToolbarItem = 'today' | 'viewMode' | 'zoomOut' | 'zoomIn' | 'zoomToFit';

/**
 * A part of a toolbar: the library's class of its element without `gantt-toolbar__`. `root` is the
 * toolbar itself, `group` the box of the two zoom buttons.
 */
export type ToolbarPart = 'root' | 'group' | 'button' | 'select';

/**
 * Classes of yours for the parts of a toolbar, by part: one name or several, separated by spaces.
 * They are added to the library's own.
 */
export type ToolbarClassNames = Readonly<Partial<Record<ToolbarPart, string | undefined>>>;

/**
 * The class of a part of a toolbar, the same in both renderers: the library's, then yours.
 *
 * @param part - The part.
 * @param names - The `classNames` option.
 * @returns The class attribute.
 */
export const toolbarClass = (part: ToolbarPart, names: ToolbarClassNames | undefined): string =>
  withClass(
    part === 'root' ? 'gantt-toolbar gantt-scope' : `gantt-toolbar__${part}`,
    names?.[part],
  );

/** The options both toolbars take. */
export interface ToolbarSharedOptions {
  /**
   * The controls, in this order; default all five: `['today', 'viewMode', 'zoomOut', 'zoomIn',
   * 'zoomToFit']`.
   */
  readonly items?: readonly ToolbarItem[] | undefined;
  /** Ids of the view modes the switcher offers, in this order; default all the chart has. */
  readonly viewModes?: readonly string[] | undefined;
  /** `data-theme` of the toolbar; default the chart's. */
  readonly theme?: ThemeOption | undefined;
  /** Classes of yours for its parts, see {@link ToolbarClassNames}; a map replaces the one before. */
  readonly classNames?: ToolbarClassNames | undefined;
}

/**
 * What a toolbar needs of a chart. A `Gantt` has it.
 *
 * @typeParam TData - Type of `task.data`.
 */
export type ToolbarHost<TData = unknown> = Pick<
  Gantt<TData>,
  | 'core'
  | 'on'
  | 'getAppearance'
  | 'setViewMode'
  | 'zoomIn'
  | 'zoomOut'
  | 'canZoomIn'
  | 'canZoomOut'
  | 'zoomToFit'
  | 'scrollToToday'
>;

/** One choice of the view mode switcher. */
export interface ToolbarViewMode {
  readonly id: string;
  readonly label: string;
}

const ITEMS: readonly ToolbarItem[] = ['today', 'viewMode', 'zoomOut', 'zoomIn', 'zoomToFit'];

/** The controls to draw: the known ones of `items`, each once. */
export function toolbarItems(items: readonly ToolbarItem[] | undefined): readonly ToolbarItem[] {
  return items === undefined ? ITEMS : [...new Set(items)].filter((item) => ITEMS.includes(item));
}

const isZoom = (item: ToolbarItem | undefined): boolean => item === 'zoomIn' || item === 'zoomOut';

/**
 * The controls in the boxes they are drawn in: the two zoom buttons, when they follow each other,
 * share one, so that a toolbar that wraps never parts them.
 */
export function toolbarGroups(items: readonly ToolbarItem[]): readonly (readonly ToolbarItem[])[] {
  const groups: ToolbarItem[][] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last?.length === 1 && isZoom(item) && isZoom(last[0])) last.push(item);
    else groups.push([item]);
  }
  return groups;
}

/** The string that names a view mode of a preset's id. */
const NAMES: Readonly<Record<string, keyof GanttAppearance['strings']>> = {
  hour: 'hour',
  'quarter-day': 'quarterDay',
  'half-day': 'halfDay',
  day: 'day',
  week: 'week',
  month: 'month',
  quarter: 'quarter',
  year: 'year',
};

/**
 * What a view mode is called: a `label` of your own, else the chart's string for its id, else the
 * `label` of the mode, else the id.
 */
function nameOf(mode: ViewMode, strings: GanttAppearance['strings']): string {
  const preset = VIEW_MODE_PRESETS.find((each) => each.id === mode.id);
  if (mode.label !== undefined && mode.label !== preset?.label) return mode.label;
  const key = Object.hasOwn(NAMES, mode.id) ? NAMES[mode.id] : undefined;
  return key === undefined ? (mode.label ?? mode.id) : (strings[key] as string);
}

/**
 * The choices of the switcher. The mode in use is among them even when `viewModes` leaves it out,
 * so that the switcher never names another.
 */
export function toolbarViewModes(
  modes: readonly ViewMode[],
  current: ViewMode,
  wanted: readonly string[] | undefined,
  strings: GanttAppearance['strings'],
): readonly ToolbarViewMode[] {
  const listed =
    wanted === undefined ? modes : wanted.flatMap((id) => modes.filter((mode) => mode.id === id));
  const all = listed.some((mode) => mode.id === current.id) ? listed : [...listed, current];
  return all.map((mode) => ({ id: mode.id, label: nameOf(mode, strings) }));
}

/** What a press of a button does. */
export function pressToolbarItem<TData>(gantt: ToolbarHost<TData>, item: ToolbarItem): void {
  if (item === 'today') gantt.scrollToToday();
  else if (item === 'zoomIn') gantt.zoomIn();
  else if (item === 'zoomOut') gantt.zoomOut();
  else if (item === 'zoomToFit') gantt.zoomToFit();
}

/**
 * The control a key moves the focus to, from the one at `index` of `count`; `undefined` for a key
 * that is not the toolbar's. Left and Right wrap around. A select keeps Home and End, and changes
 * its value with Up and Down.
 */
export function toolbarMove(
  key: string,
  index: number,
  count: number,
  inSelect: boolean,
): number | undefined {
  if (count === 0) return undefined;
  if (key === 'ArrowRight') return (index + 1) % count;
  if (key === 'ArrowLeft') return (index - 1 + count) % count;
  if (inSelect) return undefined;
  if (key === 'Home') return 0;
  return key === 'End' ? count - 1 : undefined;
}
