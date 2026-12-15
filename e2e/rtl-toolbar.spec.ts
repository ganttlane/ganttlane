import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The toolbar and the markers of a chart that runs right to left (plan step 7.10b, FR-I18N-3), on
 * both renderers: the toolbar runs from the right and its arrows follow the screen, the label of
 * a marker stands on its line and runs on to the left, and the lines scroll with the chart. The
 * left-to-right versions are in `toolbar.spec.ts`.
 */
const RENDERERS = [
  { name: 'vanilla', path: '/toolbar/' },
  { name: 'React', path: '/react-toolbar/' },
] as const;

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

const control = (page: Page, item: string): Locator =>
  page.locator(`.gantt-toolbar [data-item="${item}"]`);
const flag = (page: Page, id: string): Locator =>
  page.locator(`.gantt__marker-flag[data-marker="${id}"] > .gantt__marker-label`);
const line = (page: Page, id: string): Locator =>
  page.locator(`line.gantt__marker[data-marker="${id}"]`);
const focused = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.activeElement?.getAttribute('data-item') ?? null);

for (const renderer of RENDERERS) {
  test.describe(`the toolbar and the markers, right to left (${renderer.name})`, () => {
    async function open(page: Page): Promise<void> {
      await page.goto(`${renderer.path}?direction=rtl`);
      await expect(page.locator('.gantt__bar').first()).toBeVisible();
      await expect(page.locator('.gantt-toolbar [data-item]').first()).toBeVisible();
      await page.waitForFunction(() => '__gantt' in window);
      await page.evaluate(() => document.fonts.ready);
    }

    test(`FR-I18N-3, FR-UI-5: the toolbar runs from the right, and its arrows go where they point (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page);
      await expect(page.locator('.gantt-toolbar')).toHaveAttribute('dir', 'rtl');
      const today = (await control(page, 'today').boundingBox())!;
      const mode = (await control(page, 'viewMode').boundingBox())!;
      expect(mode.x).toBeLessThan(today.x);

      await control(page, 'today').focus();
      // The next item is on the left.
      await page.keyboard.press('ArrowLeft');
      expect(await focused(page)).toBe('viewMode');
      await page.keyboard.press('ArrowLeft');
      expect(await focused(page)).toBe('zoomOut');
      await page.keyboard.press('End');
      expect(await focused(page)).toBe('zoomToFit');
      await page.keyboard.press('ArrowLeft');
      expect(await focused(page)).toBe('today');
      await page.keyboard.press('ArrowRight');
      expect(await focused(page)).toBe('zoomToFit');
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3, FR-UI-6: a marker's label stands on its line and runs on to the left, inside the header (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page);
      const header = (await page.locator('.gantt__header').boundingBox())!;
      const boxes: { x: number; width: number; y: number; height: number }[] = [];
      for (const id of ['freeze', 'beta', 'code']) {
        const label = (await flag(page, id).boundingBox())!;
        const stroke = (await line(page, id).boundingBox())!;
        // The stem goes on from the line: the label ends where the line is, and runs to the left.
        expect(Math.abs(label.x + label.width - (stroke.x + stroke.width / 2))).toBeLessThanOrEqual(
          1.5,
        );
        expect(label.y).toBeGreaterThanOrEqual(header.y);
        expect(label.y + label.height).toBeLessThanOrEqual(header.y + header.height + 0.5);
        boxes.push(label);
      }
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          const apart =
            a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y;
          expect(apart).toBe(true);
        }
      }
      // A later marker is further to the left.
      const beta = (await line(page, 'beta').boundingBox())!;
      const code = (await line(page, 'code').boundingBox())!;
      expect(code.x).toBeLessThan(beta.x);
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3, FR-UI-6: lines and labels scroll with the chart (${renderer.name})`, async ({
      page,
    }) => {
      await open(page);
      const before = (await line(page, 'code').boundingBox())!;
      const label = (await flag(page, 'code').boundingBox())!;
      // Later dates: more negative.
      await page.locator('.gantt__scroller').evaluate((element) => {
        element.scrollLeft -= 150;
      });
      await expect
        .poll(async () => (await line(page, 'code').boundingBox())!.x)
        .toBeGreaterThan(before.x + 100);
      await expect
        .poll(async () => (await flag(page, 'code').boundingBox())!.x)
        .toBeGreaterThan(label.x + 100);
    });
  });
}
