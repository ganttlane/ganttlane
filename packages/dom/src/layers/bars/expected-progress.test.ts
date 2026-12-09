import { createGanttCore, type GanttCore, type GanttCoreOptions, type Task } from '@ganttlane/core';
import { afterEach, describe, expect, it } from 'vitest';

import { createLayerHarness } from '../../testing';
import { createBarsLayer } from './index';

/** Midnight of a day of March 2026, as the floating milliseconds of the core. */
const march = (day: number, hour = 0): number => Date.UTC(2026, 2, day, hour);

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

/** Twelve days, Monday 2 to Friday 13: 20 % done. */
const TASK: Task = { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-13', progress: 20 };

type Display = NonNullable<Parameters<typeof createLayerHarness>[1]>;

interface Setup {
  readonly core: GanttCore;
  /** Draws the core's current snapshot. */
  draw(): void;
  /** Moves the clock, as the minute timer does. */
  tick(now: string): void;
  setDisplay(display: Display): void;
  bar(id?: string): SVGGElement;
  /** The expected part of a bar, if it has one. */
  expected(id?: string): SVGRectElement | null;
  /** The px of a day boundary from the start of a bar. */
  to(time: number, id?: string): number;
  /** How many bars of the chart have an expected part. */
  count(): number;
}

function setup(
  options: Partial<GanttCoreOptions> = {},
  now = '2026-03-04T15:00',
  display: Display = { expectedProgress: true },
): Setup {
  let clock = now;
  const core = createGanttCore({
    tasks: [TASK],
    calendar: { weekends: [0, 6] },
    now: () => clock,
    ...options,
  });
  core.setViewport({ width: 1200, height: 400 });
  const harness = createLayerHarness('bars', display);
  const layer = createBarsLayer();
  layer.mount(harness.context);
  const draw = (): void => {
    layer.update(core.getSnapshot(), undefined);
  };
  draw();
  cleanups.push(() => {
    layer.destroy();
    core.destroy();
  });
  const bar = (id = 'a'): SVGGElement =>
    harness.root.querySelector<SVGGElement>(`[data-task-id="${id}"]`)!;
  return {
    core,
    draw,
    tick(next) {
      clock = next;
      core.refreshNow();
      draw();
    },
    setDisplay(patch) {
      harness.setDisplay(patch);
      draw();
    },
    bar,
    expected: (id = 'a') => bar(id).querySelector<SVGRectElement>('.gantt__bar-expected'),
    count: () => harness.root.querySelectorAll('.gantt__bar-expected').length,
    to(time, id = 'a') {
      const snapshot = core.getSnapshot();
      return (
        Math.round(snapshot.layout.scale.dateToX(time as never)) - snapshot.layout.getBarRect(id)!.x
      );
    },
  };
}

const widthOf = (element: Element | null): number => Number(element?.getAttribute('width'));

describe('bars layer: expected progress (FR-BAR-7, FR-PROG-4)', () => {
  it('FR-BAR-7: draws the part that should be done by now, under the done part', () => {
    const chart = setup();

    const bar = chart.bar();
    expect([...bar.children].slice(0, 3).map((child) => child.getAttribute('class'))).toEqual([
      'gantt__bar-track',
      'gantt__bar-expected',
      'gantt__bar-progress',
    ]);
    const geometry = chart.core.getBarRect('a')!;
    const rect = chart.expected()!;
    expect(rect.getAttribute('x')).toBe(String(geometry.x));
    expect(rect.getAttribute('y')).toBe(String(geometry.y));
    expect(rect.getAttribute('height')).toBe(String(geometry.height));
    expect(widthOf(rect)).toBe(chart.to(march(4)));
    expect(widthOf(rect)).toBeGreaterThan(0);
  });

  it('FR-PROG-4: today counts once it is over: whole days of the default data step', () => {
    const chart = setup({}, '2026-03-04T00:00');
    const wednesday = widthOf(chart.expected());
    chart.tick('2026-03-04T23:59');
    expect(widthOf(chart.expected())).toBe(wednesday);

    chart.tick('2026-03-05T00:00');
    expect(widthOf(chart.expected())).toBe(chart.to(march(5)));
    expect(widthOf(chart.expected())).toBeGreaterThan(wednesday);
  });

  it('FR-PROG-4: with a step of an hour it counts whole hours', () => {
    const chart = setup(
      {
        tasks: [{ id: 'a', name: 'A', start: '2026-03-04T08:00', end: '2026-03-04T16:00' }],
        scheduling: { granularity: '1h' },
        viewMode: 'hour',
      },
      '2026-03-04T10:30',
    );

    expect(widthOf(chart.expected())).toBe(chart.to(march(4, 10)));
    expect(widthOf(chart.expected())).toBe(chart.core.getBarRect('a')!.width / 4);
  });

  it('FR-BAR-7: nothing before the task starts, the whole bar once it is over', () => {
    const chart = setup({}, '2026-03-02T18:00');
    // Monday is not over yet.
    expect(chart.expected()).toBeNull();

    chart.tick('2026-03-20T09:00');
    expect(widthOf(chart.expected())).toBe(chart.core.getBarRect('a')!.width);

    chart.tick('2026-02-01T09:00');
    expect(chart.expected()).toBeNull();
  });

  it('FR-PROG-4: in working time the part rests at the end of Friday over the weekend', () => {
    const calendar = setup({}, '2026-03-08T12:00');
    expect(widthOf(calendar.expected())).toBe(calendar.to(march(8)));

    const working = setup({ tasks: [{ ...TASK, durationMode: 'working' }] }, '2026-03-08T12:00');
    // Five working days of ten: the same place as a done part of 50 %.
    expect(widthOf(working.expected())).toBe(working.to(march(7)));
    void working.core.updateTask('a', { progress: 50 });
    working.draw();
    expect(widthOf(working.bar().querySelector('.gantt__bar-progress'))).toBe(
      widthOf(working.expected()),
    );
  });

  it('FR-BAR-7: a parent has it like any task, a milestone and a placeholder have none', () => {
    const chart = setup({
      tasks: [
        { id: 'parent', name: 'Phase', start: '2026-03-02', end: '2026-03-13' },
        { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-06', parentId: 'parent' },
        { id: 'gate', name: 'Gate', start: '2026-03-02', type: 'milestone' },
        { id: 'later', name: 'Later' },
      ],
    });

    expect(widthOf(chart.expected('parent'))).toBe(chart.to(march(4), 'parent'));
    expect(chart.bar('gate').querySelector('.gantt__bar-expected')).toBeNull();
    expect(chart.bar('gate').querySelector('.gantt__bar-milestone')).not.toBeNull();
    // The parent and "a": nothing for the milestone or for "later", which has no dates.
    expect(chart.count()).toBe(2);
  });

  it('FR-BAR-7: a task that becomes a milestone loses it with its done part', () => {
    const chart = setup();
    expect(chart.expected()).not.toBeNull();

    chart.core.setTasks([{ ...TASK, type: 'milestone' }]);
    chart.draw();

    expect(chart.bar().querySelector('.gantt__bar-milestone')).not.toBeNull();
    expect(chart.expected()).toBeNull();
    expect(chart.bar().querySelector('.gantt__bar-progress')).toBeNull();
  });

  it('FR-BAR-7: a widened bar shows the same share of the width it is drawn with', () => {
    const chart = setup(
      {
        tasks: [{ id: 'a', name: 'A', start: '2026-03-03', end: '2026-03-04' }],
        viewMode: 'year',
        zoom: { minBarWidth: 40 },
      },
      '2026-03-04T12:00',
    );
    const geometry = chart.core.getBarRect('a')!;
    expect(geometry.widened).toBe(true);
    // One day of two has passed.
    expect(widthOf(chart.expected())).toBe(geometry.width / 2);
  });

  it('FR-BAR-7: it is off by default and goes when it is turned off', () => {
    const off = setup({}, '2026-03-04T15:00', {});
    expect(off.expected()).toBeNull();

    off.setDisplay({ expectedProgress: true });
    expect(off.expected()).not.toBeNull();

    off.setDisplay({ expectedProgress: false });
    expect(off.expected()).toBeNull();
  });

  it('FR-BAR-7: a bar dragged past "now" loses the part until the drag ends', () => {
    const chart = setup();
    const geometry = chart.core.getBarRect('a')!;
    const x = geometry.x + geometry.width / 2;
    const y = geometry.y + geometry.height / 2;
    const week = chart.to(march(9)) - chart.to(march(2));
    const target = { kind: 'task', id: 'a', part: 'body' } as const;

    chart.core.send({ type: 'down', pointerId: 1, x, y, time: 0, target });
    chart.core.send({ type: 'move', pointerId: 1, x: x + week, y, time: 100 });
    chart.draw();

    // The preview starts on the 9th, after "now": nothing has passed.
    expect(chart.core.getSnapshot().state.draft).toBeDefined();
    expect(chart.expected()).toBeNull();

    chart.core.send({ type: 'cancel', pointerId: 1 });
    chart.draw();
    expect(chart.expected()).not.toBeNull();
  });

  it('FR-BAR-7: the part of a long task grows by the day, also at the same whole percent', () => {
    // 61 and 62 days of 730: both are said as 8 %.
    const chart = setup(
      { tasks: [{ id: 'a', name: 'A', start: '2026-01-01', end: '2027-12-31' }] },
      '2026-03-03T12:00',
    );
    const before = widthOf(chart.expected());

    chart.tick('2026-03-04T12:00');

    expect(widthOf(chart.expected())).toBeGreaterThan(before);
  });
});
