import { describe, expect, it, vi } from 'vitest';

import { getLocaleWeek } from './locale-week';

const SUNDAY = 0;
const MONDAY = 1;
const THURSDAY = 4;
const FRIDAY = 5;
const SATURDAY = 6;

describe('getLocaleWeek', () => {
  // Locales on which the runtime's week info and the library's table agree.
  it.each([
    ['en-US', SUNDAY, [SUNDAY, SATURDAY]],
    ['en-GB', MONDAY, [SUNDAY, SATURDAY]],
    ['uk', MONDAY, [SUNDAY, SATURDAY]],
    ['he-IL', SUNDAY, [FRIDAY, SATURDAY]],
    ['ar-EG', SATURDAY, [FRIDAY, SATURDAY]],
    ['fa-AF', SATURDAY, [THURSDAY, FRIDAY]],
    ['fa-IR', SATURDAY, [FRIDAY]],
  ] as const)(
    'FR-CAL-8: %s starts the week and ends it as its region does',
    (locale, start, ends) => {
      expect(getLocaleWeek(locale)).toEqual({ weekStartsOn: start, weekends: ends });
    },
  );

  it('FR-I18N-4: a language alone is read as its likely region', () => {
    expect(getLocaleWeek('en')).toEqual(getLocaleWeek('en-US'));
    expect(getLocaleWeek('uk')).toEqual(getLocaleWeek('uk-UA'));
    expect(getLocaleWeek('he')).toEqual(getLocaleWeek('he-IL'));
    expect(getLocaleWeek('ar')).toEqual(getLocaleWeek('ar-EG'));
  });

  it('FR-I18N-4: the fw extension sets the first day', () => {
    expect(getLocaleWeek('en-US-u-fw-wed').weekStartsOn).toBe(3);
  });

  it('FR-CAL-8: a tag with no region reads as English', () => {
    expect(getLocaleWeek('xx')).toEqual(getLocaleWeek('en'));
  });

  it('FR-CAL-8: the region decides even where the runtime cannot write the language', () => {
    const supported = vi.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf').mockReturnValue([]);
    expect(getLocaleWeek('ckb-IQ')).toEqual({
      weekStartsOn: SATURDAY,
      weekends: [FRIDAY, SATURDAY],
    });
    supported.mockRestore();
  });

  it('FR-CAL-8: the result is frozen', () => {
    const week = getLocaleWeek('uk');
    expect(Object.isFrozen(week)).toBe(true);
    expect(Object.isFrozen(week.weekends)).toBe(true);
  });

  it('FR-CAL-8: a malformed tag is a programming error', () => {
    expect(() => getLocaleWeek('not a tag')).toThrow(RangeError);
  });
});
