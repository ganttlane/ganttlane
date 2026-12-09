import type { BarGeometry, ResolvedHandles } from '@ganttlane/core';
import { describe, expect, it } from 'vitest';

import {
  labelRoomOf,
  stickShift,
  TOGGLE_WIDTH,
  toggleFollows,
  toggleHome,
  toggleOf,
} from './group-toggle';

/** The default handles: resize zones of 8 px, link handles of radius 6 at 10 px. */
const HANDLES: ResolvedHandles = { resize: 8, progress: 5, link: 6, linkOffset: 10 };

const bar = (x: number, width: number, kind: BarGeometry['kind'] = 'bar'): BarGeometry => ({
  id: 'g',
  rowIndex: 0,
  kind,
  x,
  y: 9,
  width,
  height: 30,
  radius: 3,
  progressWidth: 0,
});

describe('group toggle geometry (FR-ROW-8)', () => {
  it('FR-ROW-8: it stands past the start resize zone of a bar that has room for it', () => {
    // Two zones, the toggle and 24 px to drag by: 8 + 22 + 8 + 24.
    expect(toggleHome(bar(100, 62), HANDLES)).toEqual({ x: 108, inside: true });
    expect(toggleHome(bar(100, 480), HANDLES)).toEqual({ x: 108, inside: true });
  });

  it('FR-ROW-8: a bar narrower than that has it before the bar, clear of the link handle', () => {
    // 10 + 6 outside the start edge is where the link handle ends: the toggle ends there.
    expect(toggleHome(bar(100, 61), HANDLES)).toEqual({ x: 62, inside: false });
    expect(toggleHome(bar(100, 38), HANDLES)).toEqual({ x: 62, inside: false });
  });

  it('FR-ROW-8: a milestone, whatever its box, has it before it', () => {
    expect(toggleHome(bar(100, 70, 'milestone'), HANDLES).inside).toBe(false);
  });

  it('FR-ROW-8: wider handles ask for more room and move the toggle', () => {
    const wide = { ...HANDLES, resize: 20, linkOffset: 14, link: 8 };
    expect(toggleHome(bar(100, 85), wide).inside).toBe(false);
    expect(toggleHome(bar(100, 86), wide)).toEqual({ x: 120, inside: true });
    expect(toggleHome(bar(100, 30), wide).x).toBe(100 - 14 - 8 - TOGGLE_WIDTH);
  });

  it('FR-ROW-8: it is held 3 px from the edge of the view while the start is scrolled out', () => {
    const wide = bar(100, 480);
    expect(toggleOf(wide, HANDLES, 0, true)).toEqual({
      open: true,
      x: 108,
      inside: true,
      pinned: false,
    });
    // At its home still: the edge plus the gap is not yet past it.
    expect(toggleOf(wide, HANDLES, 105, false)).toMatchObject({ x: 108, pinned: false });
    expect(toggleOf(wide, HANDLES, 200, false)).toEqual({
      open: false,
      x: 203,
      inside: true,
      pinned: true,
    });
  });

  it('FR-ROW-8: the end of the bar takes it away: it stops 3 px before the end', () => {
    const wide = bar(100, 480);
    expect(toggleOf(wide, HANDLES, 560, true).x).toBe(580 - TOGGLE_WIDTH - 3);
    expect(toggleOf(wide, HANDLES, 5000, true).x).toBe(580 - TOGGLE_WIDTH - 3);
  });

  it('FR-ROW-8: a toggle before a narrow bar scrolls with it', () => {
    const narrow = bar(100, 40);
    expect(toggleOf(narrow, HANDLES, 0, true).x).toBe(62);
    expect(toggleOf(narrow, HANDLES, 120, true)).toEqual({
      open: true,
      x: 62,
      inside: false,
      pinned: false,
    });
    expect(toggleFollows(narrow, HANDLES, 120)).toBe(false);
  });

  it('FR-ROW-8: it follows the view only once the edge has passed its home', () => {
    const wide = bar(100, 480);
    expect(toggleFollows(wide, HANDLES, 0)).toBe(false);
    expect(toggleFollows(wide, HANDLES, 105)).toBe(false);
    expect(toggleFollows(wide, HANDLES, 106)).toBe(true);
    expect(toggleFollows(wide, HANDLES, 5000)).toBe(true);
  });

  it('FR-ROW-8: a label inside has what is left of the bar past the toggle', () => {
    const wide = bar(100, 480);
    expect(labelRoomOf(wide, undefined, HANDLES)).toBe(wide);
    const toggle = toggleOf(wide, HANDLES, 0, true);
    expect(labelRoomOf(wide, toggle, HANDLES)).toEqual({ x: 130, y: 9, width: 450, height: 30 });
    // A toggle before the bar takes nothing from it.
    const narrow = bar(100, 40);
    expect(labelRoomOf(narrow, toggleOf(narrow, HANDLES, 0, true), HANDLES)).toBe(narrow);
  });

  it('FR-ROW-8, FR-BAR-8: a sticky label stays clear of the toggle at the edge', () => {
    const room = { x: 130, y: 9, width: 450, height: 30 };
    // The edge plus the gap and the toggle is still short of the room: nothing moves.
    expect(stickShift(room, 0)).toBe(0);
    expect(stickShift(room, 100)).toBe(0);
    expect(stickShift(room, 130)).toBe(25);
    expect(stickShift(room, 300)).toBe(195);
  });
});
