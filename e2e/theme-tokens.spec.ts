import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { watchPage } from './edit-harness';

/**
 * The optional theme tokens (FR-THEME-7) where only the cascade of a real browser can tell: a
 * token set above the chart reaches it, the radius of a bar can be replaced although the renderer
 * writes it as an SVG attribute, and a group takes its own colour without losing to nothing when
 * the token is unset.
 */

const PLAIN = '#gantt .gantt__bar:not([data-group]):not([data-type="milestone"]) .gantt__bar-track';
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
});
