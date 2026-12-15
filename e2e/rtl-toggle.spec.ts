import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The toggle of a group in a chart that runs right to left (plan step 7.10b, FR-I18N-3, FR-ROW-8),
 * in Chromium, Firefox and WebKit: it is held at the start edge of the view, which is the right
 * one, by the browser's scroll-driven animation (a `ScrollTimeline` over the scroller, whose
 * offsets run the other way in a chart like this), it takes a real press there, it does not trail
 * a scroll, and the label of its bar slides under it and is cut where the toggle ends, in pixels.
 * The left-to-right versions are in `group-toggle.spec.ts`.
 */
const RENDERERS = [
  { name: 'vanilla', path: '/task-list/' },
  { name: 'React', path: '/react-task-list/' },
] as const;

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

const bar = (page: Page, id: string): Locator => page.locator(`.gantt__bar[data-task-id="${id}"]`);
const toggle = (page: Page, id: string): Locator => bar(page, id).locator('.gantt__toggle');

/** Scrolls the chart `left` px from the start edge (the right one) and `top` px down. */
async function scrollTo(page: Page, top: number, left: number): Promise<void> {
  await page.locator('.gantt__scroller').evaluate(
    (element, at) => {
      element.scrollTo({ left: -at.left, top: at.top, behavior: 'instant' });
    },
    { left, top },
  );
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

for (const renderer of RENDERERS) {
  test.describe(`the held toggle of a group, right to left (${renderer.name})`, () => {
    async function open(page: Page): Promise<void> {
      await page.goto(`${renderer.path}?direction=rtl`);
      await expect(page.locator('.gantt__bar').first()).toBeVisible();
      await page.waitForFunction(() => '__gantt' in window);
      await page.evaluate(() => document.fonts.ready);
    }

    test(`FR-I18N-3, FR-ROW-8: while the start of its bar is out of view the toggle is held at the right edge, and works (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page);
      // t20 starts at 2400 px and is 1120 px wide: scrolled to 3000 its start is 600 px out.
      await scrollTo(page, 600, 3000);
      await expect(toggle(page, 't20')).toBeVisible();
      const place = (): Promise<{ edge: number; right: number; x: number; y: number }> =>
        page.evaluate(() => {
          const edge = document.querySelector('.gantt__scroller')!.getBoundingClientRect().right;
          const hit = document
            .querySelector('.gantt__bar[data-task-id="t20"] .gantt__toggle-hit')!
            .getBoundingClientRect();
          return {
            edge,
            right: hit.right,
            x: hit.x + hit.width / 2,
            y: hit.y + hit.height / 2,
          };
        });
      await expect
        .poll(async () => {
          const at = await place();
          return Math.abs(at.right - at.edge);
        })
        .toBeLessThanOrEqual(1);

      const at = await place();
      await page.mouse.click(at.x, at.y);
      await expect(bar(page, 't21')).toHaveCount(0);
      await expect(toggle(page, 't20')).toBeVisible();
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3, FR-ROW-8: the held toggle does not trail a scroll, where the browser can hold it (${renderer.name})`, async ({
      page,
    }) => {
      await open(page);
      test.skip(
        await page.evaluate(() => !('ScrollTimeline' in window)),
        'No scroll-driven animations: the chart moves the toggle after the scroll.',
      );
      await scrollTo(page, 600, 2700);
      await expect(toggle(page, 't20')).toBeVisible();
      // Measured at the start of a frame that scrolled, before the chart draws in it: what a script
      // moves after a scroll is still where the frame before left it.
      const offsets = await page.evaluate(async () => {
        const scroller = document.querySelector('.gantt__scroller')!;
        const hit = document.querySelector('.gantt__bar[data-task-id="t20"] .gantt__toggle-hit')!;
        const edge = scroller.getBoundingClientRect().right;
        const frame = (): Promise<number> => new Promise(requestAnimationFrame);
        const seen: number[] = [];
        await frame();
        for (let step = 0; step < 10; step++) {
          // Later dates: more negative.
          scroller.scrollLeft -= 30;
          await frame();
          seen.push(hit.getBoundingClientRect().right - edge);
        }
        return seen;
      });
      for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(1);
    });
  });
}

test.describe('the toggle of a group and the label of its bar, right to left', () => {
  /** "Design" (`group-2`) of the playground's sample plan: a group with a bar of 12 days. */
  const TASK = 'group-2';

  async function openVanilla(page: Page, display: object): Promise<void> {
    const query = new URLSearchParams({
      display: JSON.stringify({ barLabel: 'inside', ...display }),
      now: '2026-03-26',
      scroll: 'first-task',
      direction: 'rtl',
    });
    await page.goto(`/vanilla/?${query.toString()}`);
    await page.locator('#gantt').scrollIntoViewIfNeeded();
    await expect(bar(page, TASK)).toBeVisible();
    // The row of the bar well inside the view, so that a picture of the toggle shows all of it.
    await page.evaluate((id) => {
      const scroller = document.querySelector('#gantt .gantt__scroller')!;
      const row = document.querySelector(`.gantt__bar[data-task-id="${id}"]`)!;
      scroller.scrollTop +=
        row.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 100;
    }, TASK);
  }

  /** The edges on the screen of the label and the toggle of the bar, and the view's right edge. */
  const edges = (
    page: Page,
  ): Promise<{ view: number; label: { left: number; right: number }; toggle: number }> =>
    page.evaluate((id) => {
      const root = document.querySelector(`.gantt__bar[data-task-id="${id}"]`)!;
      const label = root.querySelector('.gantt__bar-label')!.getBoundingClientRect();
      const hit = root.querySelector('.gantt__toggle-hit')!.getBoundingClientRect();
      const view = document.querySelector('#gantt .gantt__scroller')!.getBoundingClientRect();
      return {
        view: view.right,
        label: { left: label.left, right: label.right },
        toggle: hit.left,
      };
    }, TASK);

  /** Scrolls so that the label starts `at` px from the start of the view (its right edge). */
  async function placeLabel(page: Page, at: number): Promise<void> {
    const { view, label } = await edges(page);
    await page.locator('#gantt .gantt__scroller').evaluate(
      async (scroller, delta) => {
        scroller.scrollLeft -= delta;
        for (let frame = 0; frame < 2; frame++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      },
      view - label.right - at,
    );
  }

  /** Scrolls so that the end of the bar (its left edge) is `back` px from the start of the view. */
  async function placeEnd(page: Page, back: number): Promise<void> {
    await page.locator('#gantt .gantt__scroller').evaluate(
      async (scroller, [id, at]) => {
        const track = document.querySelector(
          `.gantt__bar[data-task-id="${id}"] .gantt__bar-track`,
        )!;
        const view = scroller.getBoundingClientRect().right;
        scroller.scrollLeft -= view - track.getBoundingClientRect().left - at;
        for (let frame = 0; frame < 2; frame++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      },
      [TASK, back] as const,
    );
  }

  /**
   * What the pixels say of the label and the toggle: whether the label reaches under the toggle
   * (`overlap`), whether the toggle shows nothing of it (`same`), and whether the part of the label
   * past the toggle, to its left, is drawn (`beyond`, `undefined` when there is none).
   */
  async function showsOfLabel(
    page: Page,
  ): Promise<{ overlap: boolean; same: boolean; beyond: boolean | undefined }> {
    const { label, toggle: edge } = await edges(page);
    const text = bar(page, TASK).locator('.gantt__bar-label');
    const box = (await bar(page, TASK).locator('.gantt__toggle-hit').boundingBox())!;
    // Not the 5 px by the cut: Firefox's box of a text starts 2 px before its glyphs, and a cut that
    // is reckoned from it, in a drawing that is turned over, lands that far off.
    const over = { x: box.x + 5, y: box.y, width: box.width - 5, height: box.height };
    const past = { x: label.left, y: box.y, width: edge - label.left - 3, height: box.height };
    const drawn = [await page.screenshot({ clip: over })];
    if (past.width >= 3) drawn.push(await page.screenshot({ clip: past }));
    await text.evaluate((element) => (element.style.visibility = 'hidden'));
    const hidden = [await page.screenshot({ clip: over })];
    if (past.width >= 3) hidden.push(await page.screenshot({ clip: past }));
    await text.evaluate((element) => (element.style.visibility = ''));
    return {
      overlap: label.right > edge + 2,
      same: drawn[0]!.equals(hidden[0]!),
      beyond: past.width >= 3 ? !drawn[1]!.equals(hidden[1]!) : undefined,
    };
  }

  test('FR-I18N-3, FR-ROW-8, FR-BAR-8: a sticky label slides under the toggle at the end of its bar, cut by it', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await openVanilla(page, { stickyBarLabels: true });
    for (const back of [60, 40, 30]) {
      await placeEnd(page, back);
      const shown = await showsOfLabel(page);
      expect(shown, `${String(back)} px before the end`).toMatchObject({
        overlap: true,
        same: true,
      });
      if (back > 30) expect(shown.beyond).toBe(true);
    }
    expect(errors).toEqual([]);
  });

  test('FR-I18N-3, FR-ROW-8, FR-BAR-8: a sticky label is held past the toggle that is held at the edge', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await openVanilla(page, { stickyBarLabels: true });
    const label = bar(page, TASK).locator('.gantt__bar-label');
    await placeLabel(page, 5);

    await expect(label).toHaveAttribute('data-stuck', /.*/);
    const held = await edges(page);
    // The toggle is at the right edge of the view, and the label starts after it, to its left.
    expect(held.view - held.toggle).toBeGreaterThan(10);
    expect(held.view - held.toggle).toBeLessThan(40);
    expect(held.label.right).toBeLessThanOrEqual(held.toggle + 1);
    expect(errors).toEqual([]);
  });

  test('FR-I18N-3, FR-ROW-8: a label that scrolls under the toggle at the edge is cut where the toggle ends', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await openVanilla(page, {});
    const label = bar(page, TASK).locator('.gantt__bar-label');
    await expect(label).not.toHaveAttribute('data-clipped', /.*/);
    await placeLabel(page, 10);

    await expect(label).toHaveAttribute('data-clipped', /.*/);
    expect(await label.evaluate((element) => getComputedStyle(element).clipPath)).not.toBe('none');
    expect(await showsOfLabel(page)).toEqual({ overlap: true, same: true, beyond: true });
    expect(errors).toEqual([]);
  });
});
