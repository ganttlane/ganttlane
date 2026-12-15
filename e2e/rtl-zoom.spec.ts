import type { CDPSession, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { boxOf, openEdit, pxPerDay, scroller, settled, trackErrors } from './edit-harness';

/**
 * The zoom of a chart that runs right to left (FR-I18N-3, FR-SCALE-7): Ctrl + wheel keeps the
 * date under the pointer, though the pointer is counted from the right edge and the scroller
 * counts its offset downwards from zero. The same plan as `zoom.spec.ts`.
 */
const PLAN = {
  tasks: [
    { id: 'era', name: 'Era', start: '2025-03-01', end: '2027-03-01' },
    { id: 'a', name: 'Alpha', start: '2026-03-09', end: '2026-03-20' },
  ],
  viewMode: 'day',
  calendar: { weekends: [] },
  today: '2026-03-04',
  scroll: { initial: '2026-03-02' },
  width: 1000,
  direction: 'rtl',
  zoom: { wheel: true },
} as const;

/** The date at a page x, counted from the right edge, as a person sees it. */
const dateUnder = (page: Page, pageX: number): Promise<number> =>
  scroller(page).evaluate((element, x) => {
    const hook = (
      window as unknown as {
        __ganttEdit: {
          core: { getSnapshot(): { timeline: { scale: { xToDate(x: number): number } } } };
        };
      }
    ).__ganttEdit;
    const { scale } = hook.core.getSnapshot().timeline;
    const { right } = element.getBoundingClientRect();
    return scale.xToDate(-element.scrollLeft + (right - x));
  }, pageX);

test('FR-I18N-3, FR-SCALE-7: Ctrl + wheel keeps the date under the pointer in a chart that runs right to left', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await openEdit(page, PLAN);
  await settled(page);
  await expect(page.locator('#gantt > .gantt')).toHaveAttribute('dir', 'rtl');

  const box = await boxOf(scroller(page));
  const at = { x: Math.round(box.x + box.width - 317), y: Math.round(box.y + box.height - 60) };
  await page.mouse.move(at.x, at.y);
  const under = await dateUnder(page, at.x);
  const DAY = 24 * 60 * 60 * 1000;

  const tick = async (deltaY: number): Promise<number> => {
    const before = await pxPerDay(page);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, deltaY);
    await page.keyboard.up('Control');
    await expect.poll(() => pxPerDay(page)).not.toBe(before);
    await settled(page);
    const scale = await pxPerDay(page);
    const drift = Math.abs((await dateUnder(page, at.x)) - under);
    // Within the pixel a scroller rounds to.
    expect((drift / DAY) * scale, `at ${String(scale)} px per day`).toBeLessThan(1.5);
    return scale;
  };

  const start = await pxPerDay(page);
  for (let step = 0; step < 4; step++) await tick(-100);
  expect(await pxPerDay(page)).toBeGreaterThan(start);
  for (let step = 0; step < 6; step++) await tick(100);
  expect(await pxPerDay(page)).toBeLessThan(start);
  expect(errors).toEqual([]);
});

test('FR-I18N-3, FR-SCALE-7: a pinch keeps the dates under the fingers in a chart that runs right to left', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium can send real touch input from a test');
  const context = await browser.newContext({ hasTouch: true });
  const page = await context.newPage();
  const errors = trackErrors(page);
  await openEdit(page, { ...PLAN, zoom: { pinch: true } });
  await settled(page);
  const cdp: CDPSession = await context.newCDPSession(page);
  const box = await boxOf(scroller(page));
  const right = Math.floor(box.x + box.width);
  // Distances from the right edge, in the header, whose cells are drawn anew as the scale changes.
  const y = Math.round(box.y + 20);
  const at = (x: number): { x: number; y: number } => ({ x: right - x, y });
  const DAY = 24 * 60 * 60 * 1000;
  const send = (
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number }[],
  ) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(({ x, y: py }, id) => ({ x, y: py, id })),
    });
  const still = await dateUnder(page, right - 300);
  const between = await dateUnder(page, right - 350);
  const from = [at(300), at(400)] as const;
  const to = [at(300), at(600)] as const;

  await send('touchStart', [from[0]]);
  await send('touchStart', [...from]);
  for (let step = 1; step <= 12; step++) {
    const mid = (a: number, b: number): number => a + ((b - a) * step) / 12;
    await send('touchMove', [
      { x: mid(from[0].x, to[0].x), y },
      { x: mid(from[1].x, to[1].x), y },
    ]);
  }
  await send('touchEnd', []);
  await expect.poll(() => pxPerDay(page)).toBeGreaterThan(40);
  await settled(page);

  const scale = await pxPerDay(page);
  const off = async (x: number, date: number): Promise<number> =>
    (Math.abs((await dateUnder(page, right - x)) - date) / DAY) * scale;
  // The finger that stayed is still on its date, and so is the middle between the two.
  expect(await off(300, still)).toBeLessThan(2);
  expect(await off(450, between)).toBeLessThan(2);
  expect(errors).toEqual([]);
  await context.close();
});
