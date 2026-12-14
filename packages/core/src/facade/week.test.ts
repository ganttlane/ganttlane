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

/** The day after the last day of the task whose end comes from its working duration. */
function timedEnd(gantt: GanttCore): string {
  const span = gantt.getSnapshot().state.derived.model.taskById.get('timed')?.span;
  if (span === undefined) throw new Error('no span');
  return toISODate(span.endExclusive);
}

describe('the first day of the week', () => {
  it('FR-CAL-8: stays Monday whatever the locale, unless asked', () => {
    for (const locale of ['en-US', 'uk', 'ar-EG', 'he-IL']) {
      const gantt = chart({ locale });
      expect(weekStarts(gantt)).toEqual([1]);
      expect(dayOfWeek(gantt.getSnapshot().timeline.range.start)).toBe(1);
      expect(timedEnd(gantt)).toBe('2026-03-11');
    }
  });

  it.each([
    ['en-US', 0],
    ['uk', 1],
    ['ar-EG', 6],
    ['he-IL', 0],
  ])("FR-I18N-4: weekStartsOn: 'locale' starts the weeks of %s on its day", (locale, day) => {
    const gantt = chart({ locale, weekStartsOn: 'locale' });
    expect(weekStarts(gantt)).toEqual([day]);
    expect(dayOfWeek(gantt.getSnapshot().timeline.range.start)).toBe(day);
    expect(gantt.getIssues().options).toEqual([]);
  });

  it('FR-SCALE-8: a given weekday, with Sunday as 0', () => {
    expect(weekStarts(chart({ weekStartsOn: 0 }))).toEqual([0]);
    expect(weekStarts(chart({ weekStartsOn: 6, locale: 'uk' }))).toEqual([6]);
  });

  it('FR-SCALE-8: an unusable value is an issue and Monday', () => {
    for (const weekStartsOn of [7, -1, 1.5, 'monday', null]) {
      const gantt = chart({ weekStartsOn: weekStartsOn as never });
      expect(gantt.getIssues().options).toMatchObject([
        { code: 'invalid-option', path: 'weekStartsOn' },
      ]);
      expect(weekStarts(gantt)).toEqual([1]);
    }
  });

  it('FR-SCALE-8: changes at runtime: cells, range and columns move, no task does', () => {
    const onTasksChange = vi.fn();
    const gantt = chart({ history: true, onTasksChange });
    const before = gantt.getSnapshot();
    gantt.setOptions({ weekStartsOn: 0 });
    const after = gantt.getSnapshot();
    expect(after.header).not.toBe(before.header);
    expect(weekStarts(gantt)).toEqual([0]);
    expect(dayOfWeek(after.timeline.range.start)).toBe(0);
    expect(after.state.derived.model).toBe(before.state.derived.model);
    expect(onTasksChange).not.toHaveBeenCalled();
    expect(gantt.canUndo).toBe(false);

    gantt.setOptions({ weekStartsOn: undefined });
    expect(weekStarts(gantt)).toEqual([1]);
  });

  it("FR-SCALE-8: follows a new locale only with 'locale'", () => {
    const gantt = chart({ locale: 'uk', weekStartsOn: 'locale' });
    gantt.setOptions({ locale: 'ar-EG' });
    expect(weekStarts(gantt)).toEqual([6]);
    gantt.setOptions({ locale: 'he-IL' });
    expect(weekStarts(gantt)).toEqual([0]);
    gantt.setOptions({ weekStartsOn: 1 });
    gantt.setOptions({ locale: 'en-US' });
    expect(weekStarts(gantt)).toEqual([1]);
  });

  it('FR-I18N-4: without the week options a new locale relabels the header alone', async () => {
    const onTasksChange = vi.fn();
    const gantt = chart({ locale: 'en-US', history: true });
    await gantt.updateTask('dated', { start: '2026-03-10' });
    onTasksChange.mockClear();
    gantt.setOptions({ onTasksChange });
    const before = gantt.getSnapshot();
    gantt.setOptions({ locale: 'ar-EG' });
    const after = gantt.getSnapshot();
    expect(after.header.locale).toBe('ar-EG');
    expect(after.header.adapter).toBe(before.header.adapter);
    expect(after.state).toBe(before.state);
    expect(after.timeline).toBe(before.timeline);
    expect(gantt.canUndo).toBe(true);
    expect(onTasksChange).not.toHaveBeenCalled();
  });

  it('FR-SCALE-8: a locale of the same week keeps the calendar math', () => {
    const gantt = chart({ locale: 'en-US', weekStartsOn: 'locale' });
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
  it.each([
    ['en-US', '2026-03-11'],
    ['uk', '2026-03-11'],
    // Friday and Saturday off: Wed 4, Thu 5, Sun 8, Mon 9, Tue 10 are worked.
    ['ar-EG', '2026-03-11'],
    ['he-IL', '2026-03-11'],
  ])("FR-CAL-8: calendar.weekends: 'locale' in %s", (locale, end) => {
    const gantt = chart({ locale, calendar: { weekends: 'locale' } });
    expect(timedEnd(gantt)).toBe(end);
    expect(gantt.getIssues().options).toEqual([]);
  });

  it('FR-CAL-8: the calendar uses the days of the locale', () => {
    const gantt = chart({ locale: 'ar-EG', calendar: { weekends: 'locale' } });
    const { calendar } = gantt.getSnapshot().state.settings.calendar;
    // 2026-03-06 is a Friday, 03-07 a Saturday, 03-08 a Sunday.
    expect(calendar.isWorkingDay(dayKey('2026-03-06'))).toBe(false);
    expect(calendar.isWorkingDay(dayKey('2026-03-07'))).toBe(false);
    expect(calendar.isWorkingDay(dayKey('2026-03-08'))).toBe(true);
  });

  it('FR-CAL-8: stays Saturday and Sunday without it', () => {
    const gantt = chart({ locale: 'ar-EG' });
    const { calendar } = gantt.getSnapshot().state.settings.calendar;
    expect(calendar.isWorkingDay(dayKey('2026-03-06'))).toBe(true);
    expect(calendar.isWorkingDay(dayKey('2026-03-08'))).toBe(false);
  });

  it('FR-CAL-7: a new locale recomputes working durations and rewrites no task', () => {
    const tasks: readonly Task[] = deepFreeze([
      { id: 'timed', name: 'Timed', start: '2026-03-05', duration: '2d', durationMode: 'working' },
      { id: 'dated', name: 'Dated', start: '2026-03-02', end: '2026-03-03' },
    ]);
    const onTasksChange = vi.fn();
    const gantt = chart({
      tasks,
      locale: 'en-US',
      calendar: { weekends: 'locale' },
      history: true,
      onTasksChange,
    });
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
    expect(gantt.canUndo).toBe(false);
  });

  it('FR-CAL-7: undo survives a locale of the same weekend, not a new one', async () => {
    const gantt = chart({ locale: 'en-US', calendar: { weekends: 'locale' }, history: true });
    await gantt.updateTask('dated', { start: '2026-03-10' });
    gantt.setOptions({ locale: 'uk' });
    expect(gantt.canUndo).toBe(true);
    // Like any new calendar in uncontrolled mode: the entries describe other dates.
    gantt.setOptions({ locale: 'ar-EG' });
    expect(gantt.canUndo).toBe(false);
    const span = gantt.getSnapshot().state.derived.model.taskById.get('dated')?.span;
    expect(span && toISODate(span.start)).toBe('2026-03-10');
  });

  it('FR-CAL-8: a later patch of the calendar keeps the weekend of the locale', () => {
    const gantt = chart({ locale: 'ar-EG', calendar: { weekends: 'locale' } });
    gantt.setOptions({ calendar: { holidays: ['2026-03-09'] } });
    const { calendar } = gantt.getSnapshot().state.settings.calendar;
    expect(calendar.isWorkingDay(dayKey('2026-03-06'))).toBe(false);
    expect(calendar.isWorkingDay(dayKey('2026-03-09'))).toBe(false);
    expect(gantt.getIssues().options).toEqual([]);

    // A new locale patches the weekend alone: the holidays stay.
    gantt.setOptions({ locale: 'uk' });
    const next = gantt.getSnapshot().state.settings.calendar.calendar;
    expect(next.isWorkingDay(dayKey('2026-03-06'))).toBe(true);
    expect(next.isWorkingDay(dayKey('2026-03-09'))).toBe(false);
  });

  it('FR-CAL-8: given days replace the locale ones, and the calendar can be reset', () => {
    const gantt = chart({ locale: 'ar-EG', calendar: { weekends: 'locale' } });
    const works = (day: string): boolean =>
      gantt.getSnapshot().state.settings.calendar.calendar.isWorkingDay(dayKey(day));
    gantt.setOptions({ calendar: { weekends: [1] } });
    expect([works('2026-03-06'), works('2026-03-09')]).toEqual([true, false]);
    gantt.setOptions({ locale: 'he-IL' });
    expect(works('2026-03-09')).toBe(false);
    gantt.setOptions({ calendar: { weekends: 'locale' } });
    expect([works('2026-03-06'), works('2026-03-09')]).toEqual([false, true]);
    gantt.setOptions({ calendar: undefined });
    expect([works('2026-03-06'), works('2026-03-08')]).toEqual([true, false]);
  });
});
