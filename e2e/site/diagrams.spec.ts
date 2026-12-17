import { expect, test } from '@playwright/test';

/**
 * The drawings of the concept pages (`apps/site/src/components/diagrams/`), on the built site
 * (`pnpm test:e2e:site`): they are text and boxes rather than pictures, so their words are on the
 * page, a screen reader gets each chart in words, and a phone does not scroll them sideways.
 */

test('NFR-DX-1: How data flows is two lanes of steps, written as text', async ({ page }) => {
  await page.goto('guides/concepts/');
  const lanes = page.locator('.flow figure');
  await expect(lanes).toHaveCount(2);
  await expect(lanes.nth(0).locator('li')).toHaveCount(4);
  await expect(lanes.nth(1).locator('li')).toHaveCount(5);
  await expect(lanes.nth(1)).toContainText('Cancelled: nothing changes');
});

test('NFR-DX-1: each link type is drawn with the edges it ties, and described in words', async ({
  page,
}) => {
  await page.goto('guides/concepts/links-and-types/');
  const charts = page.locator('.timeline');
  await expect(charts).toHaveCount(7);
  for (const type of ['FS', 'SS', 'FF', 'SF']) {
    const chart = charts.filter({ has: page.getByText(type, { exact: true }) });
    await expect(chart.locator('.bar')).toHaveCount(2);
    await expect(chart.locator('.knot')).toHaveCount(2);
    await expect(chart.locator('.sr-only')).toContainText('An edge of B is tied to an edge of A');
  }
});

test('NFR-DX-1: the drawings fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of [
    'guides/concepts/',
    'guides/concepts/links-and-types/',
    'guides/concepts/dates-and-time/',
    'guides/concepts/work-calendar/',
  ]) {
    await page.goto(path);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(wide, path).toBe(false);
  }
});
