import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

import { BUILDS } from './react-support';

/**
 * The toolbar and the markers (plan step 7.9, FR-UI-5, FR-UI-6), on both renderers, written once:
 * `/toolbar/` is `createToolbar`, `/react-toolbar/` is `<Toolbar>`. What is checked is what a
 * browser alone can say: where the lines and their labels lie, that the keys and the focus ring
 * work, that the toolbar wraps, and axe. The pages' settings are in
 * `apps/playground/src/toolbar-plan.ts`.
 */
const RENDERERS = [
  { name: 'vanilla', path: '/toolbar/' },
  { name: 'React', path: '/react-toolbar/' },
] as const;
type Renderer = (typeof RENDERERS)[number];

/** Collects what the page logs as an error, to be checked at the end of a test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

async function open(
  page: Page,
  renderer: Renderer,
  params: Readonly<Record<string, string>> = {},
  base = '',
): Promise<void> {
  await page.goto(`${base}${renderer.path}?${new URLSearchParams(params).toString()}`);
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  await expect(page.locator('.gantt-toolbar [data-item]').first()).toBeVisible();
  // React's page sets its hook in an effect, after the commit that draws the bars.
  await page.waitForFunction(() => '__gantt' in window);
  await page.evaluate(() => document.fonts.ready);
}

const control = (page: Page, item: string): Locator =>
  page.locator(`.gantt-toolbar [data-item="${item}"]`);
const flag = (page: Page, id: string): Locator =>
  page.locator(`.gantt__marker-flag[data-marker="${id}"] > .gantt__marker-label`);
const line = (page: Page, id: string): Locator =>
  page.locator(`line.gantt__marker[data-marker="${id}"]`);
const focused = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.activeElement?.getAttribute('data-item') ?? null);

/** The scale of the chart, from the page's hook. */
const scale = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const hook = (window as unknown as { __gantt: { core: unknown } }).__gantt;
    const core = hook.core as { getSnapshot(): { timeline: { scale: { pxPerDay: number } } } };
    return core.getSnapshot().timeline.scale.pxPerDay;
  });

const scroller = (page: Page): Locator => page.locator('.gantt__scroller');
const scrollLeft = (page: Page): Promise<number> =>
  scroller(page).evaluate((element) => element.scrollLeft);

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('not in the page');
  return box;
}

const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function violations(page: Page): Promise<unknown[]> {
  const results = await new AxeBuilder({ page }).include('.plan-page').analyze();
  return results.violations.map(({ id, nodes }) => ({
    id,
    nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }));
}

for (const renderer of RENDERERS) {
  test.describe(`markers (${renderer.name})`, () => {
    test(`FR-UI-6: each label stands on its line, and the labels do not overlap (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer);

      const header = await boxOf(page.locator('.gantt__header'));
      const boxes: Box[] = [];
      for (const id of ['freeze', 'beta', 'code']) {
        const label = await boxOf(flag(page, id));
        const stroke = await boxOf(line(page, id));
        // The stem goes on from the line: the label starts where the line is.
        expect(Math.abs(label.x - (stroke.x + stroke.width / 2))).toBeLessThanOrEqual(1.5);
        expect(label.y).toBeGreaterThanOrEqual(header.y);
        expect(label.y + label.height).toBeLessThanOrEqual(header.y + header.height + 0.5);
        boxes.push(label);
      }
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) expect(overlap(a, b)).toBe(false);
      }
      expect(errors).toEqual([]);
    });

    for (const [name, params] of [
      ['rows of 20 px', { row: '20' }],
      ['a dark theme', { theme: 'dark' }],
    ] as const) {
      test(`FR-UI-6: with ${name} every label stays inside the header (${renderer.name})`, async ({
        page,
      }) => {
        await open(page, renderer, params);
        const header = await boxOf(page.locator('.gantt__header'));
        for (const id of ['freeze', 'beta', 'code']) {
          const label = await boxOf(flag(page, id));
          expect(label.y).toBeGreaterThanOrEqual(header.y - 0.5);
          expect(label.y + label.height).toBeLessThanOrEqual(header.y + header.height + 0.5);
        }
      });
    }

    test(`FR-UI-6: lines and labels scroll and zoom with the chart (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer);
      const before = await boxOf(line(page, 'code'));

      await scroller(page).evaluate((element) => {
        element.scrollLeft += 120;
      });
      await expect
        .poll(async () => (await boxOf(line(page, 'code'))).x)
        .toBeCloseTo(before.x - 120, 0);
      await expect
        .poll(async () => (await boxOf(flag(page, 'code'))).x)
        .toBeCloseTo(before.x - 119, -1);

      await control(page, 'zoomIn').click();
      await expect
        .poll(async () => {
          const stroke = await boxOf(line(page, 'code'));
          const label = await boxOf(flag(page, 'code'));
          return Math.abs(label.x - (stroke.x + stroke.width / 2));
        })
        .toBeLessThanOrEqual(1.5);
    });
  });

  test.describe(`toolbar (${renderer.name})`, () => {
    test(`FR-UI-5: the zoom buttons step to the ends and keep the focus (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      const zoomIn = control(page, 'zoomIn');

      await zoomIn.focus();
      const scales: number[] = [];
      for (let press = 0; press < 6; press += 1) {
        await page.keyboard.press('Enter');
        await expect.poll(() => scale(page)).toBeGreaterThan(scales.at(-1) ?? 40);
        scales.push(await scale(page));
      }

      expect(scales).toEqual([60, 90, 135, 203, 304, 400]);
      await expect(zoomIn).toHaveAttribute('aria-disabled', 'true');
      expect(await focused(page)).toBe('zoomIn');
      await page.keyboard.press('Enter');
      expect(await scale(page)).toBe(400);
      expect(errors).toEqual([]);
    });

    test(`FR-UI-5: the switcher changes the view mode (${renderer.name})`, async ({ page }) => {
      await open(page, renderer);

      await control(page, 'viewMode').selectOption('month');

      await expect(page.locator('.gantt__header-row[data-row="1"]')).toHaveAttribute(
        'data-unit',
        'month',
      );
      await expect(control(page, 'viewMode')).toHaveValue('month');
    });

    test(`FR-UI-5: Today and Fit scroll the chart (${renderer.name})`, async ({ page }) => {
      await open(page, renderer);
      await scroller(page).evaluate((element) => {
        element.scrollLeft = 900;
      });

      await control(page, 'today').click();
      await expect(page.locator('.gantt__today')).toBeInViewport();

      const width = (): Promise<number> =>
        scroller(page).evaluate((element) => element.scrollWidth);
      const before = await width();
      await control(page, 'zoomToFit').click();
      await expect.poll(width).not.toBe(before);
      await expect.poll(() => scrollLeft(page)).toBeLessThan(900);
    });

    test(`FR-UI-5, FR-A11Y-1: one tab stop, arrows move a focus that shows (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer);
      const stops = (): Promise<number> =>
        page
          .locator('.gantt-toolbar [data-item]')
          .evaluateAll(
            (nodes) => nodes.filter((node) => (node as HTMLElement).tabIndex === 0).length,
          );

      await control(page, 'today').focus();
      await page.keyboard.press('ArrowRight');
      expect(await focused(page)).toBe('viewMode');
      await page.keyboard.press('ArrowRight');
      expect(await focused(page)).toBe('zoomOut');
      await expect(control(page, 'zoomOut')).toHaveCSS('outline-style', 'solid');
      await page.keyboard.press('End');
      expect(await focused(page)).toBe('zoomToFit');
      await page.keyboard.press('ArrowRight');
      expect(await focused(page)).toBe('today');
      expect(await stops()).toBe(1);
    });

    test(`FR-UI-5: wraps in a narrow container, the zoom buttons together (${renderer.name})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 270, height: 600 });
      await open(page, renderer);

      const bar = page.locator('.gantt-toolbar');
      expect(await bar.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
      const today = await boxOf(control(page, 'today'));
      const fit = await boxOf(control(page, 'zoomToFit'));
      expect(fit.y).toBeGreaterThan(today.y);
      expect((await boxOf(control(page, 'zoomIn'))).y).toBe(
        (await boxOf(control(page, 'zoomOut'))).y,
      );
    });

    for (const theme of ['light', 'dark']) {
      test(`FR-A11Y-1: the toolbar and the markers have no violations, ${theme} (${renderer.name})`, async ({
        page,
      }) => {
        await open(page, renderer, { theme, first: '1' });
        expect(await violations(page)).toEqual([]);
        // At an end, where a button is off.
        await page.evaluate(() => {
          const hook = (window as unknown as { __gantt: { zoomIn(): void } }).__gantt;
          for (let step = 0; step < 8; step += 1) hook.zoomIn();
        });
        await expect(control(page, 'zoomIn')).toHaveAttribute('aria-disabled', 'true');
        expect(await violations(page)).toEqual([]);
      });
    }
  });
}

for (const build of BUILDS.filter(({ base }) => base !== '')) {
  test(`FR-API-4: <Toolbar> and markers log nothing on the ${build.name}`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, RENDERERS[1], {}, build.base);

    await control(page, 'zoomIn').click();
    await control(page, 'viewMode').selectOption('week');
    await expect(flag(page, 'beta')).toBeVisible();

    expect(errors).toEqual([]);
  });
}
