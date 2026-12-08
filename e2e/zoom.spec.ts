import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  bar,
  boxOf,
  centre,
  changeOf,
  committed,
  dateUnder,
  DAY,
  drag,
  HOUR,
  openEdit,
  pxPerDay,
  scroller,
  settled,
  track,
  trackErrors,
} from './edit-harness';

/**
 * E2E of the zoom (FR-SCALE-7, FR-SCALE-9, FR-SCALE-11, FR-SCALE-13): the wheel with Ctrl keeps
 * the date under the pointer, far out a drag moves a whole number of steps per pixel, and a bar
 * widened to stay visible moves but does not resize. The pinch with real touch input is in
 * `zoom-touch.spec.ts` (only Chromium can send it).
 */

const PLAN = {
  tasks: [
    // Two years around the rest: the content stays wider than the viewport at every scale here.
    { id: 'era', name: 'Era', start: '2025-03-01', end: '2027-03-01' },
    { id: 'a', name: 'Alpha', start: '2026-03-09', end: '2026-03-20' },
  ],
  viewMode: 'day',
  calendar: { weekends: [] },
  today: '2026-03-04',
  scroll: { initial: '2026-03-02' },
  width: 1000,
} as const;

/** Calls a method of the chart in the page. */
const call = (page: Page, method: 'zoomTo' | 'zoomToFit', argument?: number): Promise<void> =>
  page.evaluate(
    ([name, value]) => {
      const { chart } = (
        window as unknown as {
          __ganttEdit: { chart: Record<string, (value?: number) => void> };
        }
      ).__ganttEdit;
      chart[name]!(value);
    },
    [method, argument] as const,
  );

test.describe('Ctrl + wheel (FR-SCALE-7)', () => {
  test('FR-SCALE-7: keeps the date under the pointer, in and out, and takes the wheel', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await openEdit(page, { ...PLAN, zoom: { wheel: true } });
    await settled(page);
    await page.evaluate(() => {
      const seen: boolean[] = [];
      Object.assign(window, { wheelsTaken: seen });
      window.addEventListener('wheel', (event) => seen.push(event.defaultPrevented));
    });
    const box = await boxOf(scroller(page));
    const at = { x: Math.round(box.x + 317), y: Math.round(box.y + box.height - 60) };
    await page.mouse.move(at.x, at.y);
    const under = await dateUnder(page, at.x);

    const tick = async (deltaY: number, scale: number): Promise<void> => {
      await page.keyboard.down('Control');
      await page.mouse.wheel(0, deltaY);
      await page.keyboard.up('Control');
      await expect.poll(() => pxPerDay(page)).toBe(scale);
      await settled(page);
      const drift = Math.abs((await dateUnder(page, at.x)) - under);
      // Within the pixel a scroller rounds to.
      expect((drift / DAY) * scale, `at ${String(scale)} px per day`).toBeLessThan(1.5);
    };
    // A notch is exp(1/4) of the scale, added up and shown at the nearest whole px per day.
    for (const scale of [51, 66, 85, 109, 140]) await tick(-100, scale);
    for (const scale of [109, 85, 66, 52, 40, 31]) await tick(100, scale);

    expect(
      await page.evaluate(() => (window as unknown as { wheelsTaken: boolean[] }).wheelsTaken),
    ).toEqual(Array.from({ length: 11 }, () => true));
    expect(errors).toEqual([]);
  });

  test('FR-SCALE-7: without zoom.wheel the wheel is the page’s', async ({ page }) => {
    await openEdit(page, PLAN);
    await settled(page);
    await page.evaluate(() => {
      window.addEventListener(
        'wheel',
        (event) => {
          Object.assign(window, { wheelTaken: event.defaultPrevented });
          // Keep the browser itself from zooming the test page.
          event.preventDefault();
        },
        { passive: false },
      );
    });
    const box = await boxOf(scroller(page));
    await page.mouse.move(box.x + 300, box.y + box.height - 60);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -100);
    await page.keyboard.up('Control');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { wheelTaken?: boolean }).wheelTaken))
      .toBe(false);
    expect(await pxPerDay(page)).toBe(40);
  });
});

test.describe('far out (FR-SCALE-11, FR-SCALE-13)', () => {
  const HOURS = {
    tasks: [
      { id: 'long', name: 'Long', start: '2026-03-09T00:00', end: '2026-03-29T00:00' },
      { id: 'short', name: 'Short', start: '2026-03-16T00:00', end: '2026-03-16T06:00' },
    ],
    viewMode: 'month',
    scheduling: { granularity: '1h', snap: '1h' },
    calendar: { weekends: [] },
    today: '2026-03-04',
    scroll: { initial: 'start' },
    width: 1000,
  } as const;

  test('FR-SCALE-11: a drag moves the same number of steps for every pixel', async ({ page }) => {
    const errors = trackErrors(page);
    await openEdit(page, HOURS);
    // Four px per day: a px is six steps of an hour.
    expect(await pxPerDay(page)).toBe(4);
    let count = 0;
    for (const distance of [5, 6, 17, -9]) {
      await settled(page);
      const from = centre(await boxOf(track(page, 'long')));
      await drag(page, from, { x: from.x + distance, y: from.y });
      const change = changeOf(await committed(page, ++count), 'long');
      expect(change.after.start - change.before.start, `${String(distance)} px`).toBe(
        distance * 6 * HOUR,
      );
    }
    expect(errors).toEqual([]);
  });

  test('FR-SCALE-13: a widened bar moves but does not resize, until the zoom is in', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await openEdit(page, HOURS);
    await settled(page);
    await expect(bar(page, 'short')).toHaveAttribute('data-widened', '');
    await expect(bar(page, 'short').locator('.gantt__handle')).toHaveCount(0);
    const box = await boxOf(track(page, 'short'));
    expect(box.width).toBeCloseTo(4, 1);

    // From the very edge, where a resize zone would be.
    const edge = { x: Math.ceil(box.x), y: Math.round(box.y + box.height / 2) };
    await drag(page, edge, { x: edge.x + 8, y: edge.y });
    const changeSet = await committed(page);
    expect(changeSet.reason).toBe('move');
    const change = changeOf(changeSet, 'short');
    expect(change.after.start - change.before.start).toBe(48 * HOUR);
    expect(change.after.endExclusive - change.after.start).toBe(6 * HOUR);

    // Six hours are 24 px at 96 px per day.
    await call(page, 'zoomTo', 96);
    await expect.poll(() => pxPerDay(page)).toBe(96);
    await page.evaluate(() => {
      const { chart } = (
        window as unknown as { __ganttEdit: { chart: { scrollToTask(id: string): void } } }
      ).__ganttEdit;
      chart.scrollToTask('short');
    });
    await expect(bar(page, 'short')).not.toHaveAttribute('data-widened');
    await expect(
      bar(page, 'short').locator('.gantt__handle[data-handle="resize-end"]'),
    ).toHaveCount(1);
    expect(errors).toEqual([]);
  });
});

test.describe('presets moved to a zoom level (FR-SCALE-11)', () => {
  test('FR-SCALE-4: the hour labels fit the 36 px columns of half-day', async ({ page }) => {
    // With hour data half-day shows 72 px per day instead of 80.
    await openEdit(page, { ...PLAN, viewMode: 'half-day', scheduling: { granularity: '1h' } });
    expect(await pxPerDay(page)).toBe(72);
    const labels = page.locator('.gantt__header-row[data-unit="hour"] .gantt__header-label');
    await expect(labels.first()).toBeVisible();
    const cut = await labels.evaluateAll((all) =>
      all
        .filter((label) => {
          label.parentElement!.setAttribute('data-current', '');
          return label.scrollWidth > label.clientWidth;
        })
        .map((label) => label.textContent),
    );
    expect(cut).toEqual([]);
  });
});

test.describe('zoomToFit (FR-SCALE-9)', () => {
  test('FR-SCALE-9: all tasks are on screen, in the middle', async ({ page }) => {
    const errors = trackErrors(page);
    await openEdit(page, {
      ...PLAN,
      tasks: [
        { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06' },
        { id: 'b', name: 'Beta', start: '2026-06-08', end: '2026-06-12' },
      ],
    });
    await call(page, 'zoomToFit');
    // 103 days in 1000 px: 9 px per day.
    await expect.poll(() => pxPerDay(page)).toBe(9);
    await settled(page);
    const frame = await boxOf(scroller(page));
    const first = await boxOf(track(page, 'a'));
    const last = await boxOf(track(page, 'b'));
    const left = first.x - frame.x;
    const right = frame.x + frame.width - (last.x + last.width);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeGreaterThanOrEqual(0);
    // Centred, give or take the scrollbar.
    expect(Math.abs(left - right)).toBeLessThanOrEqual(20);
    expect(errors).toEqual([]);
  });
});
