import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { createGanttCore } from './index';

const HOUR = 3_600_000;
const START = Date.UTC(2026, 2, 2);

/** A time of March 2026 as `updateTask` takes it: floating, to the minute. */
const iso = (minutes: number): string =>
  new Date(START + minutes * 60_000).toISOString().slice(0, 16);

const minutes = fc.integer({ min: -5000, max: 20_000 });

describe('updateTask with { snap: true }, any dates (FR-SNAP-11)', () => {
  it('FR-SNAP-11: the result is on the data step, one step long at least', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('grid' as const, 'relative' as const),
        fc.constantFrom('1h', '2h', '6h', '1d'),
        fc.integer({ min: 1, max: 100 }),
        fc.option(minutes, { nil: undefined }),
        fc.option(minutes, { nil: undefined }),
        fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
        async (mode, step, length, start, span, progress) => {
          const gantt = createGanttCore({
            tasks: [{ id: 'a', name: 'A', start: iso(600), duration: `${length}h` }],
            scheduling: { granularity: '1h', snap: { step, mode } },
          });
          const from = start ?? 600;
          const result = await gantt.updateTask(
            'a',
            {
              ...(start === undefined ? {} : { start: iso(start) }),
              ...(span === undefined ? {} : { end: iso(from + Math.abs(span) + 1) }),
              ...(progress === undefined ? {} : { progress }),
            },
            { snap: true },
          );
          if (result.status !== 'committed' && result.status !== 'unchanged') {
            throw new Error(result.status);
          }
          expect(result.issues).toEqual([]);
          if (result.status === 'committed') {
            for (const { after } of result.changeSet.changes) {
              expect([after.start % HOUR, after.endExclusive % HOUR]).toEqual([0, 0]);
            }
          }
          // The floating times, not the `Date`s of the record: an hour that the runtime zone skips
          // in spring has both its edges at the same instant.
          const { state } = gantt.getSnapshot();
          const edges = state.derived.model.taskById.get('a')!.span!;
          expect([edges.start % HOUR, edges.endExclusive % HOUR]).toEqual([0, 0]);
          expect(edges.endExclusive - edges.start).toBeGreaterThanOrEqual(HOUR);
        },
      ),
      // 2026-03-08, 02:00 to 03:00: New York skips this hour.
      { examples: [['grid', '1h', 1, 8783, 6, undefined]] },
    );
  });
});
