import type { GanttOptions } from '@ganttlane/dom';

export const options = {
  // `'auto'` takes the direction from the locale: right to left for Arabic, Hebrew, Persian, Urdu
  // and the other languages written that way, left to right for the rest. It never looks at the
  // page: a chart in a right-to-left page is still left to right until you say so.
  direction: 'auto',
  locale: 'ar',
  viewMode: 'week',
  scroll: { initial: 'first-task' },
} satisfies Partial<GanttOptions>;

/** The locales of the select: a tag and the name of the language, in that language. */
export const locales = [
  ['ar', 'العربية'],
  ['he', 'עברית'],
  ['en', 'English'],
] as const;

/** The directions of the select. */
export const directions = [
  ['auto', "'auto' (from the locale)"],
  ['rtl', "'rtl'"],
  ['ltr', "'ltr'"],
] as const;
