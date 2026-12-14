import { describe, expect, it } from 'vitest';

import { getLocaleWeek } from './locale-week';

// A runtime without week info: the library falls back to its own table. The file has a worker of
// its own, so nothing has asked for a week before this.
Reflect.deleteProperty(Intl.Locale.prototype as object, 'getWeekInfo');

describe('getLocaleWeek without the week info of the runtime', () => {
  it.each([
    ['en', 0, [0, 6]],
    ['uk', 1, [0, 6]],
    ['ar-EG', 6, [5, 6]],
  ])('FR-I18N-4: %s is the same', (locale, weekStartsOn, weekends) => {
    expect(getLocaleWeek(locale)).toEqual({ weekStartsOn, weekends });
  });
});
