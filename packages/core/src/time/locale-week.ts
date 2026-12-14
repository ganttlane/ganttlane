/**
 * The week of a locale: its first day and its weekend, from the week data of
 * `@internationalized/date`. Internal to `time/` except for the two public names.
 */

import { CalendarDate, getDayOfWeek, isWeekend } from '@internationalized/date';

import type { Weekday } from './datetime';
import { GREGORIAN } from './engine';

/** The week conventions of a locale, see {@link getLocaleWeek}. */
export interface LocaleWeek {
  /** First day of the week, `0` = Sunday … `6` = Saturday. */
  readonly weekStartsOn: Weekday;
  /** The days of the weekend in the order of `0` = Sunday … `6` = Saturday. */
  readonly weekends: readonly Weekday[];
}

/** What a tag without a region is read as. */
const FALLBACK_LOCALE = 'en';

/** Sunday 2024-01-07; the six days after it are Monday … Saturday. */
const SUNDAY_DAY = 7;

/**
 * The first day of the week and the weekend of a locale, e.g. Monday and Saturday plus Sunday for
 * `'uk'`, Sunday and Saturday plus Sunday for `'en-US'`, Saturday and Friday plus Saturday for
 * `'ar-EG'`. The region decides, given or likely (`en` is read as `en-US`), whether or not the
 * runtime can write the language; a tag with no region at all (`'xx'`) is read as `'en'`.
 *
 * The chart does this itself for `weekStartsOn` and `calendar.weekends`, unless they give days.
 * Call it for what you build yourself: `createWorkCalendar` in a form, or `createFloatingAdapter`.
 *
 * The data is the one of `@internationalized/date`. It asks the runtime for the first day of the
 * week (`Intl.Locale` week info) where the runtime has it and uses a table of its own elsewhere;
 * the weekend always comes from its table. The table is behind in places: `'ar-AE'` can start on
 * Monday and still rest on Friday and Saturday. Where that matters, or two runtimes must agree,
 * pass the days themselves.
 *
 * @param locale - BCP 47 language tag, e.g. `'en'`, `'uk'` or `'ar-EG'`.
 * @returns A frozen object with `weekStartsOn` and `weekends`.
 * @throws RangeError for a tag that is not well formed (from `Intl`).
 *
 * @example
 * ```ts
 * const { weekends } = getLocaleWeek('he-IL'); // [5, 6]: Friday and Saturday
 * const { calendar } = createWorkCalendar({ weekends });
 * ```
 */
export function getLocaleWeek(locale: string): LocaleWeek {
  // Not `supportedLocalesOf`: a browser may not write a language whose region's week it knows.
  const tag = new Intl.Locale(locale).maximize().region === undefined ? FALLBACK_LOCALE : locale;
  const day = (weekday: number): CalendarDate =>
    new CalendarDate(GREGORIAN, 2024, 1, SUNDAY_DAY + weekday);
  // `getDayOfWeek` counts from the locale's first day, so Sunday's place says what that day is.
  const weekStartsOn = ((7 - getDayOfWeek(day(0), tag)) % 7) as Weekday;
  const weekends = [0, 1, 2, 3, 4, 5, 6].filter((weekday) => isWeekend(day(weekday), tag));
  return Object.freeze({
    weekStartsOn,
    weekends: Object.freeze(weekends as Weekday[]),
  });
}
