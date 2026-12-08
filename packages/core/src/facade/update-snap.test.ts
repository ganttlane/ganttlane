import { deepFreeze } from '@ganttlane/fixtures';
import { describe, expect, it } from 'vitest';

import type { Link, Task } from '../model';
import { createGanttCore, type GanttCore, type GanttCoreOptions, type TaskUpdate } from './index';

type Scheduling = NonNullable<GanttCoreOptions['scheduling']>;

const SNAP = { snap: true } as const;

// 2026-03-02 is a Monday. `timed` is on the hour but off the six-hour grid.
const TIMED: readonly Task[] = deepFreeze([
  { id: 'timed', name: 'Timed', start: '2026-03-02T10:00', end: '2026-03-02T16:00' },
]);
// Monday to Friday.
const DAYS: readonly Task[] = deepFreeze([
  { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-06', progress: 55 },
  { id: 'build', name: 'Build', start: '2026-03-09', end: '2026-03-13' },
  { id: 'frozen', name: 'Frozen', start: '2026-03-16', end: '2026-03-20', locked: true },
  { id: 'fixed', name: 'Fixed', start: '2026-03-02', end: '2026-03-03', fixedDuration: true },
  { id: 'gate', name: 'Gate', start: '2026-03-04', type: 'milestone' },
]);
const LINKS: readonly Link[] = deepFreeze([
  { id: 'design-build', source: 'design', target: 'build' },
]);

function chart(options: Partial<GanttCoreOptions> = {}): GanttCore {
  const gantt = createGanttCore({
    tasks: DAYS,
    now: () => '2026-03-04',
    scroll: { initial: 'start', autoScroll: false },
    ...options,
  });
  gantt.setViewport({ width: 2000, height: 600 });
  return gantt;
}

function hourly(scheduling: Scheduling = {}): GanttCore {
  return chart({
    tasks: TIMED,
    scheduling: { granularity: '1h', snap: '6h', ...scheduling },
  });
}

const WEEKENDS = { calendar: { weekends: [0, 6] as const } };

const pad = (n: number): string => String(n).padStart(2, '0');
const text = (d: Date | undefined): string =>
  d === undefined
    ? ''
    : `${pad(d.getMonth() + 1)}-${pad(d.getDate())}${
        d.getHours() === 0 && d.getMinutes() === 0 ? '' : ` ${pad(d.getHours())}h`
      }`;

/** Start and end of a task as the records show them. */
function span(gantt: GanttCore, id = 'design'): string {
  const task = gantt.getTask(id);
  return `${text(task?.start)}/${text(task?.end)}`;
}

/** Applies a snapped update to the hourly task and reports where it went. */
async function snapped(update: TaskUpdate, scheduling: Scheduling = {}): Promise<string> {
  const gantt = hourly(scheduling);
  await gantt.updateTask('timed', update, SNAP);
  return span(gantt, 'timed');
}

const RELATIVE = { snap: { step: '6h', mode: 'relative' } } as const;
const at = (day: number, hour: number): string => `2026-03-0${day}T${pad(hour)}:00`;

describe('updateTask with { snap: true } (FR-SNAP-11)', () => {
  it('FR-SNAP-11: without snap: true the values stay exact', async () => {
    for (const options of [undefined, {}, { snap: false }, { snap: 1 as unknown as boolean }]) {
      const gantt = hourly();
      await gantt.updateTask('timed', { start: at(2, 13), end: at(2, 23) }, options);
      expect(span(gantt, 'timed')).toBe('03-02 13h/03-02 23h');
    }
    const gantt = chart(WEEKENDS);
    await gantt.updateTask('design', { start: '2026-03-07' });
    expect(span(gantt)).toBe('03-07/03-11');
    await gantt.updateTask('design', { progress: 47 });
    expect(gantt.getTask('design')?.progress).toBe(47);
  });

  it('FR-SNAP-11, FR-SNAP-2: start alone is a move to the nearest boundary of the step', async () => {
    expect(await snapped({ start: at(2, 14) })).toBe('03-02 12h/03-02 18h');
  });

  it('FR-SNAP-11, FR-SNAP-3: relative mode counts whole steps from where the task is', async () => {
    expect(await snapped({ start: at(2, 14) }, RELATIVE)).toBe('03-02 16h/03-02 22h');
  });

  it('FR-SNAP-11: end alone is an end-edge drag', async () => {
    expect(await snapped({ end: at(2, 20) })).toBe('03-02 10h/03-02 18h');
    expect(await snapped({ end: at(2, 20) }, RELATIVE)).toBe('03-02 10h/03-02 22h');
  });

  it('FR-SNAP-11: both edges shifted by the same amount are a move', async () => {
    const update = { start: at(2, 14), end: at(2, 20) };
    expect(await snapped(update)).toBe('03-02 12h/03-02 18h');
    expect(await snapped(update, RELATIVE)).toBe('03-02 16h/03-02 22h');
  });

  it('FR-SNAP-11, FR-SNAP-4: each kind of change takes its own step', async () => {
    const steps = { snap: { move: '12h', resize: '2h' } } as const;
    expect(await snapped({ start: at(2, 15) }, steps)).toBe('03-02 12h/03-02 18h');
    expect(await snapped({ end: at(2, 19) }, steps)).toBe('03-02 10h/03-02 20h');
    // Different amounts: the resize step for both edges.
    expect(await snapped({ start: at(2, 13), end: at(2, 21) }, steps)).toBe('03-02 14h/03-02 22h');
  });

  it('FR-SNAP-11: edges shifted by different amounts are two edge drags', async () => {
    const update = { start: at(2, 13), end: at(2, 23) };
    expect(await snapped(update)).toBe('03-02 12h/03-03');
    expect(await snapped(update, RELATIVE)).toBe('03-02 16h/03-02 22h');
  });

  it('FR-SNAP-11: one edge given as it is leaves it, even off the grid', async () => {
    expect(await snapped({ start: at(2, 10), end: at(2, 20) })).toBe('03-02 10h/03-02 18h');
    expect(await snapped({ start: at(2, 7), end: at(2, 16) })).toBe('03-02 06h/03-02 16h');
  });

  it('FR-SNAP-11: an edge is not held back by where the other one was', async () => {
    expect(await snapped({ start: at(4, 1), end: at(4, 8) })).toBe('03-04/03-04 06h');
    expect(await snapped({ start: '2026-03-01T01:00', end: '2026-03-01T08:00' })).toBe(
      '03-01/03-01 06h',
    );
  });

  it('FR-SNAP-11, FR-SNAP-6: the task keeps one step at least', async () => {
    expect(await snapped({ start: at(2, 11), end: at(2, 12) })).toBe('03-02 10h/03-02 16h');
    expect(await snapped({ end: at(2, 11) })).toBe('03-02 10h/03-02 16h');
  });

  it('FR-SNAP-11: values that land where the task is change nothing', async () => {
    for (const update of [{ start: at(2, 10) }, { end: at(2, 16) }, { start: at(2, 11) }]) {
      const gantt = hourly(update.start === at(2, 11) ? RELATIVE : {});
      expect(await gantt.updateTask('timed', update, SNAP)).toMatchObject({ status: 'unchanged' });
      expect(span(gantt, 'timed')).toBe('03-02 10h/03-02 16h');
    }
  });

  it('FR-SNAP-11, FR-SNAP-8: a task on a non-working day is not moved by its own dates', async () => {
    const gantt = chart({
      ...WEEKENDS,
      tasks: [{ id: 'design', name: 'Design', start: '2026-03-07', end: '2026-03-08' }],
    });
    for (const update of [
      { start: '2026-03-07' },
      { end: '2026-03-08' },
      { start: '2026-03-07', end: '2026-03-08' },
    ]) {
      expect(await gantt.updateTask('design', update, SNAP)).toMatchObject({ status: 'unchanged' });
    }
  });

  it('FR-SNAP-11, FR-SNAP-8: a move skips non-working days in its direction', async () => {
    const forward = chart(WEEKENDS);
    await forward.updateTask('design', { start: '2026-03-07' }, SNAP);
    expect(span(forward)).toBe('03-09/03-13');
    const back = chart(WEEKENDS);
    await back.updateTask('design', { start: '2026-03-01' }, SNAP);
    expect(span(back)).toBe('02-27/03-03');
    const off = chart({ ...WEEKENDS, scheduling: { skipNonWorkingDays: { move: false } } });
    await off.updateTask('design', { start: '2026-03-07' }, SNAP);
    expect(span(off)).toBe('03-07/03-11');
  });

  it('FR-SNAP-11, FR-SNAP-8: a resize skips non-working days only when resizes do', async () => {
    const plain = chart(WEEKENDS);
    await plain.updateTask('design', { end: '2026-03-07' }, SNAP);
    expect(span(plain)).toBe('03-02/03-07');
    const skipping = chart({
      ...WEEKENDS,
      scheduling: { skipNonWorkingDays: { resize: true } },
    });
    await skipping.updateTask('design', { end: '2026-03-07' }, SNAP);
    expect(span(skipping)).toBe('03-02/03-09');
  });

  it('FR-SNAP-11, FR-SNAP-7: a day task snaps to whole days with keepDayPrecision', async () => {
    const kept = chart({ scheduling: { granularity: '1h', snap: '6h' } });
    await kept.updateTask('design', { start: '2026-03-04T07:00' }, SNAP);
    expect(kept.getTask('design')?.precision).toBe('day');
    expect(span(kept)).toBe('03-04/03-08');
    const free = chart({
      scheduling: { granularity: '1h', snap: '6h', keepDayPrecision: false },
    });
    await free.updateTask('design', { start: '2026-03-04T07:00' }, SNAP);
    expect(free.getTask('design')?.precision).toBe('time');
    expect(free.getTask('design')?.start?.getHours()).toBe(6);
  });

  it('FR-SNAP-11, FR-SNAP-13: a value off the data step is snapped, not reported or refused', async () => {
    for (const alignInput of ['expand', 'nearest', 'reject'] as const) {
      const issues: unknown[] = [];
      const gantt = chart({
        tasks: TIMED,
        scheduling: { granularity: '1h', alignInput },
        viewMode: 'hour',
        onIssues: (payload) => issues.push(payload),
      });
      const result = await gantt.updateTask('timed', { start: '2026-03-02T12:40' }, SNAP);
      expect(result).toMatchObject({ status: 'committed', issues: [] });
      expect(span(gantt, 'timed')).toBe('03-02 13h/03-02 19h');
      expect(issues).toEqual([]);
    }
  });

  it('FR-SNAP-11, FR-SNAP-14: one value is rounded once, as a pointer position is', async () => {
    // 09:10 is nearer to 10:00. Aligned first, `'expand'` would make it 09:00, a tie that goes to
    // 08:00 with an edge dragged earlier.
    expect(await snapped({ start: '2026-03-02T09:10' }, { snap: '2h' })).toBe(
      '03-02 10h/03-02 16h',
    );
    expect(await snapped({ start: '2026-03-02T08:50' }, { snap: '2h' })).toBe(
      '03-02 08h/03-02 14h',
    );
  });

  it('FR-SNAP-11: an unreadable value and an end before the start are still refused', async () => {
    const gantt = chart();
    for (const update of [{ start: 'soon' }, { end: '2026-03-01' }, { progress: Number.NaN }]) {
      expect(await gantt.updateTask('design', update, SNAP)).toMatchObject({
        status: 'rejected',
        reason: 'invalid-value',
      });
    }
  });

  it('FR-SNAP-11: progress snaps to the progress step along the task', async () => {
    const gantt = chart();
    await gantt.updateTask('design', { progress: 72 }, SNAP);
    expect(gantt.getTask('design')?.progress).toBe(80);
    // The handle of 55 % is drawn at 40 %: a value from code still goes there.
    const back = chart();
    await back.updateTask('design', { progress: 40 }, SNAP);
    expect(back.getTask('design')?.progress).toBe(40);
  });

  it('FR-SNAP-11: progress keeps 0, 100, its own value and a milestone as given', async () => {
    const gantt = chart({ scheduling: { snap: { progress: '1mo' } } });
    for (const progress of [100, 0]) {
      await gantt.updateTask('design', { progress }, SNAP);
      expect(gantt.getTask('design')?.progress).toBe(progress);
    }
    expect(await chart().updateTask('design', { progress: 55 }, SNAP)).toMatchObject({
      status: 'unchanged',
    });
    await gantt.updateTask('gate', { progress: 50 }, SNAP);
    expect(gantt.getTask('gate')?.progress).toBe(50);
  });

  it('FR-SNAP-11: progress leaves a non-working stretch like the handle does', async () => {
    const tasks: Task[] = [{ id: 'design', name: 'D', start: '2026-03-05', end: '2026-03-10' }];
    const skipping = chart({ ...WEEKENDS, tasks });
    await skipping.updateTask('design', { progress: 50 }, SNAP);
    expect(skipping.getTask('design')?.progress).toBeCloseTo(66.667, 2);
    const off = chart({
      ...WEEKENDS,
      tasks,
      scheduling: { skipNonWorkingDays: { progress: false } },
    });
    await off.updateTask('design', { progress: 50 }, SNAP);
    expect(off.getTask('design')?.progress).toBe(50);
  });

  it('FR-SNAP-11: progress sent with dates snaps along the new span', async () => {
    const gantt = chart();
    await gantt.updateTask('design', { end: '2026-03-11', progress: 47 }, SNAP);
    expect(span(gantt)).toBe('03-02/03-11');
    expect(gantt.getTask('design')?.progress).toBe(50);
  });

  it('FR-SNAP-11, FR-SNAP-7: progress sent with dates keeps the task that became timed', async () => {
    const scheduling = { granularity: '1h', snap: '6h', keepDayPrecision: false } as const;
    for (const options of [SNAP, undefined]) {
      const gantt = chart({ scheduling });
      const start = options === undefined ? '2026-03-04T06:00' : '2026-03-04T07:00';
      const result = await gantt.updateTask('design', { start, progress: 30 }, options);
      expect(result).toMatchObject({ status: 'committed', issues: [] });
      const task = gantt.getTask('design');
      expect(task?.precision).toBe('time');
      expect(task?.start).toEqual(new Date(2026, 2, 4, 6));
      expect(task?.endExclusive).toEqual(new Date(2026, 2, 9, 6));
    }
  });

  it('FR-SNAP-11: the progress the task has stays as given on new dates', async () => {
    const gantt = chart();
    await gantt.updateTask('design', { end: '2026-03-11', progress: 55 }, SNAP);
    expect(gantt.getTask('design')?.progress).toBe(55);
  });

  it('FR-SNAP-11: a milestone and a fixed-duration task only move', async () => {
    const gantt = chart({ scheduling: { snap: '2d' } });
    expect(await gantt.updateTask('fixed', { end: '2026-03-10' }, SNAP)).toMatchObject({
      status: 'unchanged',
    });
    await gantt.updateTask('fixed', { start: '2026-03-10', end: '2026-03-20' }, SNAP);
    const moved = gantt.getTask('fixed');
    expect(moved?.start).not.toEqual(new Date(2026, 2, 2));
    expect(moved?.endExclusive?.getTime()).toBe((moved?.start?.getTime() ?? 0) + 2 * 86_400_000);
    await gantt.updateTask('gate', { start: '2026-03-10', end: '2026-03-12' }, SNAP);
    expect(gantt.getTask('gate')?.start).not.toEqual(new Date(2026, 2, 4));
    expect(gantt.getTask('gate')?.start).toEqual(gantt.getTask('gate')?.endExclusive);
  });

  it('FR-SNAP-11: a locked task stays, with the same issue as without snap', async () => {
    const gantt = chart();
    const result = await gantt.updateTask('frozen', { start: '2026-03-18' }, SNAP);
    expect(result).toMatchObject({ status: 'unchanged', issues: [{ code: 'locked-task' }] });
    expect(span(gantt, 'frozen')).toBe('03-16/03-20');
  });

  it('FR-SNAP-11: the change is one api change: hooked, propagated and undoable', async () => {
    const reasons: string[] = [];
    let allow = false;
    const gantt = chart({
      ...WEEKENDS,
      links: LINKS,
      history: true,
      onBeforeTaskChange: ({ reason }) => {
        reasons.push(reason);
        return allow;
      },
    });
    const seen: string[] = [];
    gantt.on('tasksChange', (changeSet) => seen.push(changeSet.reason));
    const update = { start: '2026-03-07' };
    expect(await gantt.updateTask('design', update, SNAP)).toMatchObject({
      status: 'cancelled',
      reason: 'hook',
    });
    allow = true;
    const before = span(gantt, 'build');
    await gantt.updateTask('design', update, SNAP);
    expect(reasons).toEqual(['api', 'api']);
    expect(seen).toEqual(['api']);
    expect(span(gantt, 'build')).not.toBe(before);
    expect(gantt.undo()).toMatchObject({ status: 'undone' });
    expect(span(gantt)).toBe('03-02/03-06');
    expect(span(gantt, 'build')).toBe(before);
  });
});

describe('updateTask with { snap: true } lands where the same step of the UI does (FR-SNAP-11)', () => {
  const HOUR = 3_600_000;
  // Twelve hours, so that either edge has room to shrink by a step.
  const long: Task[] = [
    { id: 'timed', name: 'Timed', start: '2026-03-02T10:00', end: '2026-03-02T22:00' },
  ];
  for (const mode of ['grid', 'relative'] as const) {
    for (const gesture of ['move', 'resize-start', 'resize-end'] as const) {
      for (const direction of [-1, 1] as const) {
        it(`FR-SNAP-11: ${mode} ${gesture} ${direction} equals nudge`, async () => {
          const options = {
            tasks: long,
            scheduling: { granularity: '1h', snap: { step: '6h', mode } },
          } as const;
          const nudged = chart(options);
          expect(await nudged.nudge('timed', gesture, direction)).toMatchObject({
            status: 'committed',
          });
          const gantt = chart(options);
          const task = gantt.getTask('timed')!;
          const origin = (gesture === 'resize-end' ? task.endExclusive : task.start)!;
          const to = new Date(origin.getTime() + direction * 3 * HOUR + direction);
          // A start edge on its own is both dates with the end as it is.
          const update =
            gesture === 'move'
              ? { start: to }
              : gesture === 'resize-end'
                ? { end: to }
                : { start: to, end: task.endExclusive! };
          await gantt.updateTask('timed', update, SNAP);
          expect(span(gantt, 'timed')).toBe(span(nudged, 'timed'));
        });
      }
    }
  }
});
