/**
 * Zoom levels: the values `pxPerDay` takes. A scale between two levels would make the same drag of
 * one pixel move a task by different numbers of snap steps, so the chart never stands there.
 */

import { DAY } from '../time';
import type { ResolvedSnap } from './snap';

/** The narrowest bar in px (`zoom.minBarWidth`) unless set. */
export const MIN_BAR_WIDTH = 4;

/** What bounds the levels: the checked `zoom` options. */
export interface ZoomRules {
  /** Whether one data step is a whole number of px, `minBarWidth` at least. */
  readonly strict?: boolean | undefined;
  /** The fewest px of a data step in strict mode; default {@link MIN_BAR_WIDTH}. */
  readonly minBarWidth?: number | undefined;
  /** The lowest `pxPerDay`. */
  readonly min?: number | undefined;
  /** The highest `pxPerDay`; `min` wins over it. */
  readonly max?: number | undefined;
}

/**
 * The step lengths in ms the free levels are made of: one per interaction. A step that is off is
 * the data step; months, quarters and years have no fixed length and count as a day. With
 * `keepDayPrecision` a day task drags in whole days, so each step counts rounded up to days too.
 */
function levelSteps(snap: ResolvedSnap): number[] {
  const { move, resize, progress, granularity, keepDayPrecision } = snap;
  return [move, resize, progress].flatMap((rule) => {
    const ms =
      rule === false
        ? granularity.ms
        : rule.kind === 'fixed'
          ? rule.ms
          : (rule.unit === 'week' ? 7 * rule.count : 1) * DAY;
    return keepDayPrecision ? [ms, Math.ceil(ms / DAY) * DAY] : ms;
  });
}

/**
 * The zoom level at or next to `pxPerDay`. On a level every step is a whole number of px, or one px
 * is a whole number of steps. With `strict` the step is the data step alone, and it is a whole
 * number of px, `minBarWidth` at least.
 *
 * @param pxPerDay - The scale asked for.
 * @param way - `-1`: the highest level not above it; `1`: the lowest not below; `0`: the nearest by
 * ratio.
 * @param snap - The resolved snap of the view mode, with the data step.
 * @param rules - The `zoom` options; `min` and `max` are brought inward to a level.
 * @returns The level in px per day.
 */
export function zoomLevel(
  pxPerDay: number,
  way: -1 | 0 | 1,
  snap: ResolvedSnap,
  rules: ZoomRules = {},
): number {
  const { strict, minBarWidth = MIN_BAR_WIDTH, min, max } = rules;
  const steps = strict === true ? [snap.granularity.ms] : levelSteps(snap);
  const base = Math.min(...steps);
  const seek = (wanted: number, by: -1 | 1): number => {
    // The bounds keep the arithmetic below exact whatever is asked for.
    const finest = (Math.min(Math.max(wanted, 1e-6), 1e6) * base) / DAY;
    // Candidates are indexed so that they grow with `i`: `i` px of the finest step from 1 up,
    // `1 / (2 - i)` px of it below.
    const index = finest < 1 ? 2 - 1 / finest : finest;
    let i = by < 0 ? Math.floor(index + 1e-9) : Math.ceil(index - 1e-9);
    if (strict === true) i = Math.max(i, minBarWidth);
    for (; ; i += by) {
      const px = Math.max(i, 1);
      const ms = base * Math.max(2 - i, 1);
      // `step * px / ms` px per step: a whole number, or one over a whole number.
      if (steps.every((step) => (step * px) % ms === 0 || ms % (step * px) === 0)) {
        return (px * DAY) / ms;
      }
    }
  };
  let level: number;
  if (way !== 0) level = seek(pxPerDay, way);
  else {
    const below = seek(pxPerDay, -1);
    const above = seek(pxPerDay, 1);
    level = pxPerDay * pxPerDay < below * above ? below : above;
  }
  if (max !== undefined && level > max) level = seek(max, -1);
  if (min !== undefined && level < min) level = seek(min, 1);
  return level;
}
