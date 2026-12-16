import { expect, type Locator, type Page, test } from '@playwright/test';

import { boxOf, BUILDS, centre, drag, settled, watchPage } from './react-support';

/**
 * `<GanttBarOverlay>` and `useGanttLink` (plan step 7.20a) on `/react-overlay/`: what a browser
 * alone can say — where the panel lies beside its bar, that it follows it in a scroll and a drag,
 * what a press and the wheel over it do, that it makes the chart neither scroll nor grow, and that
 * the hover of a link reaches the hook.
 */
const GAP = 6;

const panel = (page: Page): Locator => page.getByTestId('overlay');
const bar = (page: Page, id: string): Locator =>
  page.locator(`.gantt__bar[data-task-id="${id}"] .gantt__bar-track`);
const scroller = (page: Page): Locator => page.locator('.gantt__scroller');

async function open(
  page: Page,
  params: Readonly<Record<string, string>> = {},
  base = '',
): Promise<void> {
  await page.goto(`${base}/react-overlay/?${new URLSearchParams(params).toString()}`);
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  await settled(page);
}

/** Scrolls the chart to a position and lets the chart draw it. */
async function scrollTo(page: Page, left: number, top: number): Promise<void> {
  await scroller(page).evaluate(
    (element, to) => element.scrollTo({ left: to.left, top: to.top, behavior: 'instant' }),
    { left, top },
  );
  await settled(page);
}

const position = (page: Page): Promise<{ left: number; top: number }> =>
  scroller(page).evaluate((element) => ({ left: element.scrollLeft, top: element.scrollTop }));

/** How far apart the panel stands from where `placement` says, in px. */
async function offBy(page: Page, id: string, placement: string, rtl = false): Promise<number> {
  const [track, box] = await Promise.all([boxOf(bar(page, id)), boxOf(panel(page))]);
  const right = (rect: typeof box): number => rect.x + rect.width;
  const bottom = (rect: typeof box): number => rect.y + rect.height;
  const inline = rtl ? right(box) - right(track) : box.x - track.x;
  const before = rtl ? box.x - right(track) - GAP : track.x - GAP - right(box);
  const after = rtl ? track.x - GAP - right(box) : box.x - right(track) - GAP;
  const middle = box.y + box.height / 2 - (track.y + track.height / 2);
  const gaps: Record<string, number[]> = {
    bottom: [inline, box.y - bottom(track) - GAP],
    top: [inline, track.y - GAP - bottom(box)],
    start: [before, middle],
    end: [after, middle],
  };
  return Math.max(...(gaps[placement] ?? []).map(Math.abs));
}

/** Waits for the panel to stand where it should: it follows the chart a frame behind the pointer. */
const stands = (page: Page, id: string, placement = 'bottom', rtl = false): Promise<void> =>
  expect.poll(() => offBy(page, id, placement, rtl)).toBeLessThanOrEqual(1.5);

/** Drags a bar by `dx` px and checks, before and after the release, that the panel came along. */
async function dragAlong(page: Page, dx: number, rtl: boolean): Promise<void> {
  const from = centre(await boxOf(bar(page, 'row-3')));
  const start = await boxOf(panel(page));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y, { steps: 8 });
  await expect
    .poll(async () => Math.abs((await boxOf(panel(page))).x - start.x - dx))
    .toBeLessThan(60);
  await stands(page, 'row-3', 'bottom', rtl);
  await page.mouse.up();
  await settled(page);
  await stands(page, 'row-3', 'bottom', rtl);
}

for (const direction of ['ltr', 'rtl'] as const) {
  const rtl = direction === 'rtl';
  const toward = rtl ? -1 : 1;

  test.describe(`bar overlay (${direction})`, () => {
    test(`FR-REACT-6: it stands at the named side of its bar (${direction})`, async ({ page }) => {
      const problems = watchPage(page);
      for (const placement of ['bottom', 'top', 'start', 'end']) {
        await open(page, { direction, placement, task: 'row-4' });
        // A bar far enough from the start of the chart for a panel before it.
        await scrollTo(page, toward * 30, 0);
        await stands(page, 'row-4', placement, rtl);
      }
      expect(problems.list).toEqual([]);
    });

    test(`FR-REACT-6: it follows its bar in a scroll, and is hidden out of view with what was typed kept (${direction})`, async ({
      page,
    }) => {
      await open(page, { direction });
      await stands(page, 'row-3', 'bottom', rtl);
      await panel(page).getByLabel('Note').fill('hello');
      await scrollTo(page, toward * 60, 40);
      await stands(page, 'row-3', 'bottom', rtl);

      // Under the header.
      await scrollTo(page, 0, 240);
      await expect(panel(page)).toBeHidden();
      // Out of view sideways.
      await scrollTo(page, toward * 1500, 0);
      await expect(panel(page)).toBeHidden();

      await scrollTo(page, 0, 0);
      await stands(page, 'row-3', 'bottom', rtl);
      await expect(panel(page).getByLabel('Note')).toHaveValue('hello');
    });

    test(`FR-REACT-6: it follows its bar in a drag (${direction})`, async ({ page }) => {
      await open(page, { direction });
      await dragAlong(page, toward * 120, rtl);
    });
  });
}

test.describe('bar overlay: the pointer and the wheel', () => {
  test('FR-REACT-6: a press in it starts no drag and keeps the selection', async ({ page }) => {
    await open(page);
    await bar(page, 'row-1').click();
    await expect(page.getByTestId('selection')).toHaveText('row-1');

    await panel(page).getByRole('button').click();
    await expect(panel(page).getByRole('button')).toHaveText('Pressed 1');
    await panel(page).getByLabel('Note').click();
    await expect(panel(page).getByLabel('Note')).toBeFocused();
    await expect(page.getByTestId('selection')).toHaveText('row-1');

    const before = await boxOf(bar(page, 'row-3'));
    const from = centre(await boxOf(panel(page).locator('strong')));
    await drag(page, from, { x: from.x + 120, y: from.y });
    await settled(page);
    expect((await boxOf(bar(page, 'row-3'))).x).toBeCloseTo(before.x, 0);
    await expect(page.getByTestId('selection')).toHaveText('row-1');
  });

  test('FR-REACT-6: the wheel over it scrolls the chart', async ({ page }) => {
    await open(page);
    const over = centre(await boxOf(panel(page)));
    await page.mouse.move(over.x, over.y);
    await page.mouse.wheel(0, 30);
    await expect.poll(async () => (await position(page)).top).toBeGreaterThan(0);
    await settled(page);
    await stands(page, 'row-3');
    const again = centre(await boxOf(panel(page)));
    await page.mouse.move(again.x, again.y);
    await page.mouse.wheel(40, 0);
    await expect.poll(async () => (await position(page)).left).toBeGreaterThan(0);
  });

  test('FR-REACT-6: it makes the chart neither scroll nor grow', async ({ page }) => {
    const measure = async (task: string): Promise<unknown> => {
      await open(page, { task });
      await scrollTo(page, 100_000, 100_000);
      if (task !== '') await expect(panel(page)).toBeVisible();
      return {
        scroller: await scroller(page).evaluate((element) => [
          element.scrollWidth,
          element.scrollHeight,
          element.clientWidth,
          element.clientHeight,
        ]),
        chart: await boxOf(page.locator('.overlay-chart')),
      };
    };
    // The panel of the last row reaches under the chart, and its end past the side of it.
    expect(await measure('row-19')).toEqual(await measure(''));
  });

  test('FR-REACT-6: with an auto height it is hidden once the page scrolls its bar under the header', async ({
    page,
  }) => {
    await open(page, { height: 'auto' });
    await stands(page, 'row-3');
    const track = await boxOf(bar(page, 'row-3'));
    // The bar at the top of the window, where the header of the chart stays.
    await page.evaluate((top) => window.scrollBy({ top, behavior: 'instant' }), track.y - 5);
    await expect(panel(page)).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    // The chart learns of the page's scroll a frame later.
    await expect(panel(page)).toBeVisible();
    await stands(page, 'row-3');
  });

  test('FR-REACT-6: useGanttLink tells the hover and the selection of a link', async ({ page }) => {
    await open(page);
    const state = page.getByTestId('link-state');
    await expect(state).toHaveText('drawn=true hovered=false selected=false');
    const on = await page.locator('.gantt__link-hit').evaluate((element) => {
      const path = element as SVGPathElement;
      const point = path
        .getPointAtLength(path.getTotalLength() / 2)
        .matrixTransform(path.getScreenCTM()!);
      return { x: point.x, y: point.y };
    });
    await page.mouse.move(on.x, on.y);
    await expect(state).toHaveText('drawn=true hovered=true selected=false');
    await page.mouse.click(on.x, on.y);
    await expect(state).toHaveText('drawn=true hovered=true selected=true');
    await page.mouse.move(on.x, on.y + 150);
    await expect(state).toHaveText('drawn=true hovered=false selected=true');
  });
});

for (const build of BUILDS.slice(1)) {
  test(`FR-REACT-5: the overlay stands and follows under StrictMode (${build.name})`, async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, {}, build.base);
    await expect(panel(page)).toHaveCount(1);
    await stands(page, 'row-3');
    await scrollTo(page, 60, 40);
    await stands(page, 'row-3');
    expect(problems.list).toEqual([]);
  });
}
