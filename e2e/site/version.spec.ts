import { readFileSync } from 'node:fs';

import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/**
 * The version on the header of the built site (`pnpm test:e2e:site`): `v0.6.0`, the version in the
 * manifest of `@ganttlane/core` when the site was built, in the header of a wide screen and in the
 * menu of a narrow one (`apps/site/src/components/SocialIcons.astro`). The markup is
 * `a[data-site-version]`, whose attribute is the version and whose text is `v` and the version.
 */
const manifest = (name: string): string =>
  (
    JSON.parse(
      readFileSync(`${import.meta.dirname}/../../packages/${name}/package.json`, 'utf8'),
    ) as { version: string }
  ).version;

const version = manifest('core');
const CHANGELOG = 'https://github.com/ganttlane/ganttlane/blob/main/packages/core/CHANGELOG.md';

/** The labels the reader can see (the header and the menu both have one in the page). */
const shown = (page: Page) => page.locator('a[data-site-version]:visible');

test('NFR-DX-1: core, dom and react are one version, the one the site shows', () => {
  expect(version).toMatch(/^\d+\.\d+\.\d+/);
  expect(manifest('dom')).toBe(version);
  expect(manifest('react')).toBe(version);
});

test('NFR-DX-1: the header of a wide screen shows the version of the packages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of [
    '',
    'getting-started/introduction/',
    'guides/options/',
    'api/ganttlane/core/',
  ]) {
    await page.goto(path);
    const label = shown(page);
    await expect(label, path).toHaveCount(1);
    await expect(label, path).toHaveText(`v${version}`);
    await expect(label, path).toHaveAttribute('data-site-version', version);
    // The changelog of the packages, which has the entry of this version.
    await expect(label, path).toHaveAttribute('href', CHANGELOG);
    // Part of the header: above the page, not in the way of the content.
    const box = await label.boundingBox();
    const header = await page.locator('header.header').boundingBox();
    expect(box?.y, path).toBeGreaterThanOrEqual(header?.y ?? 0);
    expect((box?.y ?? 0) + (box?.height ?? 0), path).toBeLessThanOrEqual(
      (header?.y ?? 0) + (header?.height ?? 0),
    );
  }
});

test('NFR-DX-1: the menu of a narrow screen shows the version too', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('guides/options/');
  // Closed, the menu is not on the screen, and neither is the label.
  await expect(shown(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(shown(page)).toHaveCount(1);
  await expect(shown(page)).toHaveText(`v${version}`);
  await expect(shown(page)).toHaveAttribute('data-site-version', version);
});

test('NFR-DX-1: the label of the version is a link that says what it leads to', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('guides/options/');
  const link = page.getByRole('link', { name: `v${version}` });
  await expect(link).toHaveAccessibleDescription('Changelog');
  await expect(link).toHaveAttribute('href', CHANGELOG);
});

test('NFR-A11Y-1: the label of the version has no accessibility violation, in either theme', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('guides/options/');
  for (const theme of ['light', 'dark']) {
    await page.locator('starlight-theme-select select').first().selectOption(theme);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const results = await new AxeBuilder({ page })
      .include('header.header a[data-site-version]')
      .analyze();
    expect(
      results.violations.map(({ id, nodes }) => `${id}: ${nodes.length}`),
      theme,
    ).toEqual([]);
  }
});

// The switcher and the banner of an archive come with a second major version
// (`e2e/site/versions.spec.ts`): the plain build has neither.
test('NFR-DX-1: with one version of the documentation there is no switcher and no banner', async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('guides/options/');
  await expect(shown(page)).toHaveCount(1);
  await expect(page.locator('ganttlane-version-select, .archive-banner')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  expect(await (await request.get('versions.json')).json()).toEqual([
    { major: Number(version.split('.')[0]), version, path: '/ganttlane/' },
  ]);
});
