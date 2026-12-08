import type { CDPSession } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  boxOf,
  changesOf,
  openEdit,
  type Point,
  pxPerDay,
  scroller,
  settled,
  track,
  trackErrors,
} from './edit-harness';

/**
 * E2E of the pinch (`zoom.pinch`, FR-SCALE-7) with real touch input, which only Chromium can send
 * from a test (through the DevTools protocol). Firefox and WebKit are covered by the synthetic
 * events of the unit tests only.
 */
test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'only Chromium can send real touch input from a test',
);

test.use({ hasTouch: true });

const CHART = {
  tasks: [
    // Long enough that the content stays wider than the viewport when pinched to half.
    { id: 'era', name: 'Era', start: '2025-12-01', end: '2026-09-01' },
    { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-20' },
  ],
  viewMode: 'day',
  calendar: { weekends: [] },
  today: '2026-03-04',
  scroll: { initial: '2026-03-02' },
  width: 1000,
  zoom: { pinch: true },
} as const;

/** Two fingers moving from one pair of points to another, one after the other lifting. */
async function pinch(
  cdp: CDPSession,
  from: readonly [Point, Point],
  to: readonly [Point, Point],
  steps = 12,
): Promise<void> {
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: readonly Point[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(({ x, y }, id) => ({ x, y, id })),
    });
  await send('touchStart', [from[0]]);
  await send('touchStart', from);
  for (let step = 1; step <= steps; step++) {
    const between = (a: Point, b: Point): Point => ({
      x: a.x + ((b.x - a.x) * step) / steps,
      y: a.y + ((b.y - a.y) * step) / steps,
    });
    await send('touchMove', [between(from[0], to[0]), between(from[1], to[1])]);
  }
  await send('touchEnd', []);
}

test('FR-SCALE-7: a pinch zooms the chart, not the page, and moves no task', async ({ page }) => {
  const errors = trackErrors(page);
  await openEdit(page, CHART);
  await settled(page);
  await expect(scroller(page)).toHaveAttribute('data-pinch', '');
  const cdp = await page.context().newCDPSession(page);
  const bar = await boxOf(track(page, 'a'));
  // The first finger is on a bar that can be moved.
  const y = Math.round(bar.y + bar.height / 2);
  const x = Math.round(bar.x + 100);

  await pinch(
    cdp,
    [
      { x, y },
      { x: x + 100, y },
    ],
    [
      { x: x - 50, y },
      { x: x + 150, y },
    ],
  );
  await expect.poll(() => pxPerDay(page)).toBe(80);

  await pinch(
    cdp,
    [
      { x: x - 50, y: y + 40 },
      { x: x + 150, y: y + 40 },
    ],
    [
      { x, y: y + 40 },
      { x: x + 100, y: y + 40 },
    ],
  );
  await expect.poll(() => pxPerDay(page)).toBe(40);
  await settled(page);
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  expect(await changesOf(page)).toEqual([]);
  expect(errors).toEqual([]);
});
