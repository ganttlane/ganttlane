import { expect, type Locator, test } from '@playwright/test';

import { openExample } from './example';

/**
 * The Tailwind example on the built site (FR-THEME-5): the classes of `classNames`, of the tasks, the
 * links and the columns, with the CSS that Tailwind itself generated in the build.
 */

const css = (pane: Locator, selector: string, property: string): Promise<string> =>
  pane
    .locator(selector)
    .first()
    .evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);

for (const mode of ['vanilla', 'react'] as const) {
  test(`FR-THEME-5: Tailwind utilities style the parts, over the theme of the library (${mode})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.emulateMedia({ colorScheme: 'light' });
    const section = await openExample(page, 'tailwind');
    if (mode === 'react') {
      await section.getByRole('button', { name: 'React', exact: true }).click();
    }
    const pane = section.locator(`.demo__pane[data-pane="${mode}"]`);
    const bar = pane.locator('.gantt__bar').first();
    await expect(bar).toBeVisible();

    // A plain utility, one that reads a registered property, a theme colour and a token.
    expect(await css(pane, '.gantt', 'background-color')).toBe('rgb(255, 255, 255)');
    expect(await css(pane, '.gantt__bar-label', 'font-size')).toBe('12px');
    expect(await css(pane, '.gantt__bar-label', 'font-weight')).toBe('500');
    expect(await css(pane, '.gantt__bar-track', 'rx')).toBe('2px');
    expect(await css(pane, '.gantt__header-cell[data-current]', 'background-color')).toBe(
      await css(pane, '.gantt__nonworking-day', 'fill'),
    );
    // An item: one link in a colour of its own, and the columns of the list.
    const plain = await css(pane, '.gantt__link:not([class*="link-color"]) path', 'stroke');
    const critical = await css(pane, '.gantt__link[class*="link-color"] path', 'stroke');
    expect(critical).not.toBe(plain);
    for (const role of ['columnheader', 'gridcell']) {
      expect(await css(pane, `[role="${role}"][data-column="done"]`, 'font-variant-numeric')).toBe(
        'tabular-nums',
      );
    }

    // The classes change on the same bar.
    const node = await bar.elementHandle();
    await pane.getByLabel('Bars').selectOption('round');
    await expect.poll(() => css(pane, '.gantt__bar-track', 'rx')).toBe('10px');
    expect(await bar.evaluate((now, before) => now === before, node)).toBe(true);

    // `dark:` follows the switch of the site.
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
    });
    await expect.poll(() => css(pane, '.gantt', 'background-color')).not.toBe('rgb(255, 255, 255)');
    expect(await css(pane, '.gantt-task-list', 'background-color')).toBe(
      await css(pane, '.gantt', 'background-color'),
    );
    expect(errors).toEqual([]);
  });
}

test('FR-THEME-5: what Tailwind writes for the example stays in its demo', async ({ page }) => {
  const section = await openExample(page, 'tailwind');
  await expect(section.locator('.gantt__bar').first()).toBeVisible();
  const outside = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-stone-500'),
  );
  expect(outside).toBe('');
  const theming = await openExample(page, 'theming');
  await expect(theming.locator('.gantt__bar').first()).toBeVisible();
  expect(
    await theming
      .locator('.gantt')
      .first()
      .evaluate((root) => getComputedStyle(root).getPropertyValue('--color-stone-500')),
  ).toBe('');
});
