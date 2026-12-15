import { type BarGeometry, INTERACTION_DEFAULTS, type ResolvedHandles } from '@ganttlane/core';
import { describe, expect, it } from 'vitest';

import {
  labelRoomOf,
  stickShift,
  TOGGLE_WIDTH,
  toggleFollows,
  toggleHome,
  toggleOf,
} from './group-toggle';

/** The default handles: link handles of radius 6, their centres 16 px out. */
const HANDLES: ResolvedHandles = { ...INTERACTION_DEFAULTS.handles, progressOffset: undefined };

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
  it('FR-ROW-8: it stands at the start of a bar that has room for it', () => {
    // The resize zones lie beside the bar: the toggle and 24 px to drag by, 22 + 24.
    expect(toggleHome(bar(100, 46), HANDLES)).toEqual({ x: 100, inside: true });
    expect(toggleHome(bar(100, 480), HANDLES)).toEqual({ x: 100, inside: true });
  });

  it('FR-ROW-8: a bar narrower than that has it before the bar, clear of the link handle', () => {
    // 16 + 6 outside the start edge is where the link handle ends: the toggle ends there.
    expect(toggleHome(bar(100, 45), HANDLES)).toEqual({ x: 56, inside: false });
    expect(toggleHome(bar(100, 38), HANDLES)).toEqual({ x: 56, inside: false });
  });

  it('FR-ROW-8: a milestone, whatever its box, has it before it', () => {
    expect(toggleHome(bar(100, 70, 'milestone'), HANDLES).inside).toBe(false);
  });

  it('FR-ROW-8: wider link handles move the toggle that stands before a bar', () => {
    const wide = { ...HANDLES, linkOffset: 24, link: 8 };
    expect(toggleHome(bar(100, 30), wide).x).toBe(100 - 24 - 8 - TOGGLE_WIDTH);
  });

  it('FR-ROW-8: it is held at the edge of the view while the start is scrolled out', () => {
    const wide = bar(100, 480);
    expect(toggleOf(wide, HANDLES, 0, true)).toEqual({
      open: true,
      x: 100,
      inside: true,
      pinned: false,
      reach: 0,
      home: 100,
    });
    // At its home still: the edge is not yet past it.
    expect(toggleOf(wide, HANDLES, 100, false)).toMatchObject({ x: 100, pinned: false });
    expect(toggleOf(wide, HANDLES, 200, false)).toEqual({
      open: false,
      x: 200,
      inside: true,
      pinned: true,
      reach: 0,
      home: 100,
    });
  });

  it('FR-ROW-8: the end of the bar takes it away: it stops inside the end', () => {
    const wide = bar(100, 480);
    expect(toggleOf(wide, HANDLES, 560, true).x).toBe(580 - TOGGLE_WIDTH);
    expect(toggleOf(wide, HANDLES, 5000, true).x).toBe(580 - TOGGLE_WIDTH);
  });

  it('FR-ROW-8: a toggle before a narrow bar scrolls with it', () => {
    const narrow = bar(100, 40);
    expect(toggleOf(narrow, HANDLES, 0, true).x).toBe(56);
    expect(toggleOf(narrow, HANDLES, 120, true)).toEqual({
      open: true,
      x: 56,
      inside: false,
      pinned: false,
      reach: 0,
      home: 56,
    });
    expect(toggleFollows(narrow, HANDLES, 120)).toBe(false);
  });

  it('FR-ROW-8: it follows the view only once the edge has passed its home', () => {
    const wide = bar(100, 480);
    expect(toggleFollows(wide, HANDLES, 0)).toBe(false);
    expect(toggleFollows(wide, HANDLES, 100)).toBe(false);
    expect(toggleFollows(wide, HANDLES, 101)).toBe(true);
    expect(toggleFollows(wide, HANDLES, 5000)).toBe(true);
  });

  it('FR-ROW-8: where the browser holds it, it is told how far, from before it is needed', () => {
    const wide = bar(100, 480);
    const reach = 480 - TOGGLE_WIDTH;
    expect(toggleFollows(wide, HANDLES, 0, 99)).toBe(false);
    expect(toggleOf(wide, HANDLES, 0, true, 99)).toMatchObject({ x: 100, reach: 0 });
    expect(toggleFollows(wide, HANDLES, 0, 101)).toBe(true);
    expect(toggleOf(wide, HANDLES, 0, true, 101)).toMatchObject({ x: 100, reach, home: 100 });
    expect(toggleOf(wide, HANDLES, 200, true, 101)).toMatchObject({ x: 200, reach, home: 100 });
    expect(toggleOf(bar(100, 40), HANDLES, 200, true, 101).reach).toBe(0);
  });

  it('FR-ROW-8: a label inside has what is left of the bar past the toggle', () => {
    const wide = bar(100, 480);
    expect(labelRoomOf(wide, undefined)).toBe(wide);
    const toggle = toggleOf(wide, HANDLES, 0, true);
    expect(labelRoomOf(wide, toggle)).toEqual({ x: 122, y: 9, width: 458, height: 30 });
    // A toggle before the bar takes nothing from it.
    const narrow = bar(100, 40);
    expect(labelRoomOf(narrow, toggleOf(narrow, HANDLES, 0, true))).toBe(narrow);
  });

  it('FR-ROW-8, FR-BAR-8: a sticky label stays clear of the toggle at the edge', () => {
    const room = { x: 122, y: 9, width: 458, height: 30 };
    // The edge and the toggle are still short of the room: nothing moves.
    expect(stickShift(room, 0)).toBe(0);
    expect(stickShift(room, 100)).toBe(0);
    expect(stickShift(room, 122)).toBe(22);
    expect(stickShift(room, 300)).toBe(200);
  });
});
