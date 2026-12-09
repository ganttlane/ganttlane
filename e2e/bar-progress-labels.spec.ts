import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { watchPage } from './edit-harness';

/**
 * Expected progress (FR-BAR-7, FR-PROG-4) and sticky bar labels (FR-BAR-8) in real browsers, on
 * the vanilla page of the playground and, for a label of React, on the React one: what only layout and paint can say. Where the expected part
 * ends and that it lies under the done part, and where a label is while the chart scrolls
 * sideways, both the chart's own text and a node of the application: the stylesheet holds both,
 * by the width the browser gives them.
 *
 * The plan is the playground's sample project on 26 March 2026. "Design" (`group-2`) runs from
 * 16 to 27 March, ten working days: 60 % done, 80 % expected.
 */

const TASK = 'group-2';
/** The margin of a label inside its bar. */
const PAD = 5;
/** What the engines differ by in the box of a text: Firefox adds a few px around the glyphs. */
const NEAR = 4;

interface PageWindow {
  __ganttPlayground?: {
    core(): CoreHandle | undefined;
    gantt(): { setOptions(options: object): void } | undefined;
  };
}
interface CoreHandle {
  getBarRect(id: string): { x: number; width: number } | undefined;
  getSnapshot(): { layout: { scale: { dateToX(time: number): number } } };
}

async function open(page: Page, display: object): Promise<void> {
  const query = new URLSearchParams({
    // These are about the label on a bar of its own: the toggle that a group has takes the start of
    // the bar (its place is in `group-toggle.spec.ts`).
    display: JSON.stringify({ groupToggle: false, ...display }),
    now: '2026-03-26',
    scroll: 'first-task',
  });
  await page.goto(`/vanilla/?${query.toString()}`);
  await page.locator('#gantt').scrollIntoViewIfNeeded();
  await expect(page.locator(`#gantt .gantt__bar[data-task-id="${TASK}"]`)).toBeVisible();
}

const barRect = (page: Page): Promise<{ x: number; width: number }> =>
  page.evaluate((id) => {
    const { x, width } = (window as unknown as PageWindow)
      .__ganttPlayground!.core()!
      .getBarRect(id)!;
    return { x, width };
  }, TASK);

/**
 * Scrolls the chart so that this much of the bar is out of view at its start, and waits for the
 * chart to have drawn it: the browser moves the bar at once, the label is moved in a frame.
 */
async function hide(page: Page, px: number): Promise<void> {
  const { x } = await barRect(page);
  await page.locator('#gantt .gantt__scroller').evaluate(async (scroller, left) => {
    scroller.scrollLeft = left;
    for (let frame = 0; frame < 2; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }, x + px);
}

/** The left and right edges of the label, and of the bar, from the left edge of the view. */
const edges = (
  page: Page,
  label: string,
): Promise<{ left: number; right: number; barLeft: number; barRight: number }> =>
  page.evaluate(
    ({ id, selector }) => {
      const bar = document.querySelector(`#gantt .gantt__bar[data-task-id="${id}"]`)!;
      const view = document.querySelector('#gantt .gantt__scroller')!.getBoundingClientRect();
      const text = bar.querySelector(selector)!.getBoundingClientRect();
      const track = bar.querySelector('.gantt__bar-track')!.getBoundingClientRect();
      return {
        left: text.left - view.left,
        right: text.right - view.left,
        barLeft: track.left - view.left,
        barRight: track.right - view.left,
      };
    },
    { id: TASK, selector: label },
  );

/** How far the middle of the label is from the middle of the bar. */
async function offCentre(page: Page, label: string): Promise<number> {
  const at = await edges(page, label);
  return Math.abs((at.left + at.right) / 2 - (at.barLeft + at.barRight) / 2);
}

/** How far the end of the label is from where the end of the bar leaves it. */
async function pastEnd(page: Page, label: string): Promise<number> {
  const at = await edges(page, label);
  return Math.abs(at.right - (at.barRight - PAD));
}

test.describe('expected progress', () => {
  test('FR-BAR-7: the expected part ends where today starts, under the done part', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, { expectedProgress: true });
    const bar = page.locator(`#gantt .gantt__bar[data-task-id="${TASK}"]`);
    const today = await page.evaluate((id) => {
      const core = (window as unknown as PageWindow).__ganttPlayground!.core()!;
      const x = core.getSnapshot().layout.scale.dateToX(Date.UTC(2026, 2, 26));
      return x - core.getBarRect(id)!.x;
    }, TASK);
    const track = (await bar.locator('.gantt__bar-track').boundingBox())!;
    const expected = (await bar.locator('.gantt__bar-expected').boundingBox())!;
    const done = (await bar.locator('.gantt__bar-progress').boundingBox())!;

    expect(expected.x).toBeCloseTo(track.x, 0);
    expect(expected.width).toBeCloseTo(today, 0);
    expect(expected.height).toBeCloseTo(track.height, 0);
    // 60 % done of the 80 % expected.
    expect(done.width).toBeLessThan(expected.width);
    expect(expected.width).toBeLessThan(track.width);

    // What is on the screen along a line near the upper edge of the bar, above the label: how
    // light it is in the done part, in the rest of the expected part and in the rest of the bar.
    const clip = { x: track.x, y: track.y + 4, width: track.width, height: 1 };
    const image = (await page.screenshot({ clip })).toString('base64');
    const at = [
      done.width / 2,
      (done.width + expected.width) / 2,
      (expected.width + track.width) / 2,
    ].map((x) => x / track.width);
    const [inDone, inExpected, inRest] = await page.evaluate(
      async ({ data, shares }) => {
        const shot = new Image();
        shot.src = `data:image/png;base64,${data}`;
        await shot.decode();
        const canvas = document.createElement('canvas');
        canvas.width = shot.width;
        canvas.height = shot.height;
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(shot, 0, 0);
        return shares.map((share) => {
          const pixel = context.getImageData(Math.floor(share * shot.width), 0, 1, 1).data;
          return pixel[0]! + pixel[1]! + pixel[2]!;
        });
      },
      { data: image, shares: at },
    );

    // In the light theme: the done part is the darkest, the rest of the bar the lightest.
    expect(inExpected!).toBeGreaterThan(inDone! + 10);
    expect(inRest!).toBeGreaterThan(inExpected! + 10);
    expect(problems.list).toEqual([]);
  });

  test('FR-BAR-7: without the option no bar has it', async ({ page }) => {
    await open(page, {});

    await expect(page.locator('#gantt .gantt__bar-expected')).toHaveCount(0);
  });
});

test.describe('sticky bar labels', () => {
  const TEXT = 'text.gantt__bar-label';

  test('FR-BAR-8: a label is held at the edge of the view while the chart scrolls sideways', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, { stickyBarLabels: true });
    expect(await offCentre(page, TEXT)).toBeLessThan(NEAR);
    const { width } = await barRect(page);

    await hide(page, 300);
    await expect
      .poll(async () => Math.abs((await edges(page, TEXT)).left - PAD))
      .toBeLessThan(NEAR);

    await hide(page, 340);
    await expect
      .poll(async () => Math.abs((await edges(page, TEXT)).left - PAD))
      .toBeLessThan(NEAR);

    // Less of the bar in view than the label needs: its end pushes the label out.
    await hide(page, width - 20);
    await expect.poll(async () => pastEnd(page, TEXT)).toBeLessThan(NEAR);
    expect((await edges(page, TEXT)).left).toBeLessThan(0);

    await hide(page, 0);
    await expect.poll(() => offCentre(page, TEXT)).toBeLessThan(NEAR);
    expect(problems.list).toEqual([]);
  });

  test('FR-BAR-8: without the option the label scrolls with its bar', async ({ page }) => {
    await open(page, {});

    await hide(page, 300);

    await expect.poll(async () => (await edges(page, TEXT)).left).toBeLessThan(0);
    expect(await offCentre(page, TEXT)).toBeLessThan(NEAR);
  });

  test('FR-BAR-8: a node of the application stays centred until it meets the edge, then is held', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, { stickyBarLabels: true });
    await page.evaluate(() => {
      (window as unknown as PageWindow).__ganttPlayground!.gantt()!.setOptions({
        display: {
          renderBarLabel: () => {
            const node = document.createElement('b');
            node.textContent = 'Custom label';
            return node;
          },
        },
      });
    });
    const NODE = '.gantt__bar-label-content > b';
    await expect(page.locator(`#gantt .gantt__bar[data-task-id="${TASK}"] ${NODE}`)).toBeVisible();
    await expect.poll(() => offCentre(page, NODE)).toBeLessThan(2);
    const { width } = await barRect(page);

    // Part of the bar is out of view, the node is not at the edge yet: it has not moved.
    await hide(page, 100);
    await expect
      .poll(async () => Math.abs((await edges(page, NODE)).barLeft + 100))
      .toBeLessThan(2);
    expect(await offCentre(page, NODE)).toBeLessThan(2);

    await hide(page, 300);
    await expect.poll(async () => Math.abs((await edges(page, NODE)).left - PAD)).toBeLessThan(2);

    await hide(page, width - 20);
    await expect.poll(async () => pastEnd(page, NODE)).toBeLessThan(2);
    expect((await edges(page, NODE)).left).toBeLessThan(0);

    await hide(page, 0);
    await expect.poll(() => offCentre(page, NODE)).toBeLessThan(2);
    expect(problems.list).toEqual([]);
  });

  test('FR-BAR-8: a label of React is held at the edge of the view too', async ({ page }) => {
    const problems = watchPage(page);
    await page.goto('/react/?slots=1&sticky=1');
    const chart = page.locator('.chart');
    await chart.scrollIntoViewIfNeeded();
    const bar = chart.locator(`.gantt__bar[data-task-id="${TASK}"]`);
    const label = bar.locator('.react-label');
    await expect(label).toBeVisible();
    const view = chart.locator('.gantt__scroller');
    const from = async (what: Locator): Promise<number> =>
      (await what.boundingBox())!.x - (await view.boundingBox())!.x;
    const start = await from(bar.locator('.gantt__bar-track'));

    await view.evaluate((scroller, px) => {
      scroller.scrollLeft += px;
    }, start + 300);

    await expect.poll(async () => Math.abs((await from(label)) - PAD)).toBeLessThan(2);
    expect(problems.list).toEqual([]);
  });

  /** Where the label starts, from the start of its bar: the same while it scrolls with the bar. */
  const along = async (page: Page, label: string): Promise<number> => {
    const at = await edges(page, label);
    return at.left - at.barLeft;
  };

  test('FR-BAR-8: with a larger font the text meets the edge without a jump', async ({ page }) => {
    await open(page, { stickyBarLabels: true });
    // The chart estimates a text for its own font: what holds the label must not rely on that.
    await page.addStyleTag({ content: '#gantt .gantt { --gantt-font-size: 16px; }' });
    await expect.poll(() => offCentre(page, TEXT)).toBeLessThan(NEAR);
    const { width } = await barRect(page);
    const centred = await along(page, TEXT);

    // Just short of the label, then just past its start.
    await hide(page, centred - PAD - 2);
    await expect.poll(async () => Math.abs((await along(page, TEXT)) - centred)).toBeLessThan(NEAR);
    await hide(page, centred - PAD + 20);
    await expect
      .poll(async () => Math.abs((await edges(page, TEXT)).left - PAD))
      .toBeLessThan(NEAR);

    await hide(page, width - 20);
    await expect.poll(async () => pastEnd(page, TEXT)).toBeLessThan(NEAR);
  });

  test('FR-BAR-8: a node that does not fit the bar scrolls with it, without a jump', async ({
    page,
  }) => {
    await open(page, { stickyBarLabels: true });
    // A node that overflows its bar, one that truncates: both are kept inside, where they are
    // clipped and held (`'auto'` would read their width and put them beside the bar).
    for (const style of ['', 'min-width: 0; overflow: hidden; text-overflow: ellipsis']) {
      await page.evaluate((css) => {
        (window as unknown as PageWindow).__ganttPlayground!.gantt()!.setOptions({
          display: {
            barLabel: 'inside',
            stickyBarLabels: true,
            renderBarLabel: () => {
              const node = document.createElement('div');
              node.textContent = 'A label that no bar can hold. '.repeat(6);
              node.setAttribute('style', css);
              return { node, dispose: () => undefined };
            },
          },
        });
      }, style);
      const NODE = '.gantt__bar-label-content > div';
      await hide(page, 0);
      await expect(
        page.locator(`#gantt .gantt__bar[data-task-id="${TASK}"] ${NODE}`),
      ).toBeVisible();
      const before = await along(page, NODE);

      for (const px of [1, 200]) {
        await hide(page, px);
        await expect
          .poll(async () => Math.abs((await edges(page, NODE)).barLeft + px))
          .toBeLessThan(2);
        expect(Math.abs((await along(page, NODE)) - before)).toBeLessThan(2);
      }
    }
  });
});
