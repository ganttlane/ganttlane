import { deepFreeze } from '@ganttlane/fixtures';
import { describe, expect, it } from 'vitest';

import { createWorkCalendar } from '../calendar';
import { buildHierarchy, visibleRows } from '../hierarchy';
import { createLayout, type Layout, layoutRows } from '../layout';
import { normalizeModel, type Task } from '../model';
import { createTimeScale } from '../scale';
import { parseDateInput } from '../time';
import {
  barHandles,
  type HandleOptions,
  type HitTarget,
  hitTest,
  type HitTestInput,
  INTERACTION_DEFAULTS,
  type TaskPermissions,
} from './index';

const { calendar } = createWorkCalendar();

/**
 * Day scale, 40 px per day from 2026-03-01, granularity 1 h; rows 48 px with 30 px bars (rows at y 0, 48, 96, 144,
 * bars 9 px below the row top):
 * - `a` 03-02 … 03-06 at 50 %: x 40 … 240, done part 100 px;
 * - `m` milestone 03-04: a 30 px diamond box, x 105 … 135;
 * - `n` 03-02 00:00 … 06:00: x 40 … 50, all of it body (the resize zones lie beside the bar);
 * - `p` placeholder: no bar.
 */
const TASKS: readonly Task[] = deepFreeze([
  { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-06', progress: 50 },
  { id: 'm', name: 'M', type: 'milestone', start: '2026-03-04' },
  { id: 'n', name: 'N', start: '2026-03-02T00:00', end: '2026-03-02T06:00' },
  { id: 'p', name: 'P', type: 'placeholder' },
]);

function layoutOf(tasks: readonly Task[]): Layout {
  const model = normalizeModel({ tasks }, { calendar, granularity: '1h' });
  const parsed = parseDateInput('2026-03-01');
  if (!parsed.ok) throw new Error(parsed.issue.message);
  const scale = createTimeScale({ origin: parsed.value.value, pxPerDay: 40 });
  const rows = layoutRows(visibleRows(buildHierarchy(model), 'all'));
  return createLayout({ rows, tasks: model.taskById, scale });
}

const layout = layoutOf(TASKS);

function text(target: HitTarget): string {
  switch (target.kind) {
    case 'task':
      return `${target.id}:${target.part}`;
    case 'link':
      return `link:${target.id}`;
    case 'empty':
      return target.rowId === undefined ? 'empty' : `empty:${target.rowId}`;
  }
}

describe('widened bars', () => {
  it('FR-SCALE-13: a widened bar has link handles but no resize or progress handle', () => {
    const model = normalizeModel(
      { tasks: [{ id: 'w', name: 'W', start: '2026-03-02T00:00', end: '2026-03-02T03:00' }] },
      { calendar, granularity: '1h' },
    );
    const parsed = parseDateInput('2026-03-01');
    if (!parsed.ok) throw new Error(parsed.issue.message);
    const scale = createTimeScale({ origin: parsed.value.value, pxPerDay: 40 });
    const rows = layoutRows(visibleRows(buildHierarchy(model), 'all'));
    const widened = createLayout({ rows, tasks: model.taskById, scale, minBarWidth: 12 });
    const bar = widened.getBarRect('w')!;
    expect(bar).toMatchObject({ x: 40, width: 12, widened: true });
    const handles = barHandles(bar);
    expect(handles.resizeStart).toBeUndefined();
    expect(handles.resizeEnd).toBeUndefined();
    expect(handles.progress).toBeUndefined();
    expect(handles.linkEnd).toBeDefined();
    // Both edges and the bottom, where the progress handle would be, are the body.
    for (const x of [40, 46, 51.5]) {
      expect(text(hitTest({ x, y: 24 }, { layout: widened })), `${x}`).toBe('w:body');
    }
    expect(text(hitTest({ x: 40, y: 38 }, { layout: widened }))).toBe('w:body');
  });
});

describe('hitTest', () => {
  const cases: readonly (readonly [string, number, number, string])[] = [
    ['the body', 140, 24, 'a:body'],
    ['the first pixel of the body', 40.5, 24, 'a:body'],
    ['the start resize zone, beside the bar', 35, 24, 'a:resize-start'],
    ['the end resize zone, beside the bar', 245, 24, 'a:resize-end'],
    ['the progress handle below the bar', 140, 42, 'a:progress'],
    ['the progress handle inside the bar', 144, 36, 'a:progress'],
    ['the start link handle', 24, 24, 'a:link-start'],
    ['the end link handle', 256, 24, 'a:link-end'],
    ['the edge of a link handle', 262, 24, 'a:link-end'],
    ['the corner of a link handle (a square box)', 261, 29, 'a:link-end'],
    ['outside a link handle', 266, 24, 'empty:a'],
    ['empty space left of the bar', 10, 24, 'empty:a'],
    ['the row above the bar', 140, 5, 'empty:a'],
    ['above the rows', 140, -1, 'empty'],
    ['below the rows', 140, 400, 'empty'],
    ['a milestone body (no resize zones)', 106, 72, 'm:body'],
    ['a milestone bottom (no progress)', 120, 86, 'm:body'],
    ['beside a milestone (no resize zones)', 100, 72, 'empty:m'],
    ['a milestone link handle', 89, 72, 'm:link-start'],
    ['a narrow bar: its start zone', 35, 120, 'n:resize-start'],
    ['a narrow bar: all of it moves', 41, 120, 'n:body'],
    ['a narrow bar: its end zone', 55, 120, 'n:resize-end'],
    ['a row without a bar', 45, 168, 'empty:p'],
  ];

  it.each(cases)('FR-EDIT-1: finds %s', (_name, x, y, expected) => {
    expect(text(hitTest({ x, y }, { layout }))).toBe(expected);
  });

  it('FR-EDIT-1: no pixel between the link handle and the bar answers to nothing', () => {
    for (let x = 18; x < 40; x += 0.5) {
      expect(text(hitTest({ x, y: 24 }, { layout })), `${x}`).toMatch(/^a:(link|resize)-start$/);
    }
    for (let x = 240.5; x <= 262; x += 0.5) {
      expect(text(hitTest({ x, y: 24 }, { layout })), `${x}`).toMatch(/^a:(link|resize)-end$/);
    }
  });

  it('FR-EDIT-1: the pointer finds a zone at least 8 px wide, however thin the mark is', () => {
    const bar = layout.getBarRect('a')!;
    const handles = barHandles(bar);
    expect(handles.resizeStart!.width).toBeGreaterThanOrEqual(8);
    expect(handles.grips.resizeStart!.width).toBeLessThan(handles.resizeStart!.width);
    expect(handles.progress!.width).toBeGreaterThanOrEqual(8);
    expect(handles.grips.progress!.width).toBeLessThan(handles.progress!.width);
  });

  it('FR-EDIT-7: skips the handles of what is not allowed', () => {
    const allowed: TaskPermissions = { move: true, resize: false, progress: false, link: false };
    const input: HitTestInput = { layout, permissions: () => allowed };
    const hits = [
      [35, 24],
      [245, 24],
      [144, 36],
      [140, 42],
      [24, 24],
      [256, 24],
    ].map(([x, y]) => text(hitTest({ x: x!, y: y! }, input)));
    expect(hits).toEqual(['empty:a', 'empty:a', 'a:body', 'empty:a', 'empty:a', 'empty:a']);
    expect(text(hitTest({ x: 35, y: 24 }, { layout, permissions: () => undefined }))).toBe(
      'a:resize-start',
    );
  });

  it('honours custom handle sizes', () => {
    const handles = { resize: 20, link: 3, linkOffset: 4, progress: 2 };
    expect(text(hitTest({ x: 25, y: 24 }, { layout, handles }))).toBe('a:resize-start');
    expect(text(hitTest({ x: 15, y: 24 }, { layout, handles }))).toBe('empty:a');
    expect(text(hitTest({ x: 36, y: 24 }, { layout, handles }))).toBe('a:link-start');
    expect(text(hitTest({ x: 124, y: 36 }, { layout, handles }))).toBe('a:body');
    expect(text(hitTest({ x: 140, y: 40 }, { layout, handles }))).toBe('a:progress');
    expect(text(hitTest({ x: 130, y: 38 }, { layout, handles }))).toBe('a:body');
  });
});

describe('barHandles', () => {
  it('FR-EDIT-1: places the handles of a bar with the default sizes', () => {
    const bar = layout.getBarRect('a')!;
    expect(INTERACTION_DEFAULTS.handles).toEqual({
      resize: 12,
      progress: 7,
      link: 6,
      linkOffset: 18,
      gripWidth: 3,
      gripGap: 4,
      gripLine: 2,
      resizeHeight: 0,
      progressHeight: 14,
      labelHeight: 0,
    });
    expect(barHandles(bar)).toEqual({
      resizeStart: { x: 28, y: 9, width: 12, height: 30 },
      resizeEnd: { x: 240, y: 9, width: 12, height: 30 },
      progress: { x: 133, y: 32, width: 14, height: 14 },
      grips: {
        resizeStart: { x: 33, y: 9, width: 3, height: 30 },
        resizeEnd: { x: 244, y: 9, width: 3, height: 30 },
        progress: { x: 138.5, y: 32, width: 3, height: 14 },
      },
      linkStart: { x: 16, y: 18, width: 12, height: 12 },
      linkEnd: { x: 252, y: 18, width: 12, height: 12 },
    });
    expect(Object.isFrozen(barHandles(bar))).toBe(true);
  });

  it('FR-EDIT-1: the marks follow their sizes, centred on the bar', () => {
    const bar = layout.getBarRect('a')!;
    const handles = barHandles(bar, {
      gripWidth: 5,
      gripGap: 2,
      resizeHeight: 20,
      progressHeight: 10,
      link: 4,
      linkOffset: 12,
    });
    expect(handles.grips.resizeStart).toEqual({ x: 33, y: 14, width: 5, height: 20 });
    expect(handles.grips.resizeEnd).toEqual({ x: 242, y: 14, width: 5, height: 20 });
    // Taller than the bar: the zone covers the mark.
    expect(barHandles(bar, { resizeHeight: 40 }).resizeStart).toMatchObject({ y: 4, height: 40 });
    expect(handles.grips.progress).toEqual({ x: 137.5, y: 34, width: 5, height: 10 });
    expect(handles.linkStart).toEqual({ x: 24, y: 20, width: 8, height: 8 });
  });

  it('FR-EDIT-1: the progress handle keeps off the label: moved down by what the line takes', () => {
    const bar = layout.getBarRect('a')!;
    // A 30 px bar, a 15 px line: 7.5 px free above the border, the handle is 7 px high above it.
    expect(barHandles(bar, { labelHeight: 15 }).grips.progress).toMatchObject({ y: 32 });
    // A 24 px line leaves 3 px: the handle moves down by 4.
    expect(barHandles(bar, { labelHeight: 24 }).grips.progress).toMatchObject({ y: 36 });
    // The offset given wins over what is worked out.
    expect(barHandles(bar, { labelHeight: 24, progressOffset: 1 }).grips.progress).toMatchObject({
      y: 33,
    });
    expect(barHandles(bar, { progressOffset: 0, labelHeight: 24 }).grips.progress).toMatchObject({
      y: 32,
    });
  });

  it('FR-EDIT-1: the progress handle never leaves its row: it is cut at the row, then shorter', () => {
    const bar = layout.getBarRect('a')!; // y 9 … 39 in a row of 48 px
    const bottom = (clearance: number | undefined, options: HandleOptions = {}): number[] => {
      const { progress, grips } = barHandles({ ...bar, clearance }, options);
      return [grips.progress!, progress!].flatMap((box) => [box.y, box.y + box.height]);
    };
    // Room for half of it and its line: as without a row.
    expect(bottom(9)).toEqual([32, 46, 32, 46]);
    expect(bottom(undefined)).toEqual([32, 46, 32, 46]);
    // 5 px under the bar, 1 of them for the line.
    expect(bottom(5)).toEqual([32, 43, 32, 43]);
    expect(bottom(5, { gripLine: 4 })).toEqual([32, 42, 32, 42]);
    // The label pushes it down, the row holds it: shorter, but a mark of 6 px in a zone of 8.
    expect(bottom(5, { labelHeight: 28 })).toEqual([37, 43, 35, 43]);
    // An offset given does not take it out of the row either.
    expect(bottom(5, { progressOffset: 20 })).toEqual([37, 43, 35, 43]);
    // A bar as tall as its row.
    expect(bottom(0)).toEqual([32, 38, 30, 38]);
  });

  it('FR-EDIT-1: the space is the same on both sides of a resize handle, lines included', () => {
    const bar = layout.getBarRect('a')!;
    const { grips, linkEnd } = barHandles(bar);
    const half = INTERACTION_DEFAULTS.handles.gripLine / 2;
    const grip = grips.resizeEnd!;
    expect(grip.x - half - (bar.x + bar.width)).toBe(
      linkEnd.x - half - (grip.x + grip.width + half),
    );
  });

  it('FR-EDIT-1: the same handles on the other side: the start and the end are mirrored', () => {
    const bar = layout.getBarRect('a')!;
    const handles = barHandles(bar);
    const left = bar.x - handles.resizeStart!.x - handles.resizeStart!.width;
    const right = handles.resizeEnd!.x - (bar.x + bar.width);
    expect(left).toBe(right);
    expect(bar.x - handles.grips.resizeStart!.x - handles.grips.resizeStart!.width).toBe(
      handles.grips.resizeEnd!.x - (bar.x + bar.width),
    );
    expect(bar.x - handles.linkStart.x - handles.linkStart.width).toBe(
      handles.linkEnd.x - (bar.x + bar.width),
    );
  });

  it('FR-BAR-6: a milestone has link handles only', () => {
    const handles = barHandles(layout.getBarRect('m')!);
    expect(handles.resizeStart).toBeUndefined();
    expect(handles.resizeEnd).toBeUndefined();
    expect(handles.progress).toBeUndefined();
    expect(handles.linkStart).toEqual({ x: 81, y: 66, width: 12, height: 12 });
    expect(handles.grips).toEqual({
      resizeStart: undefined,
      resizeEnd: undefined,
      progress: undefined,
    });
  });

  it('a zero-width bar has no resize zones', () => {
    const zero = layoutOf([
      { id: 'z', name: 'Z', start: '2026-03-02T00:00', end: '2026-03-02T00:00' },
    ]);
    const handles = barHandles(zero.getBarRect('z')!);
    expect(handles.resizeStart).toBeUndefined();
    expect(handles.resizeEnd).toBeUndefined();
  });
});
