import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * The accent of the site (`apps/site/src/styles/accent.css`) is the blue of the logo, and text in it
 * or on it is readable on every kind of page.
 */

const PAGES = ['', 'getting-started/installation/', 'guides/options/', 'examples/', 'api/'];

for (const theme of ['light', 'dark'] as const) {
  test(`FR-A11Y-3: links, the sidebar and code have enough contrast, ${theme}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.addInitScript((value) => {
      localStorage.setItem('starlight-theme', value);
    }, theme);

    for (const path of PAGES) {
      await page.goto(path);
      const accent = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--sl-color-accent').trim(),
      );
      expect(accent, path).toBe(theme === 'light' ? '#3f6fd1' : '#4170d3');

      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(
        violations.flatMap(({ nodes }) =>
          nodes.map(({ target, any }) => [target.join(' '), any[0]?.message]),
        ),
        path,
      ).toEqual([]);
    }
  });
}
