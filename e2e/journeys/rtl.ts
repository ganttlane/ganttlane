/**
 * The right-to-left journeys, for every renderer (plan step 7.10b, FR-I18N-3): a chart with
 * `direction: 'rtl'` is drawn from the right, and the gestures follow what the user sees: a drag
 * to the left moves a bar later, the start handle is on the right, the progress grows to the left.
 * The data and the numbers the chart reports are the same as for a left-to-right chart.
 */
import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { boxOf, centre, changeOf, DAY, drag, expectX, press, settled } from '../edit-harness';
import type { Journey } from './journey';
import { LINKED, PLAN } from './plans';
import {
  bar,
  committed,
  datesOf,
  handle,
  linkHandle,
  linkPreview,
  root,
  scroller,
  track,
} from './support';

const RTL_PLAN = { ...PLAN, direction: 'rtl' } as const;
const RTL_LINKED = { ...LINKED, direction: 'rtl' } as const;

export const drawsRightToLeft: Journey = {
  name: 'FR-I18N-3: a chart that runs right to left puts later dates on the left, and switching the direction at runtime turns it over',
  tier: 'lifecycle',
  async run(driver) {
    const { page } = driver;
    await driver.mount(RTL_PLAN);
    await expect(root(page)).toHaveAttribute('dir', 'rtl');
    await expect(scroller(page)).toHaveAttribute('dir', 'rtl');

    // Later tasks are further to the left, and each bar's start is its right edge.
    await expect(bar(page, 'c')).toBeAttached();
    const [a, b, c] = [
      await boxOf(track(page, 'a')),
      await boxOf(track(page, 'b')),
      await boxOf(track(page, 'c')),
    ];
    expect(b.x + b.width).toBeLessThan(a.x + 1);
    expect(c.x + c.width).toBeLessThan(b.x + 1);
    // The header's day cells run the same way: a later day is to the left of an earlier one.
    const cells = await page
      .locator('#gantt .gantt__header-row')
      .last()
      .locator('.gantt__header-cell')
      .evaluateAll((nodes) => nodes.slice(0, 4).map((node) => node.getBoundingClientRect().x));
    expect([...cells].sort((x, y) => y - x)).toEqual(cells);
    // The chart's own numbers do not mirror: `scrollLeft` of the snapshot counts from the start
    // edge, which is the right one, and the first bar is at a non-negative x.
    const first = (await driver.snapshot('timeline.scrollLeft')) as number;
    expect(first).toBeGreaterThanOrEqual(0);

    // A runtime switch to left to right puts the same bars in the other order, and back.
    await driver.update({ direction: 'ltr' });
    await expect(root(page)).not.toHaveAttribute('dir');
    await expectOrder(page, 'ltr');
    await driver.update({ direction: 'rtl' });
    await expect(root(page)).toHaveAttribute('dir', 'rtl');
    await expectOrder(page, 'rtl');
    await driver.update({ direction: 'auto', locale: 'ar' });
    await expect(root(page)).toHaveAttribute('dir', 'rtl');
    await driver.update({ locale: 'en' });
    await expect(root(page)).not.toHaveAttribute('dir');
  },
};

async function expectOrder(page: Page, way: 'ltr' | 'rtl'): Promise<void> {
  await expect
    .poll(async () => {
      const a = await boxOf(track(page, 'a'));
      const b = await boxOf(track(page, 'b'));
      return b.x > a.x ? 'ltr' : 'rtl';
    })
    .toBe(way);
}

export const dragsBarRightToLeft: Journey = {
  name: 'FR-I18N-3, FR-EDIT-1: dragging a bar to the left moves it later by exactly the distance, drag after drag, and the tasks linked after it follow',
  tier: 'renderer',
  async run(driver) {
    const { page } = driver;
    await driver.mount(RTL_LINKED);
    const { pxPerDay } = await driver.state();
    const before = await boxOf(track(page, 'a'));
    const successor = await boxOf(track(page, 'b'));
    const from = centre(before);

    // The very first gesture after the chart is drawn: two days to the left.
    await press(page, from, { x: from.x - 2 * pxPerDay, y: from.y });
    await expect(bar(page, 'a')).toHaveAttribute('data-dragging', '');
    await expectX(track(page, 'a'), before.x - 2 * pxPerDay);
    await expectX(track(page, 'b'), successor.x - 2 * pxPerDay);
    await page.mouse.up();
    const first = await committed(driver);
    const moved = changeOf(first, 'a');
    expect(moved.after.start - moved.before.start).toBe(2 * DAY);
    expect(moved.after.endExclusive - moved.before.endExclusive).toBe(2 * DAY);
    expect(changeOf(first, 'b').after.start - changeOf(first, 'b').before.start).toBe(2 * DAY);
    await expect
      .poll(async () => [await datesOf(driver, 'a'), await datesOf(driver, 'b')])
      .toEqual([
        { start: '2026-03-04', end: '2026-03-08' },
        { start: '2026-03-11', end: '2026-03-15' },
      ]);
    await settled(page);
    await expectX(track(page, 'a'), before.x - 2 * pxPerDay);

    // To the right, earlier: the same distance undoes it, and the next one goes on from there.
    const again = centre(await boxOf(track(page, 'a')));
    await drag(page, again, { x: again.x + 2 * pxPerDay, y: again.y });
    const second = await committed(driver, 2);
    const back = changeOf(second, 'a');
    expect(back.before.start - back.after.start).toBe(2 * DAY);
    await expect
      .poll(() => datesOf(driver, 'a'))
      .toEqual({ start: '2026-03-02', end: '2026-03-06' });
    await settled(page);
    const third = centre(await boxOf(track(page, 'a')));
    await drag(page, third, { x: third.x - 3 * pxPerDay, y: third.y }, 3);
    const last = changeOf(await committed(driver, 3), 'a');
    expect(last.after.start - last.before.start).toBe(3 * DAY);
  },
};

export const editsPartsRightToLeft: Journey = {
  name: 'FR-I18N-3, FR-EDIT-1, FR-PROG-3: the start handle is on the right and the end handle on the left, and the progress grows to the left',
  tier: 'renderer',
  async run(driver) {
    const { page } = driver;
    await driver.mount(RTL_PLAN);
    const { pxPerDay } = await driver.state();

    const start = centre(await boxOf(handle(page, 'b', 'resize-start')));
    const end = centre(await boxOf(handle(page, 'b', 'resize-end')));
    expect(start.x).toBeGreaterThan(end.x);

    // The start handle a day to the right: the task starts a day earlier, the end stays.
    await press(page, start, { x: start.x + pxPerDay, y: start.y });
    await expect(bar(page, 'b')).toHaveAttribute('data-resizing', '');
    await page.mouse.up();
    const resizedStart = changeOf(await committed(driver), 'b');
    expect(resizedStart.before.start - resizedStart.after.start).toBe(DAY);
    expect(resizedStart.after.endExclusive).toBe(resizedStart.before.endExclusive);
    await expect
      .poll(() => datesOf(driver, 'b'))
      .toEqual({ start: '2026-03-08', end: '2026-03-13' });

    // The end handle two days to the left: the end is two days later, the start stays.
    const endNow = centre(await boxOf(handle(page, 'b', 'resize-end')));
    await drag(page, endNow, { x: endNow.x - 2 * pxPerDay, y: endNow.y });
    const resizedEnd = changeOf(await committed(driver, 2), 'b');
    expect(resizedEnd.after.endExclusive - resizedEnd.before.endExclusive).toBe(2 * DAY);
    expect(resizedEnd.after.start).toBe(resizedEnd.before.start);
    await expect
      .poll(() => datesOf(driver, 'b'))
      .toEqual({ start: '2026-03-08', end: '2026-03-15' });
    await settled(page);
    expect((await boxOf(track(page, 'b'))).width).toBeCloseTo(8 * pxPerDay, -1);

    // The progress handle two of the five days to the left of the bar's start: 40 %.
    const grip = centre(await boxOf(handle(page, 'c', 'progress')));
    await drag(page, grip, { x: grip.x - 2 * pxPerDay, y: grip.y });
    const progressed = changeOf(await committed(driver, 3), 'c');
    expect(progressed.before.progress).toBe(0);
    expect(progressed.after.progress).toBeCloseTo(40, 0);
    expect(progressed.after.start).toBe(progressed.before.start);
    expect(progressed.after.endExclusive).toBe(progressed.before.endExclusive);
  },
};

export const linksRightToLeft: Journey = {
  name: 'FR-I18N-3, FR-LINK-4: a link is dragged from the end handle on the left of a bar to the bar of a later task, which is further to the left',
  tier: 'renderer',
  async run(driver) {
    const { page } = driver;
    await driver.mount(RTL_PLAN);
    const from = centre(await boxOf(linkHandle(page, 'a', 'end')));
    const target = centre(await boxOf(track(page, 'c')));
    expect(target.x).toBeLessThan(from.x);

    await press(page, from, { x: from.x - 40, y: from.y + 4 });
    await expect(linkPreview(page)).toBeAttached();
    await expect(linkPreview(page)).toHaveAttribute('data-valid', '');
    await page.mouse.move(target.x, target.y, { steps: 10 });
    await expect.poll(() => driver.snapshot('feedback.link.target')).toBe('c');
    await page.mouse.up();

    await expect.poll(() => driver.events()).toEqual(['linkCreate:a>c']);
    await expect(page.locator('#gantt .gantt__link[data-link-id="a:FS:c"]')).toBeAttached();
    // The arrow of the link points into the bar it ends at, from the right to the left.
    const link = await boxOf(page.locator('#gantt .gantt__link[data-link-id="a:FS:c"]'));
    const a = await boxOf(track(page, 'a'));
    const c = await boxOf(track(page, 'c'));
    expect(link.x).toBeLessThanOrEqual(a.x + 1);
    expect(link.x + link.width).toBeGreaterThanOrEqual(c.x + c.width - 1);
    test.info().annotations.push({ type: 'direction', description: 'rtl' });
  },
};
