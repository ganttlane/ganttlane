import type { LinkType, RefusalReason } from '@ganttlane/core';

import { formatNumberIn } from './shared/intl';

/**
 * Every piece of text the renderer writes on its own, so that it can be translated or reworded.
 * The defaults are English; override any subset with the `strings` renderer option
 * (`mountRenderer`) or `MountedRenderer.setStrings`.
 *
 * Text that comes from the application (task names, highlight and holiday labels, the output of
 * `tooltip.render`) is not here, and neither are core's issue messages (developer-facing).
 * Dates and numbers are not here either: they are formatted for the chart's `locale` with `Intl`
 * (the header by core, the tooltip's dates by the tooltip). A string that puts a number or a
 * name into a sentence is a function: it gets the values and the chart's locale, and does the
 * grammar, plurals included (`new Intl.PluralRules(locale).select(days)`).
 */
export interface GanttStrings {
  /** The chart's accessible name: the `aria-label` of the focusable scroller region. */
  readonly chartLabel: string;

  // ---- the default task tooltip ----

  /** The progress line. `percent` is `0` … `100`, a whole number. */
  readonly progress: (percent: number, locale: string) => string;
  /**
   * Where the task should be by now (`display.expectedProgress`): `percent` is `0` … `100`, a
   * whole number. It follows the progress line, in the tooltip and in the name of a bar.
   */
  readonly expectedProgress: (percent: number, locale: string) => string;
  /**
   * The length line, in working days: `days` is rounded to one decimal (a task with a time of
   * day has fractions). It is a plural: `1` is not `2`, and many languages have more forms.
   */
  readonly workingDays: (days: number, locale: string) => string;
  /** The dates line of a task that spans more than one moment: `from` and `to` are formatted. */
  readonly dateRange: (from: string, to: string, locale: string) => string;

  // ---- the default link menu ----

  /** The title of the menu: the names of the two tasks a link joins, in its direction. */
  readonly linkTitle: (source: string, target: string, locale: string) => string;
  /** The action that removes the link. */
  readonly removeLink: string;

  // ---- what is announced (`keyboard.edit`, `keyboard.announce`) ----

  /**
   * What is said after a task was changed from the keyboard: `summary` is the task described by
   * its name, its new dates, its progress and its working days, `others` the number of other
   * tasks the change moved through links and parents, `0` for none. A plural, like `workingDays`.
   */
  readonly taskChanged: (summary: string, others: number, locale: string) => string;
  /** What is said when a keyboard change left the task as it was: cancelled, or at its limit. */
  readonly notChanged: (name: string, locale: string) => string;
  /**
   * What is said when the selection changes by other means than a press on the bar that has the
   * focus: `count` tasks are selected, `name` is the first of them (`0`: the selection is empty).
   */
  readonly selection: (count: number, name: string, locale: string) => string;
  /**
   * What is said after an undo from the keyboard (`keyboard.undo`): `detail` is the first task
   * the entry moved as the undo left it, worded as `taskChanged`, or `''` for an entry that is not
   * a change of tasks (a link).
   */
  readonly undone: (detail: string, locale: string) => string;
  /** What is said after a redo from the keyboard: see `undone`. */
  readonly redone: (detail: string, locale: string) => string;

  // ---- the parts of a focused bar (F2, `keyboard.barFocus`) ----

  /** The name of the group of parts of a task. */
  readonly partsLabel: (name: string, locale: string) => string;
  /** The name of the slider of a task's start. */
  readonly startHandle: string;
  /** The name of the slider of a task's end. */
  readonly endHandle: string;
  /** The name of the slider of a task's progress. */
  readonly progressHandle: string;
  /** The button that starts a link from the start of a task. */
  readonly linkFromStart: string;
  /** The button that starts a link from the finish of a task. */
  readonly linkFromEnd: string;
  /** The name of a link: its type and the two tasks. */
  readonly linkName: (source: string, target: string, type: LinkType, locale: string) => string;
  /** What is said when a new link starts: how to choose its target. */
  readonly linkStarted: string;
  /** What is said of the target a new link points at now, when it may be created. */
  readonly linkTarget: (target: string, type: LinkType, locale: string) => string;
  /** What is said of a target that may not be linked, and why. */
  readonly linkRefused: (target: string, reason: RefusalReason, locale: string) => string;
  /** A link that a `beforeLinkCreate` hook or a check stopped. */
  readonly linkFailed: (target: string, locale: string) => string;
  /** A link that was made. */
  readonly linkCreated: (source: string, target: string, type: LinkType, locale: string) => string;
  /** A link that was removed from the keyboard. */
  readonly linkRemoved: string;
  /** A new link given up. */
  readonly linkCancelled: string;

  // ---- the button back to tasks (`display.backToTasks`) ----

  /** The text of the button that scrolls to the nearest tasks; an arrow beside it is drawn. */
  readonly backToTasks: string;

  // ---- the toolbar (`@ganttlane/dom/toolbar`) ----

  /** The toolbar's accessible name. */
  readonly toolbarLabel: string;
  /** The button that scrolls to today. */
  readonly today: string;
  /** The button that zooms in. */
  readonly zoomIn: string;
  /** The button that zooms out. */
  readonly zoomOut: string;
  /** The button that zooms so that every task is in view. */
  readonly zoomToFit: string;
  /** The name of the view mode switcher. */
  readonly viewMode: string;

  // ---- view mode names, the items of the switcher (`quarterDay` is `quarter-day`) ----

  readonly hour: string;
  readonly quarterDay: string;
  readonly halfDay: string;
  readonly day: string;
  readonly week: string;
  readonly month: string;
  readonly quarter: string;
  readonly year: string;
}

/**
 * The `strings` option: any subset of {@link GanttStrings}. A key that is not one of them is
 * ignored. A value of the wrong kind (a function where a string goes, or the other way round, or
 * an empty string) is not ignored: it puts the key's default back, as `undefined` does (what was
 * set before for that key is gone).
 */
export type GanttStringsInput = {
  readonly [K in keyof GanttStrings]?: GanttStrings[K] | undefined;
};

/**
 * A number for a sentence, in the chart's locale; English where the runtime does not have it
 * (`Intl` would use the runtime's own locale for a tag it does not know, such as `'xx'`).
 */
const count = (value: number, locale: string, options?: Intl.NumberFormatOptions): string =>
  formatNumberIn(value, locale, options);

const TYPE_NAMES: Readonly<Record<LinkType, string>> = {
  FS: 'finish to start',
  SS: 'start to start',
  FF: 'finish to finish',
  SF: 'start to finish',
};

/** Why a link may not be made, where the words differ from "cannot be linked". */
const REFUSALS: Partial<Readonly<Record<RefusalReason, string>>> = {
  cycle: 'would create a cycle',
  duplicate: 'is linked already',
};

/**
 * The built-in strings, English; frozen. Grammar is English too, whatever the chart's locale: the
 * locale only formats the numbers, so a translation replaces the functions, not the locale.
 */
export const DEFAULT_STRINGS: GanttStrings = Object.freeze<GanttStrings>({
  chartLabel: 'Gantt chart',
  progress: (percent, locale) =>
    `${count(percent / 100, locale, { style: 'percent', maximumFractionDigits: 0 })} done`,
  expectedProgress: (percent, locale) =>
    `${count(percent / 100, locale, { style: 'percent', maximumFractionDigits: 0 })} expected`,
  workingDays: (days, locale) =>
    `${count(days, locale, { maximumFractionDigits: 1 })} working ${days === 1 ? 'day' : 'days'}`,
  dateRange: (from, to) => `${from} – ${to}`,
  linkTitle: (source, target) => `${source} → ${target}`,
  removeLink: 'Remove dependency',
  taskChanged: (summary, others, locale) =>
    others === 0
      ? summary
      : `${summary}; ${count(others, locale)} other ${others === 1 ? 'task' : 'tasks'} changed`,
  notChanged: (name) => `${name} was not changed`,
  selection: (selected, name, locale) =>
    selected === 0
      ? 'Selection cleared'
      : selected === 1
        ? `${name} selected`
        : `${count(selected, locale)} tasks selected`,
  undone: (detail) => (detail === '' ? 'Undone' : `Undone. ${detail}`),
  redone: (detail) => (detail === '' ? 'Redone' : `Redone. ${detail}`),
  partsLabel: (name) => `${name}: handles and links`,
  startHandle: 'Start',
  endHandle: 'End',
  progressHandle: 'Progress',
  linkFromStart: 'New link from the start',
  linkFromEnd: 'New link from the finish',
  linkName: (source, target, type) => {
    const words = TYPE_NAMES[type];
    return `${words.charAt(0).toUpperCase()}${words.slice(1)} link: ${source} → ${target}`;
  },
  linkStarted:
    'New link. Up and Down choose a task, Left and Right its start or finish, Enter creates, Escape cancels.',
  linkTarget: (target, type) => `${target}: ${TYPE_NAMES[type]}`,
  linkRefused: (target, reason) => `${target}: ${REFUSALS[reason] ?? 'cannot be linked'}`,
  linkFailed: (target) => `The link to ${target} was not created`,
  linkCreated: (source, target, type) => `Linked: ${source} → ${target}, ${TYPE_NAMES[type]}`,
  linkRemoved: 'Dependency removed',
  linkCancelled: 'Link cancelled',
  toolbarLabel: 'Gantt toolbar',
  backToTasks: 'Back to tasks',
  today: 'Today',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  zoomToFit: 'Fit',
  viewMode: 'View mode',
  hour: 'Hour',
  quarterDay: 'Quarter day',
  halfDay: 'Half day',
  day: 'Day',
  week: 'Week',
  month: 'Month',
  quarter: 'Quarter',
  year: 'Year',
});

/**
 * Resolves the `strings` option: the fields of `patch` merged over `base`, a value of the wrong
 * kind replaced by its default. Returns `base` itself when nothing changes, so layers can compare
 * `context.strings` by identity, like `context.display`.
 *
 * @param patch - New values; a key left out keeps its value in `base`.
 * @param base - The current strings. Default {@link DEFAULT_STRINGS}.
 * @returns The resolved strings, frozen.
 */
export function resolveStrings(
  patch: GanttStringsInput | undefined,
  base: GanttStrings = DEFAULT_STRINGS,
): GanttStrings {
  // Not an object (`null`, a string, …): untyped callers get no change, not a TypeError.
  if (typeof patch !== 'object' || (patch as unknown) === null) return base;
  let next: { -readonly [K in keyof GanttStrings]: GanttStrings[K] } | undefined;
  for (const key of Object.keys(DEFAULT_STRINGS) as (keyof GanttStrings)[]) {
    if (!(key in patch)) continue;
    const value: unknown = patch[key];
    const fallback = DEFAULT_STRINGS[key];
    const used = (typeof value === typeof fallback && value !== '' ? value : fallback) as never;
    if (used === base[key]) continue;
    next ??= { ...base };
    next[key] = used;
  }
  return next ? Object.freeze(next) : base;
}
