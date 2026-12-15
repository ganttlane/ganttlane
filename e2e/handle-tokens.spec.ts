import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import {
  bar,
  boxOf,
  centre,
  changeOf,
  committed,
  DAY,
  drag,
  handle,
  linkHandle,
  openEdit,
  pxPerDay,
  settled,
  track,
  watchPage,
} from './edit-harness';
import { LINKED } from './journeys/plans';

/**
 * The handles of a bar as tokens (FR-EDIT-1, FR-THEME-7): in a browser, where the cascade, the
 * computed style and the pointer are real. A square theme gives square handles, link handles
 * included, and the sizes it sets are where the pointer finds them: the renderer reads them from
 * the computed style and hands them to the core.
 */

const grip = (page: Page, part: 'resize-start' | 'resize-end' | 'progress'): Locator =>
  bar(page, 'a').locator(`.gantt__grip[data-grip="${part}"]`);

/** The corner radius the browser computes for a rect, and the box the renderer gave it. */
const shape = (
  locator: Locator,
): Promise<{ rx: string; x: number; width: number; height: number }> =>
  locator.evaluate((rect) => ({
    rx: getComputedStyle(rect).getPropertyValue('rx'),
    x: Number(rect.getAttribute('x')),
    width: Number(rect.getAttribute('width')),
    height: Number(rect.getAttribute('height')),
  }));

/** Waits for the fade that shows a mark to end: the opacity is read mid-transition otherwise. */
const shown = (locator: Locator): Promise<void> =>
  expect.poll(() => locator.evaluate((node) => getComputedStyle(node).opacity)).toBe('1');

/** The right edge of a bar's track, in the coordinates of its group. */
const endOf = (page: Page): Promise<number> =>
  track(page, 'a').evaluate(
    (rect) => Number(rect.getAttribute('x')) + Number(rect.getAttribute('width')),
  );

/** The tokens of a theme, set above the chart, and the chart told to read them again. */
async function theme(page: Page, css: string): Promise<void> {
  await page.addStyleTag({ content: `:root { ${css} }` });
  await page.evaluate(() => {
    const hook = (window as unknown as { __ganttEdit: { update(patch: object): void } })
      .__ganttEdit;
    hook.update({});
  });
  await settled(page);
}

test.describe('handle tokens (FR-EDIT-1, FR-THEME-7)', () => {
  test('FR-THEME-7: with no token the handles are pills and round bullets, beside the bar', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await openEdit(page, LINKED);
    await bar(page, 'a').hover();

    const end = await shape(grip(page, 'resize-end'));
    expect(end.width).toBe(3);
    expect(Number.parseFloat(end.rx)).toBe(1.5);
    // 3 px between what is seen: half of the bar's 1 px outline and of the mark's 2 px line are in it.
    expect(end.x - (await endOf(page))).toBe(4.5);
    await shown(grip(page, 'resize-end'));
    const link = await shape(bar(page, 'a').locator('.gantt__link-handle[data-side="end"]'));
    expect(link.width).toBe(12);
    expect(Number.parseFloat(link.rx)).toBe(6);
    expect(link.x - 1 - (end.x + end.width + 1)).toBe(3);

    // The marks are beside the bar, never over its body.
    expect(problems.list).toEqual([]);
  });

  test('FR-THEME-7: a square theme gives square resize, progress and link handles', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await openEdit(page, LINKED);
    await theme(
      page,
      `--gantt-handle-radius: 0; --gantt-link-handle-radius: 0; --gantt-handle-size: 5px;
       --gantt-link-handle-size: 10px; --gantt-progress-handle-height: 12px;`,
    );
    await bar(page, 'a').hover();

    for (const part of ['resize-start', 'resize-end', 'progress'] as const) {
      const look = await shape(grip(page, part));
      expect(Number.parseFloat(look.rx), part).toBe(0);
      await shown(grip(page, part));
    }
    expect((await shape(grip(page, 'resize-end'))).width).toBe(5);
    expect((await shape(grip(page, 'progress'))).width).toBe(5);
    expect((await shape(grip(page, 'progress'))).height).toBe(12);
    for (const side of ['start', 'end'] as const) {
      const look = await shape(bar(page, 'a').locator(`.gantt__link-handle[data-side="${side}"]`));
      expect(Number.parseFloat(look.rx), side).toBe(0);
      expect(look.width, side).toBe(10);
      expect(look.height, side).toBe(10);
    }
    expect((await shape(handle(page, 'a', 'resize-end'))).width).toBeGreaterThanOrEqual(8);
    expect(problems.list).toEqual([]);
  });

  test('FR-EDIT-1, FR-THEME-7: the pointer finds a handle where the theme draws it', async ({
    page,
  }) => {
    const problems = watchPage(page);
    await openEdit(page, LINKED);
    // Wide marks, far from the bar (and the link handles further still): a zone of the default
    // size would not reach them.
    await theme(
      page,
      '--gantt-handle-size: 8px; --gantt-handle-gap: 12px; --gantt-link-handle-gap: 10px;',
    );
    await bar(page, 'a').hover();

    const px = await pxPerDay(page);
    const look = await shape(grip(page, 'resize-end'));
    expect(look.width).toBe(8);
    expect(look.x - (await endOf(page))).toBe(13.5);
    const from = centre(await boxOf(grip(page, 'resize-end')));
    await drag(page, from, { x: from.x + px, y: from.y });
    const change = changeOf(await committed(page), 'a');
    expect(change.after.endExclusive - change.before.endExclusive).toBe(DAY);
    expect(problems.list).toEqual([]);
  });

  test('FR-EDIT-1: the handle under the pointer is filled, and only that one', async ({ page }) => {
    const problems = watchPage(page);
    await openEdit(page, LINKED);
    await bar(page, 'a').hover();
    const fill = (locator: Locator): Promise<string> =>
      locator.evaluate((rect) => getComputedStyle(rect).fill);
    const [end, progress] = [grip(page, 'resize-end'), grip(page, 'progress')];
    const quiet = await fill(end);
    const line = (locator: Locator): Promise<string> =>
      locator.evaluate((rect) => getComputedStyle(rect).stroke);
    // At rest the line has the colour of the links; in use it is all in the colour of the text.
    const text = await bar(page, 'a').evaluate((node) => {
      const probe = node.closest('.gantt')!.appendChild(document.createElement('i'));
      probe.style.color = 'var(--gantt-foreground-color)';
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    expect(await line(end)).not.toBe(text);
    expect(quiet).not.toBe(await line(end));

    const at = centre(await boxOf(end));
    await page.mouse.move(at.x, at.y);
    await expect.poll(() => fill(end)).toBe(text);
    await expect.poll(() => line(end)).toBe(text);
    expect(await fill(progress)).toBe(quiet);
    const bullet = linkHandle(page, 'a', 'end');
    const there = centre(await boxOf(bullet));
    await page.mouse.move(there.x, there.y);
    await expect.poll(() => fill(bullet)).toBe(text);
    await expect.poll(() => fill(end)).toBe(quiet);
    expect(problems.list).toEqual([]);
  });

  test('FR-THEME-7: a link handle is found where the theme moves it', async ({ page }) => {
    const problems = watchPage(page);
    await openEdit(page, LINKED);
    await theme(page, '--gantt-link-handle-gap: 15.5px; --gantt-link-handle-size: 10px;');
    await bar(page, 'a').hover();

    const look = await shape(linkHandle(page, 'a', 'end'));
    expect(look.x + look.width / 2 - (await endOf(page))).toBe(30);
    const bullet = await boxOf(linkHandle(page, 'a', 'end'));
    // A press on it starts a link, not a move of the bar.
    await page.mouse.move(bullet.x + bullet.width / 2, bullet.y + bullet.height / 2);
    await page.mouse.down();
    await page.mouse.move(bullet.x + 60, bullet.y + 60, { steps: 4 });
    await expect(page.locator('#gantt .gantt__link-preview')).toBeAttached();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(problems.list).toEqual([]);
  });
});
