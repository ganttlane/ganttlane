import { deepFreeze } from '@ganttlane/fixtures';
import { describe, expect, it, vi } from 'vitest';

import type { Task } from '../model';
import { formatIsoWeek, headerCells, type HeaderRowSpec } from '../scale';
import {
  type DateTimeMs,
  type DayKey,
  dayOfWeek,
  parseDateInput,
  toDayKey,
  toISODate,
} from '../time';
import { createGanttCore, type GanttCore, type GanttCoreOptions } from './index';

/** 2026-03-04 is a Wednesday. */
const TASKS: readonly Task[] = deepFreeze([
  { id: 'dated', name: 'Dated', start: '2026-03-04', end: '2026-03-18' },
  { id: 'timed', name: 'Timed', start: '2026-03-04', duration: '5d', durationMode: 'working' },
]);

const WEEK_ROW: HeaderRowSpec = { unit: 'week', format: { day: 'numeric' } };

function chart(options: Partial<GanttCoreOptions> = {}): GanttCore {
  const gantt = createGanttCore({ tasks: TASKS, viewMode: 'week', ...options });
  gantt.setViewport({ width: 800, height: 300 });
  return gantt;
}

function dateTime(iso: string): DateTimeMs {
  const parsed = parseDateInput(iso);
  if (!parsed.ok) throw new Error(`bad test date ${iso}`);
  return parsed.value.value;
}

function dayKey(iso: string): DayKey {
  return toDayKey(dateTime(iso));
}

/** The weekdays on which the cells of a week row start over the chart's range. */
function weekStarts(gantt: GanttCore): number[] {
  const { header, timeline } = gantt.getSnapshot();
  return [
    ...new Set([...headerCells(WEEK_ROW, timeline.range, header)].map((c) => dayOfWeek(c.start))),
  ];
}

/** Whether the chart's calendar works on the day. */
function works(gantt: GanttCore, day: string): boolean {
  return gantt.getSnapshot().state.settings.calendar.calendar.isWorkingDay(dayKey(day));
}

/** The day after the last day of the task whose end comes from its working duration. */
function timedEnd(gantt: GanttCore): string {
  const span = gantt.getSnapshot().state.derived.model.taskById.get('timed')?.span;
  if (span === undefined) throw new Error('no span');
  return toISODate(span.endExclusive);
}

describe('the first day of the week', () => {
  it.each([
    [undefined, 0],
    ['en-GB', 1],
    ['uk', 1],
    ['ar-EG', 6],
    ['he-IL', 0],
  ])('FR-CAL-8: by default the weeks of locale %s start on its day', (locale, day) => {
    const gantt = chart({ locale });
    expect(weekStarts(gantt)).toEqual([day]);
    expect(dayOfWeek(gantt.getSnapshot().timeline.range.start)).toBe(day);
  });

  it.each([
    ['en-US', 0],
    ['uk', 1],
    ['ar-EG', 6],
  ])("FR-I18N-4: weekStartsOn: 'locale' says the default in %s", (locale, day) => {
    const gantt = chart({ locale, weekStartsOn: 'locale' });
    expect(weekStarts(gantt)).toEqual([day]);
    expect(gantt.getIssues().options).toEqual([]);
  });

  it('FR-SCALE-8: a given weekday, with Sunday as 0', () => {
    expect(weekStarts(chart({ weekStartsOn: 0, locale: 'uk' }))).toEqual([0]);
    expect(weekStarts(chart({ weekStartsOn: 6, locale: 'uk' }))).toEqual([6]);
  });

  it('FR-SCALE-8: an unusable value is an issue and the day of the locale', () => {
    for (const weekStartsOn of [7, -1, 1.5, 'monday', null]) {
      const gantt = chart({ locale: 'ar-EG', weekStartsOn: weekStartsOn as never });
      expect(gantt.getIssues().options).toMatchObject([
        { code: 'invalid-option', path: 'weekStartsOn' },
      ]);
      expect(weekStarts(gantt)).toEqual([6]);
    }
  });

  it('FR-SCALE-8: changes at runtime: cells, range and columns move, no task does', () => {
    const onTasksChange = vi.fn();
    const gantt = chart({ history: true, onTasksChange });
    const before = gantt.getSnapshot();
    gantt.setOptions({ weekStartsOn: 1 });
    const after = gantt.getSnapshot();
    expect(after.header).not.toBe(before.header);
    expect(weekStarts(gantt)).toEqual([1]);
    expect(dayOfWeek(after.timeline.range.start)).toBe(1);
    expect(after.state.derived.model).toBe(before.state.derived.model);
    expect(onTasksChange).not.toHaveBeenCalled();
    expect(gantt.canUndo).toBe(false);

    // Back to the default, the day of the locale.
    gantt.setOptions({ weekStartsOn: undefined });
    expect(weekStarts(gantt)).toEqual([0]);
  });

  it('FR-SCALE-8: follows a new locale unless a day is given', () => {
    const gantt = chart({ locale: 'uk' });
    gantt.setOptions({ locale: 'ar-EG' });
    expect(weekStarts(gantt)).toEqual([6]);
    gantt.setOptions({ locale: 'he-IL' });
    expect(weekStarts(gantt)).toEqual([0]);
    gantt.setOptions({ weekStartsOn: 1 });
    gantt.setOptions({ locale: 'en-US' });
    expect(weekStarts(gantt)).toEqual([1]);
  });

  it('FR-I18N-4: a locale of the same week and weekend relabels the header alone', async () => {
    const onTasksChange = vi.fn();
    const gantt = chart({ locale: 'uk', history: true });
    await gantt.updateTask('dated', { start: '2026-03-10' });
    gantt.setOptions({ onTasksChange });
    const before = gantt.getSnapshot();
    gantt.setOptions({ locale: 'de' });
    const after = gantt.getSnapshot();
    expect(after.header.locale).toBe('de');
    expect(after.header.adapter).toBe(before.header.adapter);
    expect(after.state).toBe(before.state);
    expect(after.timeline).toBe(before.timeline);
    expect(gantt.canUndo).toBe(true);
    expect(onTasksChange).not.toHaveBeenCalled();
  });

  it('FR-I18N-4: a locale of another week start moves the timeline, not the data', async () => {
    const onTasksChange = vi.fn();
    const gantt = chart({ history: true });
    await gantt.updateTask('dated', { start: '2026-03-10' });
    gantt.setOptions({ onTasksChange });
    const before = gantt.getSnapshot();
    // From `en` to German: Monday instead of Sunday, the same Saturday and Sunday off.
    gantt.setOptions({ locale: 'de' });
    const after = gantt.getSnapshot();
    expect(weekStarts(gantt)).toEqual([1]);
    expect(after.timeline).not.toBe(before.timeline);
    expect(after.state.derived.model).toBe(before.state.derived.model);
    expect(gantt.canUndo).toBe(true);
    expect(onTasksChange).not.toHaveBeenCalled();
  });

  it('FR-SCALE-8: a locale of the same week keeps the calendar math', () => {
    const gantt = chart({ locale: 'en-US' });
    const { adapter } = gantt.getSnapshot().header;
    gantt.setOptions({ locale: 'he-IL' });
    expect(gantt.getSnapshot().header.adapter).toBe(adapter);
    expect(gantt.getSnapshot().header.locale).toBe('he-IL');
  });

  it('FR-SCALE-8: snapping in whole weeks lands on the first day of the week', async () => {
    for (const [weekStartsOn, expected] of [
      [1, '2026-03-09'],
      [0, '2026-03-08'],
      [6, '2026-03-07'],
    ] as const) {
      // No days off: a move would roll off a weekend again.
      const calendar = { weekends: [] };
      const gantt = chart({ weekStartsOn, calendar, scheduling: { snap: '1w' } });
      await gantt.updateTask('dated', { start: '2026-03-08' }, { snap: true });
      const span = gantt.getSnapshot().state.derived.model.taskById.get('dated')?.span;
      expect(span && toISODate(span.start)).toBe(expected);
    }
  });

  it('FR-SCALE-8: a week row of a custom view mode can show ISO week numbers', () => {
    const gantt = chart({
      weekStartsOn: 0,
      viewModes: {
        week: { headers: [{ unit: 'week', format: formatIsoWeek }] },
      },
    });
    const { header, viewMode, timeline } = gantt.getSnapshot();
    const row = viewMode.headers[0];
    if (row === undefined) throw new Error('no row');
    const range = { start: dateTime('2026-03-08'), end: dateTime('2026-03-22') };
    expect(timeline.range.start).toBeLessThan(range.start);
    // The Sunday 2026-03-08 starts the week of Monday 2026-03-09, ISO week 11.
    expect([...headerCells(row, range, header)].map((cell) => cell.label)).toEqual(['11', '12']);
  });
});

describe('the weekend of the locale', () => {
  // 2026-03-06 is a Friday, 03-07 a Saturday, 03-08 a Sunday, 03-09 a Monday.
  it.each([
    ['uk', true, false],
    ['ar-EG', false, true],
    ['he-IL', false, true],
  ])('FR-CAL-8: by default the calendar of %s rests on its days', (locale, friday, sunday) => {
    const gantt = chart({ locale });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-07')]).toEqual([friday, false]);
    expect(works(gantt, '2026-03-08')).toBe(sunday);
    expect(gantt.getIssues().options).toEqual([]);
  });

  it('FR-CAL-8: is Saturday and Sunday in the default locale', () => {
    const gantt = chart();
    expect([
      works(gantt, '2026-03-06'),
      works(gantt, '2026-03-07'),
      works(gantt, '2026-03-08'),
    ]).toEqual([true, false, false]);
    expect(timedEnd(gantt)).toBe('2026-03-11');
  });

  it.each([
    ["'locale'", { weekends: 'locale' as const }],
    ['undefined', { weekends: undefined }],
    ['left out', {}],
  ])('FR-CAL-8: weekends %s are the ones of the locale', (_, calendar) => {
    const gantt = chart({ locale: 'ar-EG', calendar });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-08')]).toEqual([false, true]);
  });

  it('FR-CAL-7: a new locale recomputes working durations and rewrites no task', () => {
    const tasks: readonly Task[] = deepFreeze([
      { id: 'timed', name: 'Timed', start: '2026-03-05', duration: '2d', durationMode: 'working' },
      { id: 'dated', name: 'Dated', start: '2026-03-02', end: '2026-03-03' },
    ]);
    const onTasksChange = vi.fn();
    const gantt = chart({ tasks, history: true, onTasksChange });
    const before = gantt.getSnapshot().state;
    // Thursday 5 and Friday 6.
    expect(timedEnd(gantt)).toBe('2026-03-07');

    gantt.setOptions({ locale: 'uk' });
    expect(gantt.getSnapshot().state.derived.model).toBe(before.derived.model);

    gantt.setOptions({ locale: 'ar-EG' });
    // Friday and Saturday off now: Thursday 5 and Sunday 8.
    expect(timedEnd(gantt)).toBe('2026-03-09');
    expect(gantt.getSnapshot().state.tasks).toBe(before.tasks);
    expect(onTasksChange).not.toHaveBeenCalled();
  });

  it('FR-CAL-7: undo survives a locale of the same weekend, not a new one', async () => {
    const gantt = chart({ history: true });
    await gantt.updateTask('dated', { start: '2026-03-10' });
    gantt.setOptions({ locale: 'uk' });
    expect(gantt.canUndo).toBe(true);
    // Like any new calendar in uncontrolled mode: the entries describe other dates.
    gantt.setOptions({ locale: 'ar-EG' });
    expect(gantt.canUndo).toBe(false);
    const span = gantt.getSnapshot().state.derived.model.taskById.get('dated')?.span;
    expect(span && toISODate(span.start)).toBe('2026-03-10');
  });

  it('FR-CAL-8: given days stay whatever the locale', async () => {
    const gantt = chart({ calendar: { weekends: [1] }, history: true });
    await gantt.updateTask('dated', { start: '2026-03-10' });
    const before = gantt.getSnapshot().state;
    gantt.setOptions({ locale: 'ar-EG' });
    expect(gantt.getSnapshot().state.settings.calendar).toBe(before.settings.calendar);
    expect(works(gantt, '2026-03-09')).toBe(false);
    expect(gantt.canUndo).toBe(true);
  });

  it('FR-CAL-8: a patch of the calendar and a new locale keep what the other gave', () => {
    const gantt = chart({ locale: 'ar-EG' });
    gantt.setOptions({ calendar: { holidays: ['2026-03-09'] } });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-09')]).toEqual([false, false]);

    gantt.setOptions({ locale: 'uk' });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-09')]).toEqual([true, false]);
  });

  it('FR-CAL-8: a reset of the calendar goes back to the weekend of the locale', () => {
    const gantt = chart({ locale: 'ar-EG' });
    gantt.setOptions({ calendar: { weekends: [1], holidays: ['2026-03-10'] } });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-09')]).toEqual([true, false]);
    gantt.setOptions({ calendar: { weekends: 'locale' } });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-10')]).toEqual([false, false]);
    // `undefined` for given days is the locale's too, and the holiday stays.
    gantt.setOptions({ calendar: { weekends: [1] } });
    gantt.setOptions({ calendar: { weekends: undefined } });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-09')]).toEqual([false, true]);
    expect(works(gantt, '2026-03-10')).toBe(false);
    gantt.setOptions({ calendar: undefined });
    expect([works(gantt, '2026-03-06'), works(gantt, '2026-03-10')]).toEqual([false, true]);
  });
});
