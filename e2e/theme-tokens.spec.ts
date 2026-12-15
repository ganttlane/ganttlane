import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { bar, openEdit, watchPage } from './edit-harness';

/**
 * The optional theme tokens (FR-THEME-7) where only the cascade of a real browser can tell: a
 * token set above the chart reaches it, the radius of a bar can be replaced although the renderer
 * writes it as an SVG attribute, and a group takes its own colour without losing to nothing when
 * the token is unset.
 */

const PLAIN = '#gantt .gantt__bar:not([data-group]):not([data-type="milestone"]) .gantt__bar-track';
const DONE =
  '#gantt .gantt__bar:not([data-group]):not([data-type="milestone"]) .gantt__bar-progress';
const GROUP = '#gantt .gantt__bar[data-group]:not([data-type="milestone"]) .gantt__bar-track';

async function open(page: Page): Promise<void> {
  await page.goto('/vanilla/?now=2026-03-26&scroll=first-task');
  await page.locator('#gantt').scrollIntoViewIfNeeded();
  await expect(page.locator(PLAIN).first()).toBeVisible();
}

interface Look {
  readonly rx: string;
  readonly attribute: number;
  readonly half: number;
  readonly fill: string;
}

const look = (page: Page, selector: string): Promise<Look> =>
  page
    .locator(selector)
    .first()
    .evaluate((rect) => ({
      rx: getComputedStyle(rect).getPropertyValue('rx'),
      attribute: Number(rect.getAttribute('rx')),
      half: Math.min(Number(rect.getAttribute('width')), Number(rect.getAttribute('height'))) / 2,
      fill: getComputedStyle(rect).fill,
    }));

/** The colour of the one pixel of a screenshot, decoded by the page. */
const pixel = (page: Page, shot: Buffer): Promise<number[]> =>
  page.evaluate(
    async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    },
    `data:image/png;base64,${shot.toString('base64')}`,
  );

test.describe('theme tokens', () => {
  test('FR-THEME-7: with no token set a bar has the radius of the layout option', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page);

    const bar = await look(page, PLAIN);
    expect(bar.attribute).toBeGreaterThan(0);
    expect(bar.rx).toBe(`${String(bar.attribute)}px`);
    expect((await look(page, GROUP)).fill).toBe(bar.fill);
    expect(problems.list).toEqual([]);
  });

  test('FR-THEME-7: the done part of a pill starts as the bar does and ends in a straight edge', async ({
    page,
  }) => {
    await openEdit(page, {
      tasks: [
        { id: 'a', name: 'A', start: '2026-03-03', end: '2026-03-13', progress: 50 },
        { id: 'b', name: 'B', start: '2026-03-03', end: '2026-03-13', progress: 100 },
      ],
    });
    await page.addStyleTag({
      content: `.gantt { --gantt-bar-radius: 999px; --gantt-bar-progress-end-radius: 0px; }
        .gantt__bar * { pointer-events: none !important; }
        .gantt__bar .gantt__bar-progress { pointer-events: fill !important; }`,
    });
    /** Whether the done part is what is hit a pixel inside its box, at the start and at the end. */
    const corners = (id: string): Promise<Record<string, boolean>> =>
      bar(page, id)
        .locator('.gantt__bar-progress')
        .evaluate((done) => {
          const box = done.getBoundingClientRect();
          const hit = (x: number, y: number): boolean => document.elementFromPoint(x, y) === done;
          return {
            start: hit(box.left + 1, box.top + 1),
            middle: hit(box.left + 1, box.top + box.height / 2),
            end: hit(box.right - 1, box.top + 1) && hit(box.right - 1, box.bottom - 1),
          };
        });
    expect(await corners('a')).toEqual({ start: false, middle: true, end: true });
    // All done: the end is the end of the bar, and as round.
    expect(await corners('b')).toEqual({ start: false, middle: true, end: false });
  });

  test('FR-THEME-7: tokens set above the chart reach its bars', async ({ page }) => {
    const problems = watchPage(page);
    await open(page);
    await page.addStyleTag({
      content: ':root { --gantt-bar-radius: 999px; --gantt-group-bar-color: rgb(1, 2, 3); }',
    });

    // A large radius makes a pill, never more than half of the bar.
    const bar = await look(page, PLAIN);
    expect(bar.rx).toBe(`${String(bar.half)}px`);
    expect((await look(page, GROUP)).fill).toBe('rgb(1, 2, 3)');
    expect(bar.fill).not.toBe('rgb(1, 2, 3)');

    await page.addStyleTag({ content: ':root { --gantt-bar-radius: 0px; }' });
    expect((await look(page, PLAIN)).rx).toBe('0px');
    expect(problems.list).toEqual([]);
  });

  test('FR-THEME-7: with centred header cells the label of a long month stays in view', async ({
    page,
  }) => {
    // A chart narrower than half a month: the centre of the month's cell is past its right edge.
    await page.setViewportSize({ width: 420, height: 720 });
    await open(page);
    await page.locator('#gantt .gantt').evaluate((root) => {
      root.style.setProperty('--gantt-header-cell-justify', 'center');
    });
    const view = (await page.locator('#gantt .gantt__scroller').boundingBox())!;
    const labels = page.locator('#gantt .gantt__header-label[data-sticky]');
    await expect(labels).toHaveCount(2);
    for (const label of await labels.all()) {
      const box = (await label.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(view.x);
      expect(box.x + box.width).toBeLessThanOrEqual(view.x + view.width);
    }
  });

  test('FR-THEME-7: with centred header cells the name of a month that has just come into view is seen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 420, height: 720 });
    await open(page);
    await page.locator('#gantt .gantt').evaluate((root) => {
      root.style.setProperty('--gantt-header-cell-justify', 'center');
    });
    const months = page.locator('#gantt .gantt__header-row[data-row="0"] .gantt__header-cell');
    const scroller = page.locator('#gantt .gantt__scroller');
    // The first of a month a third of the way into the view: its middle is far past the right edge.
    const name = await months.nth(1).evaluate((cell) => {
      const view = cell.closest('.gantt__scroller')!;
      view.scrollLeft = Number.parseFloat((cell as HTMLElement).style.left) - view.clientWidth / 3;
      return cell.textContent;
    });
    const view = (await scroller.boundingBox())!;
    const label = months.filter({ hasText: name }).locator('.gantt__header-label');
    await expect
      .poll(async () => {
        const box = (await label.boundingBox())!;
        return box.x >= view.x && box.x + box.width <= view.x + view.width;
      })
      .toBe(true);
  });

  test('FR-THEME-7: a thick border is whole over the done part of a bar', async ({ page }) => {
    const problems = watchPage(page);
    await open(page);
    await page.addStyleTag({
      content:
        ':root { --gantt-bar-border-color: rgb(255, 0, 255); --gantt-bar-border-width: 8px; --gantt-bar-radius: 0px; }',
    });

    const done = page.locator(`${DONE}:not([width="0"])`).first();
    await done.scrollIntoViewIfNeeded();
    const box = await done.boundingBox();
    if (box === null) throw new Error('no done part to look at');
    // Just inside the top edge: the half of the stroke that the done part used to cover.
    const shot = await page.screenshot({
      clip: { x: Math.round(box.x + 2), y: Math.round(box.y + 2), width: 1, height: 1 },
    });
    expect(await pixel(page, shot)).toEqual([255, 0, 255]);
    expect(problems.list).toEqual([]);
  });
});
