import { deepFreeze } from '@ganttlane/fixtures';
import { describe, expect, it } from 'vitest';

import type { Task } from '../model';
import { type DateTimeMs, DAY, HOUR, parseDateInput } from '../time';
import {
  createGanttCore,
  type GanttCore,
  type GanttCoreOptions,
  type RangeChangeInfo,
} from './index';

function at(iso: string): DateTimeMs {
  const parsed = parseDateInput(iso);
  if (!parsed.ok) throw new Error(`bad test date ${iso}`);
  return parsed.value.value;
}

const TASKS: readonly Task[] = deepFreeze([
  { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-06' },
  { id: 'build', name: 'Build', start: '2026-03-09', end: '2026-03-13' },
  { id: 'ship', name: 'Ship', type: 'milestone', start: '2026-04-20' },
  { id: 'tbd', name: 'Later', type: 'placeholder' },
]);

const HOURLY: GanttCoreOptions['scheduling'] = { granularity: '1h' };
const WIDTH = 800;

function chart(options: Partial<GanttCoreOptions> = {}): GanttCore {
  const gantt = createGanttCore({ tasks: TASKS, now: () => '2026-03-04', ...options });
  gantt.setViewport({ width: WIDTH, height: 400 });
  return gantt;
}

const scaleOf = (gantt: GanttCore): number => gantt.getSnapshot().timeline.scale.pxPerDay;

/** The exact date (not rounded to ms) at a viewport x of the current snapshot. */
function dateAt(gantt: GanttCore, x: number): number {
  const { range, scale, scrollLeft } = gantt.getSnapshot().timeline;
  return range.start + ((scrollLeft + x) * DAY) / scale.pxPerDay;
}

/** Where a date lies in the viewport. */
function xOf(gantt: GanttCore, date: number): number {
  const { range, scale, scrollLeft } = gantt.getSnapshot().timeline;
  return ((date - range.start) * scale.pxPerDay) / DAY - scrollLeft;
}

describe('createGanttCore: zoom levels', () => {
  it('FR-SCALE-11: the view mode scale lands on a level of its snap', () => {
    const gantt = chart({ viewMode: 'quarter-day', scheduling: HOURLY });
    expect(scaleOf(gantt)).toBe(168);
    expect(gantt.getSnapshot().zoom).toBeUndefined();
    // With a data step of a day the snap is a day: the preset's own 160 is a level.
    expect(scaleOf(chart({ viewMode: 'quarter-day' }))).toBe(160);
  });

  it('FR-SCALE-11: zoomTo lands on the nearest level and the snapshot keeps what was asked', () => {
    const gantt = chart({ viewMode: 'quarter-day', scheduling: HOURLY });
    expect(gantt.zoomTo(100)).toMatchObject({ reason: 'zoom' });
    expect([scaleOf(gantt), gantt.getSnapshot().zoom]).toEqual([96, 100]);
    // The same level: nothing to scroll, the request is still the one shown.
    const shown = gantt.getSnapshot();
    expect(gantt.zoomTo(101)).toBeUndefined();
    expect(gantt.getSnapshot()).not.toBe(shown);
    expect([scaleOf(gantt), gantt.getSnapshot().zoom]).toEqual([96, 101]);
    gantt.setViewMode('day');
    expect([scaleOf(gantt), gantt.getSnapshot().zoom]).toEqual([40, undefined]);
  });

  it('FR-SCALE-11: a new snap or data step moves the scale to a level, around the centre', () => {
    const gantt = chart({ viewMode: 'quarter-day', scroll: { initial: '2026-03-09' } });
    expect(scaleOf(gantt)).toBe(160);
    const centre = dateAt(gantt, WIDTH / 2);
    const ids: number[] = [];
    gantt.on('viewModeChange', () => ids.push(1));
    gantt.setOptions({ scheduling: HOURLY });
    expect(scaleOf(gantt)).toBe(168);
    expect(gantt.getSnapshot().scrollRequest).toMatchObject({ reason: 'options' });
    expect(Math.abs(xOf(gantt, centre) - WIDTH / 2)).toBeLessThan(1e-6);
    expect(ids).toEqual([]);
  });

  it('FR-SCALE-11: the level follows the scale asked for, not the last level', () => {
    const gantt = chart({ viewMode: 'quarter-day' });
    gantt.zoomTo(100);
    expect(scaleOf(gantt)).toBe(100);
    gantt.setOptions({ scheduling: HOURLY });
    expect(scaleOf(gantt)).toBe(96);
    gantt.setOptions({ scheduling: { granularity: '1d' } });
    expect(scaleOf(gantt)).toBe(100);
  });

  it('FR-SCALE-7: min and max bound every scale, the view mode and zoomTo', () => {
    const gantt = chart({ zoom: { min: 10, max: 50 } });
    expect(scaleOf(gantt)).toBe(40);
    gantt.zoomTo(500);
    expect(scaleOf(gantt)).toBe(50);
    gantt.zoomTo(0.5);
    expect(scaleOf(gantt)).toBe(10);
    gantt.setViewMode('year');
    expect(scaleOf(gantt)).toBe(10);
    // The options are merged field by field.
    gantt.setOptions({ zoom: { min: 20 } });
    expect(scaleOf(gantt)).toBe(20);
    gantt.setOptions({ zoom: undefined });
    expect(scaleOf(gantt)).toBe(1);
  });

  it('FR-SCALE-12: strict keeps one data step at whole px, minBarWidth at least', () => {
    expect(scaleOf(chart({ viewMode: 'year', zoom: { strict: true } }))).toBe(4);
    const hourly = chart({ viewMode: 'month', scheduling: HOURLY, zoom: { strict: true } });
    expect(scaleOf(hourly)).toBe(96);
    hourly.setOptions({ zoom: { minBarWidth: 2 } });
    expect(scaleOf(hourly)).toBe(48);
    hourly.setOptions({ zoom: { strict: false } });
    expect(scaleOf(hourly)).toBe(4);
  });

  it('FR-SCALE-13: far out, a short bar keeps minBarWidth, still moves and cannot be resized', async () => {
    const tasks: readonly Task[] = deepFreeze([
      { id: 'short', name: 'Short', start: '2026-03-02T00:00', end: '2026-03-02T12:00' },
    ]);
    const gantt = chart({
      tasks,
      viewMode: 'month',
      scheduling: HOURLY,
      scroll: { initial: 'start' },
    });
    const bar = gantt.getSnapshot().layout.getBarRect('short')!;
    expect(bar).toMatchObject({ width: 4, widened: true });
    const x = bar.x - gantt.getSnapshot().timeline.scrollLeft + 0.5;
    const y =
      bar.y + 5 + gantt.getSnapshot().layoutOptions.headerRowHeights.reduce((a, b) => a + b, 0);
    gantt.send({ type: 'move', pointerId: 1, x, y, time: 0 });
    expect(gantt.getSnapshot().feedback.cursor).not.toMatch(/resize/);
    await gantt.nudge('short', 'resize-end', 1);
    expect(gantt.getSnapshot().state.tasks[0]!.end).not.toBe('2026-03-02T12:00');

    gantt.setOptions({ zoom: { minBarWidth: 8 } });
    expect(gantt.getSnapshot().layout.getBarRect('short')).toMatchObject({ width: 8 });
    gantt.zoomTo(48);
    expect(gantt.getSnapshot().layout.getBarRect('short')).toMatchObject({ widened: false });
  });

  it('FR-SCALE-11: unusable zoom options are reported and replaced', () => {
    const gantt = chart({ zoom: { minBarWidth: 1.4, min: -1, max: Number.NaN, wheel: true } });
    expect(gantt.getIssues().options.map((found) => [found.path, found.code])).toEqual([
      ['zoom.minBarWidth', 'invalid-option'],
      ['zoom.min', 'invalid-option'],
      ['zoom.max', 'invalid-option'],
    ]);
    expect(scaleOf(gantt)).toBe(40);
    expect(gantt.setOptions({ zoom: { minBarWidth: 6.5 } })).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'zoom.minBarWidth' })]),
    );
    expect(gantt.setOptions({ zoom: undefined })).toEqual([]);
    expect(gantt.setOptions({ zoom: 5 as never }).map((found) => found.path)).toEqual(['zoom']);
  });

  it('FR-SCALE-11: a flag given for a number is reported, not read as one', () => {
    const gantt = chart({ zoom: { minBarWidth: true, min: false, max: true } as never });
    expect(gantt.getIssues().options.map((found) => found.path)).toEqual([
      'zoom.minBarWidth',
      'zoom.min',
      'zoom.max',
    ]);
    expect(scaleOf(gantt)).toBe(40);
    expect(gantt.getSnapshot().layout.getBarRect('design')!.width).toBeTypeOf('number');
  });
});

describe('createGanttCore: zoom anchor', () => {
  /** A scroller that reports whole pixels, as browsers do. */
  function report(gantt: GanttCore): void {
    const request = gantt.getSnapshot().scrollRequest!;
    gantt.scroll({ left: Math.floor(request.left!), top: 0 });
  }

  it('FR-SCALE-7: many zoom steps do not drift from the date under the pointer', () => {
    // Two years of data: the content stays wider than the viewport at every step.
    const wide = { id: 'era', name: 'Era', start: '2025-03-01', end: '2027-03-01' };
    const gantt = chart({
      tasks: [...TASKS, wide],
      scheduling: HOURLY,
      scroll: { initial: '2026-03-09' },
    });
    gantt.zoomTo(48, { anchor: 333 });
    // The date the zoom keeps, taken before the scroller rounds the offset.
    const date = dateAt(gantt, 333);
    report(gantt);
    // Out and in again, level by level.
    for (const wanted of [24, 12, 8, 12, 24, 48, 96, 168, 336, 672]) {
      gantt.zoomTo(wanted, { anchor: 333 });
      report(gantt);
    }
    expect(Math.abs(xOf(gantt, date) - 333)).toBeLessThan(1.001);
    expect(Math.abs(dateAt(gantt, 333) - date)).toBeLessThan(HOUR);
  });

  it('FR-SCALE-7: a scroll of the user between zoom steps is the new anchor', () => {
    const gantt = chart({ scroll: { initial: '2026-03-09' } });
    gantt.zoomTo(80, { anchor: 100 });
    report(gantt);
    gantt.scroll({ left: gantt.getSnapshot().timeline.scrollLeft + 40, top: 0 });
    const date = dateAt(gantt, 100);
    gantt.zoomTo(160, { anchor: 100 });
    expect(Math.abs(xOf(gantt, date) - 100)).toBeLessThan(1e-6);
  });
});

describe('createGanttCore: zoomToFit', () => {
  /** Both ends of a span lie in the viewport, the same distance from its edges. */
  function expectFitted(gantt: GanttCore, from: string, to: string): void {
    const left = xOf(gantt, at(from));
    const right = xOf(gantt, at(to));
    expect(left).toBeGreaterThanOrEqual(-1e-6);
    expect(right).toBeLessThanOrEqual(WIDTH + 1e-6);
    expect(Math.abs(left - (WIDTH - right))).toBeLessThan(1e-6);
  }

  it('FR-SCALE-9: shows all tasks, centred, at the highest level that holds them', () => {
    const gantt = chart();
    const request = gantt.zoomToFit()!;
    // 2 March … 20 April are 49 days. In 800 px less a bar's height: 15 px per day.
    expect(scaleOf(gantt)).toBe(15);
    expect(request).toMatchObject({ reason: 'scroll-to', behavior: 'instant' });
    expect(request.left).toBe(gantt.getSnapshot().timeline.scrollLeft);
    expectFitted(gantt, '2026-03-02', '2026-04-20');
    expect(gantt.getSnapshot().zoom).toBe(15);
    // The milestone that ends the span is drawn whole.
    const { layout, timeline } = gantt.getSnapshot();
    const ship = layout.getBarRect('ship')!;
    expect(ship.x + ship.width - timeline.scrollLeft).toBeLessThanOrEqual(WIDTH);
  });

  it('FR-SCALE-9: fits the given tasks or the given range, a day at least', () => {
    const gantt = chart();
    gantt.zoomToFit(['build', 'tbd', 'unknown']);
    expect(scaleOf(gantt)).toBe(154);
    expectFitted(gantt, '2026-03-09', '2026-03-14');
    // The end is read like a task's: the whole of 31 March.
    gantt.zoomToFit({ start: '2026-03-01', end: '2026-03-31' }, { behavior: 'smooth' });
    expect(scaleOf(gantt)).toBe(24);
    expect(gantt.getSnapshot().scrollRequest).toMatchObject({ behavior: 'smooth' });
    // A milestone takes no time: fitted as a day.
    gantt.zoomToFit(['ship']);
    expect(scaleOf(gantt)).toBe(770);
  });

  it('FR-SCALE-9: keeps within min and max, and does nothing with nothing to fit', () => {
    const gantt = chart({ zoom: { max: 100, min: 30 } });
    gantt.zoomToFit(['design']);
    expect(scaleOf(gantt)).toBe(100);
    gantt.zoomToFit();
    expect(scaleOf(gantt)).toBe(30);
    const shown = gantt.getSnapshot();
    expect(gantt.zoomToFit([])).toBeUndefined();
    expect(gantt.zoomToFit(['tbd'])).toBeUndefined();
    expect(gantt.zoomToFit({ start: 'soon', end: 'later' })).toBeUndefined();
    expect(gantt.zoomToFit({ start: '2026-03-05', end: '2026-03-01' })).toBeUndefined();
    expect(gantt.getSnapshot()).toBe(shown);
    gantt.destroy();
    expect(gantt.zoomToFit()).toBeUndefined();
  });

  it('FR-SCALE-9: asked before the first width, the mount performs it', () => {
    const changes: RangeChangeInfo[] = [];
    const gantt = createGanttCore({
      tasks: TASKS,
      now: () => '2026-03-04',
      onRangeChange: (range) => changes.push(range),
    });
    expect(gantt.zoomToFit()).toBeUndefined();
    expect(scaleOf(gantt)).toBe(40);
    const request = gantt.setViewport({ width: WIDTH, height: 400 })!;
    expect(request).toMatchObject({ id: 1, reason: 'initial', behavior: 'instant' });
    expect(changes.map((change) => change.reason)).toEqual(['initial']);
    expect(scaleOf(gantt)).toBe(15);
    expectFitted(gantt, '2026-03-02', '2026-04-20');
  });

  it('FR-SCALE-9: asked while the chart is hidden, it waits for the width', () => {
    const gantt = chart();
    gantt.setViewport({ width: 0, height: 0 });
    expect(gantt.zoomToFit()).toBeUndefined();
    gantt.setViewport({ width: WIDTH, height: 400 });
    expect(scaleOf(gantt)).toBe(15);
    expectFitted(gantt, '2026-03-02', '2026-04-20');
    // A later call of the application replaces the one that waits.
    for (const later of [() => gantt.zoomTo(10), () => gantt.scrollToDate('2026-03-09')]) {
      gantt.zoomTo(40);
      gantt.setViewport({ width: 0, height: 0 });
      gantt.zoomToFit();
      later();
      const asked = scaleOf(gantt);
      gantt.setViewport({ width: WIDTH, height: 400 });
      expect(scaleOf(gantt)).toBe(asked);
    }
  });

  it('FR-SCALE-9: grows the infinite timeline around a range outside it', () => {
    const gantt = chart({ timeline: { infinite: true } });
    gantt.zoomToFit({ start: '2027-01-01', end: '2027-01-10' });
    expect(scaleOf(gantt)).toBe(77);
    expectFitted(gantt, '2027-01-01', '2027-01-11');
  });
});

describe('createGanttCore: zoom steps', () => {
  /** The scales `step` goes through until it says it cannot. */
  function walk(gantt: GanttCore, way: 'zoomIn' | 'zoomOut'): number[] {
    const can = way === 'zoomIn' ? 'canZoomIn' : 'canZoomOut';
    const scales = [scaleOf(gantt)];
    while (gantt[can] && scales.length < 40) {
      gantt[way]();
      scales.push(scaleOf(gantt));
    }
    return scales;
  }

  it('FR-UI-5: steps about 1.5 times apart, to ten times and a tenth of the view mode', () => {
    const gantt = chart();
    expect(scaleOf(gantt)).toBe(40);

    expect(walk(gantt, 'zoomIn')).toEqual([40, 60, 90, 135, 203, 304, 400]);
    expect(walk(gantt, 'zoomOut')).toEqual([400, 304, 203, 135, 90, 60, 40, 27, 18, 12, 8, 5, 4]);
    expect(gantt.zoomOut()).toBeUndefined();
    expect(scaleOf(gantt)).toBe(4);
  });

  it('FR-UI-5: a step out and a step in come back to the same scale', () => {
    for (const viewMode of ['hour', 'day', 'week', 'month', 'year']) {
      const gantt = chart({ viewMode });
      const home = scaleOf(gantt);
      gantt.zoomOut();
      gantt.zoomIn();
      expect(scaleOf(gantt), viewMode).toBe(home);
    }
  });

  it('FR-UI-5: from a scale between two steps the next step is on the ladder', () => {
    const gantt = chart();
    gantt.zoomTo(33);
    gantt.zoomIn();
    expect(scaleOf(gantt)).toBe(40);
    gantt.zoomTo(33);
    gantt.zoomOut();
    expect(scaleOf(gantt)).toBe(27);
  });

  it('FR-UI-5, FR-SCALE-7: zoom.min and zoom.max are the ends', () => {
    const gantt = chart({ zoom: { min: 30, max: 100 } });

    expect(walk(gantt, 'zoomIn')).toEqual([40, 60, 90, 100]);
    expect(walk(gantt, 'zoomOut')).toEqual([100, 90, 60, 40, 30]);
    expect([gantt.canZoomIn, gantt.canZoomOut]).toEqual([true, false]);
  });

  it('FR-UI-5: a step asks for a scroll around the anchor, and a destroyed chart ignores it', () => {
    const gantt = chart();
    const before = dateAt(gantt, 100);

    expect(gantt.zoomIn({ anchor: 100 })).toMatchObject({ reason: 'zoom' });
    expect(xOf(gantt, before)).toBeCloseTo(100, 6);

    gantt.destroy();
    expect(gantt.zoomIn()).toBeUndefined();
    expect(gantt.zoomOut()).toBeUndefined();
  });
});
