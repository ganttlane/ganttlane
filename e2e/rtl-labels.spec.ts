import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { watchPage } from './edit-harness';

/**
 * Bar labels in a chart that runs right to left (plan step 7.10b, FR-I18N-3), in Chromium, Firefox
 * and WebKit: the drawing is turned over with `scaleX(-1)` and the text is turned back, so what a
 * browser alone can say is that the text is not mirrored where it ends up (the screen matrix of
 * the label), that it is held at the start edge, which is the right one, while the chart scrolls,
 * and that a node of the application in a `foreignObject` under the turned-over drawing is where
 * the eye sees it and takes a real click, in every engine. The plan is the one of
 * `bar-progress-labels.spec.ts`.
 */

const TASK = 'group-2';
const PAD = 5;
const NEAR = 4;
const TEXT = 'text.gantt__bar-label';
const NODE = '.gantt__bar-label-content > b';

interface PageWindow {
  __ganttPlayground?: {
    core():
      | {
          getBarRect(id: string): { x: number; width: number } | undefined;
          getSnapshot(): { selection: { tasks: readonly string[] } };
        }
      | undefined;
    gantt(): { setOptions(options: object): void } | undefined;
  };
}

async function open(page: Page, display: object, direction = 'rtl'): Promise<void> {
  const query = new URLSearchParams({
    display: JSON.stringify({ groupToggle: false, ...display }),
    now: '2026-03-26',
    scroll: 'first-task',
    direction,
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

/** Scrolls so that this much of the bar is out of view at its start (the right edge). */
async function hide(page: Page, px: number): Promise<void> {
  const { x } = await barRect(page);
  await page.locator('#gantt .gantt__scroller').evaluate(async (scroller, left) => {
    // The native offset of a right-to-left scroller counts back from zero.
    scroller.scrollLeft = -left;
    for (let frame = 0; frame < 2; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }, x + px);
}

/** The edges of a label and of its bar, counted from the start edge of the view (the right one). */
const edges = (
  page: Page,
  label: string,
): Promise<{ start: number; end: number; barStart: number; barEnd: number }> =>
  page.evaluate(
    ({ id, selector }) => {
      const bar = document.querySelector(`#gantt .gantt__bar[data-task-id="${id}"]`)!;
      const view = document.querySelector('#gantt .gantt__scroller')!.getBoundingClientRect();
      const text = bar.querySelector(selector)!.getBoundingClientRect();
      const track = bar.querySelector('.gantt__bar-track')!.getBoundingClientRect();
      return {
        start: view.right - text.right,
        end: view.right - text.left,
        barStart: view.right - track.right,
        barEnd: view.right - track.left,
      };
    },
    { id: TASK, selector: label },
  );

async function offCentre(page: Page, label: string): Promise<number> {
  const at = await edges(page, label);
  return Math.abs((at.start + at.end) / 2 - (at.barStart + at.barEnd) / 2);
}

test.describe('bar labels of a chart that runs right to left', () => {
  test('FR-I18N-3: the text of a label is the right way round on the screen, and is centred in its bar', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, {});
    // The chart's own text: every turn of the drawing and of the text multiplies to a plain move.
    const matrix = await page.evaluate((id) => {
      const text = document.querySelector<SVGGraphicsElement>(
        `#gantt .gantt__bar[data-task-id="${id}"] text.gantt__bar-label`,
      )!;
      const { a, d } = text.getScreenCTM()!;
      return { a, d };
    }, TASK);
    expect(matrix.a).toBeGreaterThan(0);
    expect(matrix.d).toBeGreaterThan(0);
    expect(await offCentre(page, TEXT)).toBeLessThan(NEAR);
    // The bar's start is its right edge, and the label sits inside the bar.
    const at = await edges(page, TEXT);
    expect(at.start).toBeGreaterThanOrEqual(at.barStart - 1);
    expect(at.end).toBeLessThanOrEqual(at.barEnd + 1);
    expect(problems.list).toEqual([]);
  });

  test('FR-I18N-3, FR-BAR-8: a sticky label is held at the start edge of the view, the right one, while the chart scrolls', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, { stickyBarLabels: true });
    expect(await offCentre(page, TEXT)).toBeLessThan(NEAR);
    const { width } = await barRect(page);

    await hide(page, 300);
    await expect
      .poll(async () => Math.abs((await edges(page, TEXT)).start - PAD))
      .toBeLessThan(NEAR);
    await hide(page, 340);
    await expect
      .poll(async () => Math.abs((await edges(page, TEXT)).start - PAD))
      .toBeLessThan(NEAR);

    // Less of the bar in view than the label needs: the end of the bar pushes it out.
    await hide(page, width - 20);
    await expect
      .poll(async () => {
        const at = await edges(page, TEXT);
        return Math.abs(at.end - (at.barEnd - PAD));
      })
      .toBeLessThan(NEAR);
    expect((await edges(page, TEXT)).start).toBeLessThan(0);

    await hide(page, 0);
    await expect.poll(() => offCentre(page, TEXT)).toBeLessThan(NEAR);
    expect(problems.list).toEqual([]);
  });

  test('FR-I18N-3: a node of the application in a label is held at the start edge and is not mirrored', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, { stickyBarLabels: true });
    await setNode(page);
    const node = page.locator(`#gantt .gantt__bar[data-task-id="${TASK}"] ${NODE}`);
    await expect(node).toBeVisible();
    await expect.poll(() => offCentre(page, NODE)).toBeLessThan(2);
    const { width } = await barRect(page);

    // Held at the right edge once the bar's start is scrolled out of view, pushed out by the end.
    await hide(page, 300);
    await expect.poll(async () => Math.abs((await edges(page, NODE)).start - PAD)).toBeLessThan(2);
    await hide(page, width - 20);
    await expect
      .poll(async () => {
        const at = await edges(page, NODE);
        return Math.abs(at.end - (at.barEnd - PAD));
      })
      .toBeLessThan(2);
    await hide(page, 0);
    await expect.poll(() => offCentre(page, NODE)).toBeLessThan(2);

    // Turned back: the node's own text reads from its first letter on, to the right.
    expect(await reads(node)).toBe(true);
    expect(problems.list).toEqual([]);
  });

  test('FR-I18N-3, FR-BAR-1: a node beside the bar, in a foreignObject under the turned-over drawing, is where it is drawn and a real click on it is a click on the task', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await open(page, { barLabel: 'outside' });
    await page.evaluate(() => {
      (window as unknown as PageWindow).__ganttPlayground!.gantt()!.setOptions({
        selection: { onClick: true },
      });
    });
    await setNode(page);
    const node = page.locator(`#gantt .gantt__bar[data-task-id="${TASK}"] ${NODE}`);
    await expect(node).toBeVisible();
    await node.scrollIntoViewIfNeeded();
    // Beside the end of the bar, which is its left edge.
    const track = (await page
      .locator(`#gantt .gantt__bar[data-task-id="${TASK}"] .gantt__bar-track`)
      .boundingBox())!;
    const box = (await node.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(track.x + 1);
    expect(await reads(node)).toBe(true);

    // The element under the middle of the node, asked of the page: it is the node itself.
    const middle = (): Promise<{ x: number; y: number; hit: boolean }> =>
      node.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        return { x, y, hit: document.elementFromPoint(x, y) === element };
      });
    await expect.poll(async () => (await middle()).hit).toBe(true);
    const at = await middle();
    await page.mouse.click(at.x, at.y);
    await expect
      .poll(() =>
        page.evaluate(
          (id) =>
            (window as unknown as PageWindow)
              .__ganttPlayground!.core()!
              .getSnapshot()
              .selection.tasks.includes(id),
          TASK,
        ),
      )
      .toBe(true);
    expect(problems.list).toEqual([]);
  });
});

/** Gives the chart a custom label: one `b` element. */
async function setNode(page: Page): Promise<void> {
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
}

/** Whether the first letter of a node's text is to the left of its last: it reads the way it is written. */
const reads = (node: Locator): Promise<boolean> =>
  node.evaluate((element) => {
    const text = element.firstChild!;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 1);
    const first = range.getBoundingClientRect();
    range.setStart(text, element.textContent.length - 1);
    range.setEnd(text, element.textContent.length);
    const last = range.getBoundingClientRect();
    return first.left < last.left;
  });
