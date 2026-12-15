import {
  type GanttCoreOptions,
  type LinkRecord,
  type OptionIssue,
  type OptionIssueCode,
  parseDateInput,
} from '@ganttlane/core';

import {
  DISPLAY_RULES,
  type DisplayOptions,
  flag,
  func,
  GROUP_RULES,
  type GroupKey,
  type HighlightInput,
  type MarkerInput,
  type PlainDisplayKey,
  type Rule,
} from './display';
import type {
  ContextMenuOptions,
  HighlightTooltipOptions,
  LinkMenuOptions,
  TooltipOptions,
} from './layers/popover/types';
import type { RendererOptions } from './renderer';
import { type GanttClassNames, PART_CLASSES } from './shared';
import { type HeightOption, resolveHeight, resolveTheme, type ThemeOption } from './skeleton';
import { DEFAULT_STRINGS, type GanttStringsInput } from './strings';

/** The display options `createGantt` takes under `display`: the plain values of {@link DisplayOptions}. */
export type GanttDisplayOptions<TData = unknown> = Pick<DisplayOptions<TData>, PlainDisplayKey>;

/** What the keyboard does in the chart. Merged field by field, like `display`. */
export interface KeyboardOptions {
  /**
   * Bars take the keyboard focus, one tab stop for all of them. Up, Down, Home, End, Page Up and
   * Page Down walk the bars, and Enter and Space on a bar are a click of it. Default `false`, and
   * then bars cannot be focused. `F2` or `E` on a focused bar enters its parts (the links of the
   * task, and with `edit` sliders and new links), and the bar with the keyboard focus opens its
   * tooltip.
   */
  readonly barFocus?: boolean | undefined;
  /**
   * The arrow keys edit the bar that has the focus (needs `barFocus`): Left and Right move the task
   * one snap step earlier and later, Shift with them moves its end, Alt and Shift its start. Each
   * press is a whole change, with the permissions, the before-hooks and the propagation of the
   * same drag, and the result is said in a live region. A task that cannot be edited that way does
   * not take the key, and Left and Right scroll the chart. The parts of a bar (`barFocus`) get
   * sliders for its start, end and progress and buttons for a new link, and Delete removes a link.
   * Default `false`.
   */
  readonly edit?: boolean | undefined;
  /**
   * The chart says in a live region (`role="status"`) when the selection changes other than by a
   * press on the bar that has the focus. Default `false`; `edit` says what it changes whatever this
   * is.
   */
  readonly announce?: boolean | undefined;
  /**
   * Ctrl or Cmd + Z undoes, Ctrl or Cmd + Shift + Z and Ctrl + Y redo (needs `history`), while the
   * focus is on the chart itself or on a bar. Keys typed into anything else in the chart, such as an
   * input in a slot, stay with it, and so do they during a drag or while a change waits to be
   * applied. A key that has nothing to do (no history, nothing to undo) is left to the browser. The
   * result is said in the live region when the chart announces. Default `false`.
   */
  readonly undo?: boolean | undefined;
}

/**
 * What can be set only when the chart is created: how the renderer is mounted. `setOptions`
 * ignores `renderer`.
 */
export interface GanttMountOptions {
  /**
   * Prefix of every element id of the chart, and the id of its root; default `gantt-1`,
   * `gantt-2`, … per document. Give your own for ids that are the same on every render, e.g.
   * a server render or React's `useId()`.
   */
  readonly idPrefix?: RendererOptions['idPrefix'];
  /** Replaces built-in layers by name (advanced: custom renderers and tests). */
  readonly layers?: RendererOptions['layers'];
  /** Where frames come from; default `requestAnimationFrame` (tests pass a manual queue). */
  readonly frames?: RendererOptions['frames'];
}

/**
 * The options of `createGantt` that the renderer owns, on top of the core's.
 * `createGantt` validates them like the core validates its own: an unusable
 * value is an `invalid-option` issue with the full path of the value (`tooltip.trigger`,
 * `display.gridLines`, `layout.height`, `highlights[2]`, …), the default is used instead, and
 * nothing throws.
 *
 * @typeParam TData - Type of `task.data`.
 */
export interface GanttVisualOptions<TData = unknown> {
  /**
   * `'light'`, `'dark'`, or `'auto'` (default) to follow `prefers-color-scheme`: the
   * `data-theme` of the chart. Changes at runtime without a redraw.
   */
  readonly theme?: ThemeOption | undefined;
  /**
   * The text the chart writes on its own: any subset of `GanttStrings`, merged over
   * the English defaults and over the strings set before. Dates and numbers follow `locale`.
   */
  readonly strings?: GanttStringsInput | undefined;
  /**
   * Display: grid lines, today line, non-working days, row stripes, bar labels, … Merged field
   * by field with the display set before; a field set to `undefined` returns to its default.
   */
  readonly display?: GanttDisplayOptions<TData> | undefined;
  /**
   * Highlighted days, visual only: no effect on scheduling. A list replaces the one
   * set before. `display.highlights` turns drawing them on and off.
   */
  readonly highlights?: readonly HighlightInput[] | undefined;
  /**
   * Vertical lines at dates, with labels: deadlines, releases. A list replaces the one set
   * before. They do not widen the timeline.
   */
  readonly markers?: readonly MarkerInput[] | undefined;
  /**
   * The task tooltip. Taken whole: a given group replaces the
   * one set before, so a field it leaves out is back to its default.
   */
  readonly tooltip?: TooltipOptions<TData> | undefined;
  /**
   * The menu a click on a link opens. Taken whole, like `tooltip`. `onRemove`
   * defaults to the chart's own `removeLink`.
   */
  readonly linkMenu?: LinkMenuOptions<TData> | undefined;
  /**
   * The menu of a task's bar (right click, long press, the ContextMenu key). Taken whole, like
   * `tooltip`. Without `render` the browser's own menu opens.
   */
  readonly contextMenu?: ContextMenuOptions<TData> | undefined;
  /** The tooltip of highlighted and holiday days. Taken whole, like `tooltip`. */
  readonly highlightTooltip?: HighlightTooltipOptions | undefined;
  /**
   * Classes of yours for the parts of the chart, by part: `{ barTrack: 'fill-sky-500', headerCell:
   * 'font-semibold' }`. They are added to the library's own. The name of a part is the library's
   * class without `gantt__`, in camelCase. Merged part by part with the ones set before; a part
   * set to `undefined` loses its class. A change makes no node again. A part that does not exist
   * is an `unknown-option` warning, in every build.
   */
  readonly classNames?: GanttClassNames | undefined;
  /** What the keyboard does in the chart. */
  readonly keyboard?: KeyboardOptions | undefined;
  /**
   * Group `layout` of the core, plus `height`, which only the renderer knows (`layout.height`): a
   * number of px, `'auto'` to grow with the rows and let the page scroll, or left out to fill the
   * container. Merged field by field with the layout set before.
   */
  readonly layout?: { readonly height?: HeightOption | undefined } | undefined;
  /** How the renderer is mounted; set at creation only. */
  readonly renderer?: GanttMountOptions | undefined;
}

/**
 * The options of {@link createGantt}: the core's options (data, view mode,
 * locale, calendar, scheduling, hierarchy, layout, editing, history, timeline, scroll, interaction
 * and the `on<Event>` handlers) plus the renderer's, {@link GanttVisualOptions}. A key neither
 * knows is ignored.
 *
 * @typeParam TData - Type of `task.data`: it flows through `tasks`, the records and events, and
 * the render functions of `tooltip`, `linkMenu` and `display.renderBarLabel`.
 */
export type GanttOptions<TData = unknown> = GanttCoreOptions<TData> & GanttVisualOptions<TData>;

/**
 * A partial update of {@link GanttOptions} (`setOptions`): a key left out keeps its value; a key
 * given with `undefined` returns to its default (`tasks` has none and the types do not allow
 * `undefined` for it: untyped code gets an `invalid-option` issue and an emptied chart). The
 * core's groups, `display`, `strings` and `classNames`
 * are merged one level deep; objects nested in them (`scheduling.skipNonWorkingDays`,
 * `scheduling.snap`, `timeline.range`, `timeline.infinite`, `scroll.autoScroll`,
 * `interaction.handles`) and lists are replaced whole. See {@link createGantt} for how each key
 * is merged and routed. `renderer` is for creation only.
 *
 * @typeParam TData - Type of `task.data`.
 */
export type GanttOptionsPatch<TData = unknown> = Partial<
  GanttCoreOptions<TData> & Omit<GanttVisualOptions<TData>, 'renderer'>
>;

type Fields = Readonly<Record<string, unknown>>;

/** Whether a value is a plain object, not an array and not `null`. */
export function isRecord(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The keys the renderer owns: they never reach the core (`layout` is cut apart, see `coreOf`). */
const OWN: ReadonlySet<string> = new Set([
  'theme',
  'strings',
  'display',
  'highlights',
  'markers',
  'tooltip',
  'linkMenu',
  'contextMenu',
  'highlightTooltip',
  'classNames',
  'keyboard',
  'renderer',
  'onIssues',
]);

/**
 * The option groups `setOptions` merges field by field with the group set before: a field left
 * out keeps its value and a field given as `undefined` returns to its default. They are the
 * core's groups (`calendar`, `dates`, `scheduling`, `hierarchy`, `layout`, `timeline`, `scroll`,
 * `selection`, `interaction`, `zoom`) and the renderer's `display`, `strings`, `classNames` and
 * `keyboard`. Every other option is taken whole.
 * A binding that works out *what changed* between two sets of options (React) needs this to say
 * "a field was removed" the way `setOptions` understands it.
 */
export const MERGED_OPTION_GROUPS: ReadonlySet<string> = new Set([
  'calendar',
  'dates',
  'scheduling',
  'hierarchy',
  'layout',
  'timeline',
  'scroll',
  'selection',
  'interaction',
  'zoom',
  'display',
  'strings',
  'classNames',
  'keyboard',
]);

/** The fields of groups that the renderer draws by: the group, the field, the display option. */
const BORROWED = [
  ['keyboard', 'barFocus', 'barFocus'],
  ['keyboard', 'edit', 'keyEdit'],
  ['keyboard', 'announce', 'announce'],
  ['keyboard', 'undo', 'keyUndo'],
  ['selection', 'onClick', 'clickSelects'],
  ['selection', 'multiple', 'multiSelect'],
  ['zoom', 'wheel', 'zoomWheel'],
  ['zoom', 'pinch', 'zoomPinch'],
  ['zoom', 'min', 'zoomMin'],
  ['zoom', 'max', 'zoomMax'],
] as const;

/** The display options that are lifted to the top level, and so are not read from `display`. */
const LIFTED: ReadonlySet<string> = new Set([
  ...BORROWED.map(([, , key]) => key),
  'classNames',
  'highlightDays',
  'markers',
  'tooltip',
  'linkMenu',
  'contextMenu',
  'highlightTooltip',
]);

/**
 * What goes to the core: the given options without the renderer's. `layout` loses `height`, and
 * is left out when `height` was all it had, so that a change of the height does not touch the
 * core's layout (and the core does not hear of `height`, which it does not know).
 *
 * @param source - Options or a patch of them.
 * @returns A new object for `createGanttCore` / `setOptions`.
 */
export function coreOf(source: Fields): Record<string, unknown> {
  const core: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (OWN.has(key)) continue;
    if (key === 'layout' && isRecord(value)) {
      const rest = Object.fromEntries(
        Object.entries(value).filter(([field]) => field !== 'height'),
      );
      if (Object.keys(rest).length > 0) core.layout = rest;
    } else core[key] = value;
  }
  return core;
}

/** An object of the fields of `rules`, every one `undefined`: a group put back to its defaults. */
export const resetOf = (rules: object): Record<string, undefined> =>
  Object.fromEntries(Object.keys(rules).map((field) => [field, undefined]));

/** The usable part of an object of fields: the fields the rules refuse are left out. */
const usable = (rules: Readonly<Record<string, Rule>>, value: Fields): Fields =>
  Object.fromEntries(
    Object.entries(value).filter(([field, given]) => {
      const rule = Object.hasOwn(rules, field) ? rules[field] : undefined;
      return rule === undefined || given === undefined || rule[0](given);
    }),
  );

/** The usable part of a group of fields (`undefined` for what is no object). */
const groupOf = (group: GroupKey, value: unknown): Fields | undefined =>
  isRecord(value) ? usable(GROUP_RULES[group], value) : undefined;

/** A rule for a value of one of the kinds `typeof` names. */
const kind = (...kinds: string[]): Rule => [(value) => kinds.includes(typeof value)];

/** The fields of a highlight besides its `id`, and what each accepts. */
const HIGHLIGHT_RULES: Readonly<Record<string, Rule>> = {
  dates: [Array.isArray],
  range: [(value) => isRecord(value) && value.start != null && value.end != null],
  match: func,
  label: kind('string', 'function'),
  className: kind('string'),
  color: kind('string'),
};

/** The fields of a marker besides its `id` and `date`, and what each accepts. */
const MARKER_RULES: Readonly<Record<string, Rule>> = {
  edge: [(value) => value === 'start' || value === 'end', 'start'],
  label: kind('string'),
  className: kind('string'),
  color: kind('string'),
};

/** What a list of highlights or markers is checked against. */
interface ListRules {
  readonly rules: Readonly<Record<string, Rule>>;
  /** A field without which an item is left out, and the test it passes. */
  readonly required?: readonly [field: string, valid: (value: unknown) => boolean];
}

const HIGHLIGHTS: ListRules = { rules: HIGHLIGHT_RULES };
const MARKERS: ListRules = {
  rules: MARKER_RULES,
  required: ['date', (value) => parseDateInput(value as never).ok],
};

/**
 * Goes through a list of highlights or markers: the usable part of it, and what is wrong with the
 * rest. An item that is no object or has no string `id`, an item whose `id` an earlier one has and
 * one without its required field is left out; a field of the wrong kind is dropped from its item,
 * which stays. The list itself is returned when nothing was wrong, so that the renderer sees the
 * caller's array.
 *
 * @param value - The `highlights` array, as given.
 * @param path - The option's path, the start of every issue's path.
 * @returns The usable list and the issues, each at `<path>[i]` or `<path>[i].<field>`.
 */
function inspectList(
  value: readonly unknown[],
  path: string,
  { rules, required }: ListRules,
): { readonly list: readonly unknown[]; readonly issues: readonly OptionIssue[] } {
  const issues: OptionIssue[] = [];
  const ids = new Set<string>();
  const kept: Fields[] = [];
  value.forEach((item, at) => {
    const where = `${path}[${String(at)}]`;
    if (!isRecord(item) || typeof item.id !== 'string') issues.push(issue(where, item));
    else if (ids.has(item.id)) issues.push(issue(`${where}.id`, item.id));
    else if (required !== undefined && !required[1](item[required[0]])) {
      issues.push(issue(`${where}.${required[0]}`, item[required[0]]));
    } else {
      ids.add(item.id);
      const found = issues.length;
      testGroup(where, item, rules, issues);
      kept.push(issues.length > found ? usable(rules, item) : item);
    }
  });
  return { list: issues.length > 0 ? kept : value, issues };
}

/** The usable part of `highlights` or `markers` (see {@link inspectList}). */
const listOf = (value: unknown, rules: ListRules): readonly unknown[] | undefined =>
  Array.isArray(value) ? inspectList(value as unknown[], '', rules).list : undefined;

/**
 * The display options of the renderer made from the options (or the patch) of `createGantt`:
 * `display` as it is (without the keys that are lifted), `highlights` as `highlightDays`, and
 * the three groups, each taken whole with the fields the rules refuse left out. `linkMenu`
 * always has an `onRemove`: the caller's, or `onRemove`.
 *
 * @param source - Options or a patch of them.
 * @param creating - Whether these are the options at creation, which always give a `linkMenu`.
 * @param onRemove - What removes a link when `linkMenu.onRemove` is not given.
 * @returns What to give `mountRenderer` / `setDisplay`, `undefined` when `source` has nothing
 * for the display.
 */
export function displayOf(
  source: Fields,
  creating: boolean,
  onRemove: (link: LinkRecord) => unknown,
): DisplayOptions | undefined {
  const touched = [
    'display',
    'highlights',
    'markers',
    'tooltip',
    'linkMenu',
    'contextMenu',
    'highlightTooltip',
    'classNames',
    'keyboard',
    'selection',
    'zoom',
  ];
  if (!creating && !touched.some((key) => key in source)) return undefined;
  // A `display` that is not an object, or is `undefined`, puts every plain option back.
  const plain = isRecord(source.display)
    ? source.display
    : 'display' in source
      ? resetOf(DISPLAY_RULES)
      : {};
  const patch: Record<string, unknown> = Object.fromEntries(
    Object.entries(plain).filter(([key]) => !LIFTED.has(key)),
  );
  for (const [group, field, key] of BORROWED) {
    const value = source[group];
    if (!(group in source)) continue;
    if (!isRecord(value)) patch[key] = undefined;
    else if (field in value) patch[key] = value[field];
  }
  if ('highlights' in source) {
    patch.highlightDays = listOf(source.highlights, HIGHLIGHTS);
  }
  if ('classNames' in source) patch.classNames = source.classNames;
  if ('markers' in source) patch.markers = listOf(source.markers, MARKERS);
  if ('tooltip' in source) patch.tooltip = groupOf('tooltip', source.tooltip);
  if ('contextMenu' in source) patch.contextMenu = groupOf('contextMenu', source.contextMenu);
  if ('highlightTooltip' in source) {
    patch.highlightTooltip = groupOf('highlightTooltip', source.highlightTooltip);
  }
  if (creating || 'linkMenu' in source) {
    const menu = groupOf('linkMenu', source.linkMenu);
    patch.linkMenu = { ...menu, onRemove: menu?.onRemove ?? onRemove };
  }
  return patch;
}

// ---- validation ----

/**
 * An issue of an option, in the short form of the core's production build: the message is
 * `'<path>: <code>'`, and `value` and `suggested` say the rest.
 */
function issue(
  path: string,
  value: unknown,
  suggested?: unknown,
  code: OptionIssueCode = 'invalid-option',
): OptionIssue {
  return Object.freeze({
    code,
    severity: code === 'unknown-option' ? 'warning' : 'error',
    message: `${path}: ${code}`,
    path,
    value,
    ...(suggested === undefined ? {} : { suggested }),
  });
}

/** An option that is planned for a later release and has no effect yet. */
const unsupported = (path: string, value: unknown): OptionIssue =>
  issue(path, value, undefined, 'unsupported-option');

/** Checks a value against a rule; `undefined` is always fine (it means the default). */
function test(path: string, value: unknown, rule: Rule, issues: OptionIssue[]): void {
  if (value !== undefined && !rule[0](value)) issues.push(issue(path, value, rule[1]));
}

/** Checks the fields of a group against the rules, or reports a group that is not an object. */
function testGroup(
  path: string,
  value: unknown,
  rules: Readonly<Record<string, Rule>>,
  issues: OptionIssue[],
): void {
  if (value === undefined) return;
  if (!isRecord(value)) issues.push(issue(path, value));
  else
    for (const [field, rule] of Object.entries(rules))
      test(`${path}.${field}`, value[field], rule, issues);
}

/** The strings: each key takes a value of the kind of its default, and a string is not empty. */
const STRING_RULES: Readonly<Record<string, Rule>> = Object.fromEntries(
  Object.entries(DEFAULT_STRINGS).map(([key, fallback]) => [
    key,
    [(value: unknown) => typeof value === typeof fallback && value !== ''] as Rule,
  ]),
);

/** The class names: each part takes a string. */
const CLASS_RULES: Readonly<Record<string, Rule>> = Object.fromEntries(
  Object.keys(PART_CLASSES).map((part) => [part, kind('string')]),
);

const THEME: Rule = [(value) => resolveTheme(value) === value, 'auto'];
const HEIGHT: Rule = [(value) => resolveHeight(value) === value];

/** The groups of fields that are checked as they are, by option. */
const GROUPS: Readonly<Record<string, Readonly<Record<string, Rule>>>> = {
  display: DISPLAY_RULES,
  strings: STRING_RULES,
  classNames: CLASS_RULES,
  keyboard: { barFocus: flag(false), edit: flag(false), announce: flag(false), undo: flag(false) },
  ...GROUP_RULES,
};

/** The renderer-level options that are checked, in the order of their issues. */
const CHECKED = [
  'theme',
  'strings',
  'layout',
  'display',
  'highlights',
  'markers',
  'tooltip',
  'linkMenu',
  'contextMenu',
  'highlightTooltip',
  'classNames',
  'keyboard',
  'direction',
  'onIssues',
] as const;

/**
 * The keys of the lists {@link checkVisual} returns, in the order their issues go in one list
 * (`layout` holds the issues of `layout.height`).
 */
export const ISSUE_KEYS: readonly string[] = CHECKED.map((key) =>
  key === 'layout' ? 'layout.height' : key,
);

/**
 * Checks the renderer-level options that `source` gives, never throwing: the issues of each, by
 * the key that holds them (`layout` holds `layout.height`), an empty list for a key that is
 * fine. A key `source` does not have is not in the result, so a patch replaces the issues of the
 * keys it gives and leaves the others. The core checks its own options.
 *
 * A part of `classNames` that does not exist is an `unknown-option`, a warning: in both builds,
 * as this package has one.
 *
 * Also reported as `unsupported-option` (reserved for a later release): `direction: 'rtl'`
 * (accepted, and drawn as `'ltr'`).
 *
 * @param source - Options or a patch of them.
 * @returns The issues by key.
 */
export function checkVisual(source: Fields): ReadonlyMap<string, readonly OptionIssue[]> {
  const found = new Map<string, readonly OptionIssue[]>();
  CHECKED.forEach((key, index) => {
    if (!(key in source)) return;
    const value = source[key];
    const issues: OptionIssue[] = [];
    if (key === 'theme') test(key, value, THEME, issues);
    else if (key === 'layout') {
      if (isRecord(value)) test('layout.height', value.height, HEIGHT, issues);
    } else if (key === 'highlights' || key === 'markers') {
      if (value !== undefined && !Array.isArray(value)) issues.push(issue(key, value));
      else if (value !== undefined) {
        const rules = key === 'markers' ? MARKERS : HIGHLIGHTS;
        issues.push(...inspectList(value as unknown[], key, rules).issues);
      }
    } else if (key === 'onIssues') {
      test(key, value, func, issues);
    } else if (key === 'direction') {
      if (value === 'rtl') issues.push(unsupported(key, value));
    } else {
      testGroup(key, value, GROUPS[key] ?? {}, issues);
      if (key === 'classNames' && isRecord(value)) {
        for (const [part, names] of Object.entries(value)) {
          if (names === undefined || Object.hasOwn(CLASS_RULES, part)) continue;
          issues.push(issue(`${key}.${part}`, names, undefined, 'unknown-option'));
        }
      }
    }
    found.set(ISSUE_KEYS[index] ?? key, issues);
  });
  return found;
}

/**
 * Whether two issue lists are equal item by item: the same code, path, value and suggested value
 * (`Object.is`), the fields the `issues` event goes by.
 *
 * @param a - One list.
 * @param b - Another.
 * @returns `true` when they carry the same facts.
 */
export function sameIssues(a: readonly OptionIssue[], b: readonly OptionIssue[]): boolean {
  return (
    a.length === b.length &&
    a.every((found, i) => {
      const other = b[i];
      return (
        found.code === other?.code &&
        found.path === other.path &&
        Object.is(found.value, other.value) &&
        Object.is(found.suggested, other.suggested)
      );
    })
  );
}
