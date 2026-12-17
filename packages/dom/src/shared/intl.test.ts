import type { TaskRecord } from '@ganttlane/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_STRINGS } from '../strings';
import { formatDateIn, formatNumberIn } from './intl';
import { taskSummary } from './task-summary';

afterEach(() => {
  vi.restoreAllMocks();
});

/** Counts the formatters made from now on; they are real ones, so the text does not change. */
function countFormatters(): { dates: () => number; numbers: () => number } {
  const DateFormat = Intl.DateTimeFormat;
  const NumberFormat = Intl.NumberFormat;
  const dates = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (
    locales?: Intl.LocalesArgument,
    options?: Intl.DateTimeFormatOptions,
  ) {
    return new DateFormat(locales, options);
  });
  const numbers = vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (
    locales?: Intl.LocalesArgument,
    options?: Intl.NumberFormatOptions,
  ) {
    return new NumberFormat(locales, options);
  });
  return { dates: () => dates.mock.calls.length, numbers: () => numbers.mock.calls.length };
}

function record(index: number): TaskRecord {
  const day = 86_400_000;
  return {
    id: index,
    name: `Task ${String(index)}`,
    task: { id: index, name: `Task ${String(index)}` },
    type: 'task',
    precision: 'day',
    start: new Date(2026, 2, 2 + (index % 20)),
    end: new Date(2026, 2, 4 + (index % 20)),
    endExclusive: new Date(2026, 2, 5 + (index % 20)),
    duration: {
      calendarDays: 3,
      workingDays: 3,
      nonWorkingDays: 0,
      ms: 3 * day,
      workingMs: 3 * day,
    },
    progress: index % 100,
    progressDate: undefined,
    level: 0,
    parentId: undefined,
    childIds: [],
    rowIndex: index,
    isExpanded: false,
    issues: [],
    conflicts: [],
  };
}

describe('formatDateIn and formatNumberIn', () => {
  it('FR-I18N-1: write what toLocaleString writes, English where the runtime lacks the locale', () => {
    const date = new Date(2026, 2, 4, 9, 30);
    for (const locale of ['en-US', 'de', 'uk', 'ja', 'xx']) {
      for (const options of [
        { dateStyle: 'medium' },
        { dateStyle: 'medium', timeStyle: 'short' },
      ] as const) {
        expect(formatDateIn(date, locale, options)).toBe(
          date.toLocaleString([locale, 'en'], options),
        );
      }
      for (const options of [undefined, { style: 'percent', maximumFractionDigits: 0 }] as const) {
        expect(formatNumberIn(0.425, locale, options)).toBe(
          (0.425).toLocaleString([locale, 'en'], options),
        );
      }
    }
  });

  it('NFR-PERF-3: naming a hundred bars makes one formatter for each locale and kind of text', () => {
    const made = countFormatters();
    for (let i = 0; i < 100; i++) taskSummary(record(i), 'en-US', DEFAULT_STRINGS);
    // The dates; the progress and the working days.
    expect(made.dates()).toBe(1);
    expect(made.numbers()).toBe(2);
    for (let i = 0; i < 100; i++) taskSummary(record(i), 'de', DEFAULT_STRINGS);
    expect(made.dates()).toBe(2);
    expect(made.numbers()).toBe(4);
  });

  it('NFR-PERF-3: keeps a bounded number of formatters, and still writes the right text past it', () => {
    const made = countFormatters();
    for (let digits = 0; digits <= 20; digits++) {
      for (const locale of ['en-US', 'de', 'fr', 'uk']) {
        expect(formatNumberIn(1.5, locale, { minimumFractionDigits: digits })).toBe(
          (1.5).toLocaleString([locale, 'en'], { minimumFractionDigits: digits }),
        );
      }
    }
    // 84 kinds, kept 64 at a time: the store was emptied once.
    expect(made.numbers()).toBe(84);
    expect(formatNumberIn(1.5, 'uk', { minimumFractionDigits: 20 })).toBe(
      (1.5).toLocaleString(['uk', 'en'], { minimumFractionDigits: 20 }),
    );
    expect(made.numbers()).toBe(84);
  });
});
