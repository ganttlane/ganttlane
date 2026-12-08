import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { asDateTimeMs, DAY, type Granularity, HOUR, MINUTE, parseGranularity } from '../time';
import { type ResolvedSnap, resolveSnap, type SnapRule } from './snap';
import { createTimeScale } from './time-scale';
import { VIEW_MODE_PRESETS } from './view-modes';
import { zoomLevel } from './zoom-levels';

const WAYS = [-1, 0, 1] as const;

function granularity(input: string): Granularity {
  const parsed = parseGranularity(input);
  if (!parsed.ok) throw new Error(parsed.issue.message);
  return parsed.value;
}

/** Steps of a chart as `resolveSnap` produces them: parts of a day, whole days and weeks. */
const STEPS = [
  MINUTE,
  5 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  2 * HOUR,
  3 * HOUR,
  4 * HOUR,
  6 * HOUR,
  8 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  7 * DAY,
];

function snapOf(move: number, resize: number, progress: number): ResolvedSnap {
  const rule = (ms: number): SnapRule => ({ kind: 'fixed', ms });
  return {
    mode: 'grid',
    move: rule(move),
    resize: rule(resize),
    progress: rule(progress),
    granularity: granularity('1min'),
    keepDayPrecision: false,
  };
}

const anyStep = fc.constantFrom(...STEPS);
const anySteps = fc.tuple(anyStep, anyStep, anyStep);
const anyPxPerDay = fc.double({ min: 0.01, max: 5000, noNaN: true });

const whole = (value: number): boolean => Math.abs(value - Math.round(value)) < 1e-9 * value;

/** A step is a whole number of px, or a px a whole number of steps. */
const fits = (step: number, pxPerDay: number): boolean => {
  const px = (step * pxPerDay) / DAY;
  return px >= 1 - 1e-9 ? whole(px) : whole(1 / px);
};

/** The preset's resolved snap for a data step, as a chart has it. */
function presetSnap(id: string, step = '1d'): ResolvedSnap {
  const viewMode = VIEW_MODE_PRESETS.find((mode) => mode.id === id)!;
  return resolveSnap({ viewMode, granularity: granularity(step) }).snap;
}

describe('scale/zoom-levels', () => {
  it('FR-SCALE-11: on every level each snap step is whole px, or each px whole steps', () => {
    fc.assert(
      fc.property(anySteps, anyPxPerDay, fc.constantFrom(...WAYS), (steps, wanted, way) => {
        const level = zoomLevel(wanted, way, snapOf(...steps));
        for (const step of steps) expect(fits(step, level), `${step} at ${level}`).toBe(true);
      }),
      { numRuns: 500 },
    );
  });

  it('FR-SCALE-11: under keepDayPrecision a day task too drags evenly on every level', () => {
    fc.assert(
      fc.property(anySteps, anyPxPerDay, fc.constantFrom(...WAYS), (steps, wanted, way) => {
        const level = zoomLevel(wanted, way, { ...snapOf(...steps), keepDayPrecision: true });
        for (const step of steps) {
          expect(fits(step, level), `${step} at ${level}`).toBe(true);
          const days = Math.ceil(step / DAY) * DAY;
          expect(fits(days, level), `${days} at ${level}`).toBe(true);
        }
      }),
      { numRuns: 500 },
    );
  });

  it('FR-SCALE-11: with an hour step a day stays whole px, or a px whole days', () => {
    const levelsUpTo = (snap: ResolvedSnap, from: number, to: number): number[] => {
      const levels = [zoomLevel(from, 1, snap)];
      for (;;) {
        const next = zoomLevel(levels.at(-1)! * 1.001, 1, snap);
        if (next > to) return levels;
        levels.push(next);
      }
    };
    const hourly = presetSnap('quarter-day', '1h');
    expect(levelsUpTo(hourly, 1, 48)).toEqual([1, 2, 3, 4, 6, 8, 12, 24, 48]);
    // Without day tasks to keep whole, an hour may be any fraction of a px; from 12 up no change.
    const free = { ...hourly, keepDayPrecision: false };
    expect(levelsUpTo(free, 4, 6)).toEqual([4, 4.8, 6]);
    expect(levelsUpTo(free, 12, 200)).toEqual(levelsUpTo(hourly, 12, 200));
  });

  it('FR-SCALE-11: levels are monotonic, stay on their side and are their own level', () => {
    fc.assert(
      fc.property(anySteps, anyPxPerDay, anyPxPerDay, (steps, a, b) => {
        const snap = snapOf(...steps);
        const [low, high] = a < b ? [a, b] : [b, a];
        for (const way of WAYS) {
          const level = zoomLevel(low, way, snap);
          expect(level).toBeLessThanOrEqual(zoomLevel(high, way, snap));
          expect(zoomLevel(level, 0, snap)).toBe(level);
        }
        expect(zoomLevel(low, -1, snap)).toBeLessThanOrEqual(low * (1 + 1e-9));
        expect(zoomLevel(low, 1, snap)).toBeGreaterThanOrEqual(low * (1 - 1e-9));
      }),
      { numRuns: 300 },
    );
  });

  it('FR-SCALE-11: no level lies between the asked scale and the one given', () => {
    fc.assert(
      fc.property(
        fc.tuple(...[0, 1, 2].map(() => fc.constantFrom(...STEPS.slice(2)))),
        fc.double({ min: 0.5, max: 500, noNaN: true }),
        (steps, wanted) => {
          const [move, resize, progress] = steps as [number, number, number];
          const snap = snapOf(move, resize, progress);
          // Every level, found by trying each whole and each unit fraction of the finest step.
          const base = Math.min(...steps);
          const levels: number[] = [];
          for (let n = 1; n <= 5000; n++) {
            for (const level of [(n * DAY) / base, DAY / (n * base)]) {
              if (steps.every((step) => fits(step, level))) levels.push(level);
            }
          }
          // Within float noise of a level counts as on it.
          const below = Math.max(...levels.filter((level) => level <= wanted * (1 + 1e-9)));
          const above = Math.min(...levels.filter((level) => level >= wanted * (1 - 1e-9)));
          expect(zoomLevel(wanted, -1, snap)).toBeCloseTo(below, 9);
          expect(zoomLevel(wanted, 1, snap)).toBeCloseTo(above, 9);
          const nearest = wanted * wanted < below * above ? below : above;
          expect(zoomLevel(wanted, 0, snap)).toBeCloseTo(nearest, 9);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('FR-SCALE-11: an hour step moves quarter-day to 168 and half-day to 72 px per day', () => {
    expect(zoomLevel(160, 0, presetSnap('quarter-day', '1h'))).toBe(168);
    expect(zoomLevel(80, 0, presetSnap('half-day', '1h'))).toBe(72);
    // With a data step of a day their snap is a day, so they keep their scale.
    expect(zoomLevel(160, 0, presetSnap('quarter-day'))).toBe(160);
    expect(zoomLevel(80, 0, presetSnap('half-day'))).toBe(80);
  });

  it('FR-SCALE-11: the other presets keep their own scale', () => {
    for (const mode of VIEW_MODE_PRESETS) {
      if (mode.id === 'quarter-day' || mode.id === 'half-day') continue;
      for (const step of ['1d', '15min']) {
        expect(zoomLevel(mode.pxPerDay, 0, presetSnap(mode.id, step)), mode.id).toBe(mode.pxPerDay);
      }
    }
  });

  it('FR-SCALE-11: weeks count seven days; months and years, and a step that is off, as below', () => {
    const viewMode = VIEW_MODE_PRESETS.find((mode) => mode.id === 'month')!;
    const snap = (option: string, step = '1d'): ResolvedSnap =>
      resolveSnap({ viewMode, option, granularity: granularity(step) }).snap;
    // A week is 1 px at 1 / 7 px per day.
    expect(zoomLevel(0.15, 0, snap('1w'))).toBeCloseTo(1 / 7, 12);
    for (const calendar of ['1mo', '1q', '1y'])
      expect(zoomLevel(0.15, 0, snap(calendar))).toBe(1 / 7);
    const off = resolveSnap({
      viewMode,
      option: { step: false },
      granularity: granularity('6h'),
    }).snap;
    // Six hours: 1 / 4 of a day.
    expect(zoomLevel(5, 0, off)).toBe(4);
    expect(zoomLevel(0.9, 1, off)).toBe(1);
  });

  it('FR-SCALE-12: strict keeps a data step whole px, minBarWidth at least', () => {
    const floors = [
      ['1d', 4, 2],
      ['6h', 16, 8],
      ['1h', 96, 48],
      ['15min', 384, 192],
    ] as const;
    for (const [step, four, two] of floors) {
      const snap = presetSnap('day', step);
      expect(zoomLevel(0.001, 0, snap, { strict: true }), step).toBe(four);
      expect(zoomLevel(0.001, -1, snap, { strict: true }), step).toBe(four);
      expect(zoomLevel(0.001, 0, snap, { strict: true, minBarWidth: 2 }), step).toBe(two);
    }
  });

  it('FR-SCALE-12: every strict level is a whole number of px per data step', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('1min', '15min', '1h', '6h', '1d'),
        anyPxPerDay,
        fc.integer({ min: 2, max: 12 }),
        fc.constantFrom(...WAYS),
        (step, wanted, minBarWidth, way) => {
          const snap = presetSnap('day', step);
          const level = zoomLevel(wanted, way, snap, { strict: true, minBarWidth });
          const px = (snap.granularity.ms * level) / DAY;
          expect(whole(px)).toBe(true);
          expect(px).toBeGreaterThanOrEqual(minBarWidth - 1e-9);
        },
      ),
    );
  });

  it('FR-SCALE-7: min and max are brought inward to a level, and min wins', () => {
    const snap = presetSnap('quarter-day', '1h');
    expect(zoomLevel(1000, 0, snap, { max: 100 })).toBe(96);
    expect(zoomLevel(0.01, 0, snap, { min: 5 })).toBe(6);
    expect(zoomLevel(1000, 0, snap, { min: 200, max: 100 })).toBe(216);
    expect(zoomLevel(1000, 0, snap, { max: 100, min: 5 })).toBe(96);
  });

  it('FR-SCALE-7: any positive number gives a finite level', () => {
    const snap = presetSnap('day', '1min');
    for (const wanted of [Number.MIN_VALUE, 1e-300, 1e300, Number.MAX_VALUE]) {
      for (const way of WAYS) {
        const level = zoomLevel(wanted, way, snap);
        expect(level > 0 && Number.isFinite(level), `${wanted} ${way}`).toBe(true);
      }
    }
  });

  it('FR-SCALE-13: on a level a snap step maps to whole px, with no rounding error', () => {
    const origin = asDateTimeMs(Date.UTC(2026, 2, 1));
    for (const [step, levels] of [
      [HOUR, [24, 48, 96, 168, 384, 960]],
      [15 * MINUTE, [96, 192, 384, 960]],
    ] as const) {
      for (const pxPerDay of levels) {
        const scale = createTimeScale({ origin, pxPerDay });
        const px = (step * pxPerDay) / DAY;
        for (let k = 0; k <= 2000; k++) {
          const x = scale.dateToX(asDateTimeMs(origin + k * step));
          expect(x, `${k} at ${pxPerDay}`).toBe(k * px);
          expect(scale.xToDate(x)).toBe(origin + k * step);
        }
      }
    }
  });
});
