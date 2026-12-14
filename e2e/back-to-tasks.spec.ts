import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The button back to tasks (plan step 7.12, FR-SCROLL-4) on both renderers, over the plan of the
 * task list pages (`apps/playground/src/task-list-plan.ts`), whose bars run away to the right from
 * the top row down; and over the infinite timeline of `/scroll/`, which grows while the button
 * shows.
 */
const RENDERERS = [
  { name: 'vanilla', path: '/task-list/' },
  { name: 'React', path: '/react-task-list/' },
] as const;
type Renderer = (typeof RENDERERS)[number];

async function open(
  page: Page,
  renderer: Renderer,
  params: Readonly<Record<string, string>> = {},
): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const query = new URLSearchParams({ list: '0', ...params });
  await page.goto(`${renderer.path}?${query.toString()}`);
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  await page.waitForFunction(() => '__gantt' in window);
  return errors;
}

const button = (page: Page): Locator => page.getByRole('button', { name: 'Back to tasks' });
const scroller = (page: Page): Locator => page.locator('.gantt__scroller');

const scrollTo = (page: Page, to: { left?: number; top?: number }): Promise<void> =>
  scroller(page).evaluate((element, position) => {
    element.scrollTo({ ...position, behavior: 'instant' });
  }, to);

/** Whether some bar of the chart is within the visible range, sideways and down. */
const barInView = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const view = document.querySelector('.gantt__scroller')!.getBoundingClientRect();
    return [...document.querySelectorAll('.gantt__bar-track')].some((track) => {
      const box = track.getBoundingClientRect();
      return (
        box.right > view.left &&
        box.left < view.right &&
        box.bottom > view.top &&
        box.top < view.bottom
      );
    });
  });

/** Records every change of the button from shown to hidden and back. */
const watch = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const seen: boolean[] = [];
    (window as unknown as { __seen: boolean[] }).__seen = seen;
    let shown = false;
    new MutationObserver(() => {
      const found = document.querySelector<HTMLElement>('.gantt__back');
      const now = found !== null && !found.hidden;
      if (now !== shown) seen.push((shown = now));
    }).observe(document.querySelector('.gantt')!, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
  });
const seen = (page: Page): Promise<boolean[]> =>
  page.evaluate(() => (window as unknown as { __seen: boolean[] }).__seen);

for (const renderer of RENDERERS) {
  test.describe(`back to tasks (${renderer.name})`, () => {
    test(`FR-SCROLL-4: it shows once no task is in view, points to them and leads back (${renderer.name})`, async ({
      page,
    }) => {
      const errors = await open(page, renderer);
      await expect(button(page)).toHaveCount(0);

      await scrollTo(page, { left: 1_000_000 });
      await expect(button(page)).toBeVisible();
      await expect(button(page)).toHaveAttribute('data-side', 'start');
      // Over the chart, at its left.
      const box = (await button(page).boundingBox())!;
      const chart = (await scroller(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(chart.x);
      expect(box.x + box.width).toBeLessThan(chart.x + chart.width / 2);
      expect(box.y).toBeGreaterThanOrEqual(chart.y);
      expect(box.y + box.height).toBeLessThanOrEqual(chart.y + chart.height);

      await button(page).click();

      await expect(button(page)).toBeHidden();
      await expect.poll(() => barInView(page)).toBe(true);
      expect(errors).toEqual([]);
    });

    test(`FR-SCROLL-4: after a scroll down it points to the later tasks, and works by the keyboard (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer);
      await scrollTo(page, { top: 1_000_000 });
      await expect(button(page)).toHaveAttribute('data-side', 'end');

      await button(page).focus();
      await page.keyboard.press('Enter');

      await expect(button(page)).toBeHidden();
      await expect.poll(() => barInView(page)).toBe(true);
      // The button went with the focus: the chart has it now.
      await expect(scroller(page)).toBeFocused();
    });

    test(`FR-SCROLL-4: an empty stretch that a scroll passes through shows nothing (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer);
      await watch(page);

      await scroller(page).evaluate(async (element) => {
        const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));
        for (const left of [1_000_000, 0]) {
          element.scrollTo({ left, behavior: 'instant' });
          await frame();
          await frame();
        }
      });
      await page.waitForTimeout(400);

      expect(await seen(page)).toEqual([]);
    });

    test(`FR-SCROLL-4, FR-SCROLL-3: with an automatic height it is over the rows of the chart (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, { height: 'auto' });
      await scrollTo(page, { left: 1_000_000 });
      await expect(button(page)).toBeVisible();
      await expect(button(page)).toBeInViewport();
    });

    for (const theme of ['light', 'dark']) {
      test(`FR-A11Y-1, FR-A11Y-3: the button has no axe violations, ${theme} (${renderer.name})`, async ({
        page,
      }) => {
        await open(page, renderer, { theme });
        await scrollTo(page, { left: 1_000_000 });
        await expect(button(page)).toBeVisible();

        const results = await new AxeBuilder({ page }).include('.plan').analyze();

        expect(results.violations.map(({ id, nodes }) => [id, nodes[0]?.target])).toEqual([]);
      });
    }
  });
}

test('FR-SCROLL-4, FR-TL-8: it stays put while the infinite timeline grows under it', async ({
  page,
}) => {
  await page.goto('/scroll/');
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  const width = (): Promise<number> => scroller(page).evaluate((element) => element.scrollWidth);
  const before = await width();
  await watch(page);

  // Towards the past, to the edge of the range again and again: each time it grows.
  for (let turn = 0; turn < 4; turn += 1) {
    await scrollTo(page, { left: 0 });
    await page.waitForTimeout(300);
  }

  expect(await width()).toBeGreaterThan(before);
  await expect(page.locator('.gantt__back')).toBeVisible();
  await expect(page.locator('.gantt__back')).toHaveAttribute('data-side', 'end');
  expect(await seen(page)).toEqual([true]);
});
