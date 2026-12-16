import { readdirSync, statSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { groups, openExample } from './example';

/**
 * The files of an example behind its tabs, on the built site: their code is not in the page until
 * the tab is opened (`apps/site/integrations/example-code.ts`, `src/lib/code-client.ts`), and the
 * search of the site finds it all the same.
 */
const dist = `${import.meta.dirname}/../../apps/site/dist`;

/** The largest page of a group, bytes of HTML: 824 kB with its hidden files out, 3.2 MB with them. */
const MAX_GROUP_PAGE = 1e6;

const FILES = '**/_astro/code/*.html';

const tabs = (section: Locator): Locator =>
  section.locator('starlight-tabs[data-sync-key="example-file"] [role="tab"]');

const tab = (section: Locator, file: string): Locator =>
  section.getByRole('tab', { name: file, exact: true });

/** The file of the example that is shown. */
const shown = (section: Locator): Locator =>
  section
    .locator('starlight-tabs[data-sync-key="example-file"] > [role="tabpanel"]')
    .filter({ visible: true });

/** The addresses of the files of code the page asks for from now on. */
function loads(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/_astro/code/')) urls.push(request.url());
  });
  return urls;
}

test('NFR-DX-1: the page of a group is built without the code of its hidden files', async ({
  request,
}) => {
  for (const group of groups) {
    const html = await (await request.get(`examples/${group.slug}/`)).text();
    expect(Buffer.byteLength(html), group.slug).toBeLessThan(MAX_GROUP_PAGE);

    // Every file but the first of each example is out of the page, in a file of its own.
    const hidden = group.examples.map(
      ({ slug }) =>
        readdirSync(`${import.meta.dirname}/../../examples/${slug}`).filter((name) =>
          /\.(?:tsx?|css)$/.test(name),
        ).length - 1,
    );
    const sources = [...html.matchAll(/ data-code-src="\/ganttlane\/([^"]+)"/g)].map(
      ([, source]) => source ?? '',
    );
    expect(sources, group.slug).toHaveLength(hidden.reduce((sum, count) => sum + count, 0));
    for (const source of sources) {
      expect(statSync(`${dist}/${source}`).size, source).toBeGreaterThan(0);
    }
  }
});

test('NFR-DX-1: the search of the header finds code that only hidden files have', async ({
  page,
  request,
}) => {
  // A name in the code of `before-hooks`, in no text and not in the page as it is built.
  const word = 'refuseLinks';
  const html = await (await request.get('examples/editing/')).text();
  expect(html).not.toContain(word);

  await page.goto('');
  await page
    .getByRole('button', { name: /search/i })
    .first()
    .click();
  await page.locator('.pagefind-ui__search-input').fill(word);

  const result = page.locator('.pagefind-ui__result').first();
  await expect(result.locator('mark', { hasText: word }).first()).toBeVisible();
  await expect(result.locator('a[href*="/examples/editing/"]').first()).toBeVisible();
});

test('NFR-DX-1: a hidden file is loaded when its tab is opened, and the page does not move', async ({
  page,
}) => {
  const urls = loads(page);
  // Not the first of its group: the examples above it open the same file, and must not push it down.
  const section = await openExample(page, 'undo-redo');
  await expect(shown(section).locator('.ec-line').first()).toBeVisible();
  expect(urls).toEqual([]);

  const react = tab(section, 'react.tsx');
  await react.scrollIntoViewIfNeeded();
  const before = (await react.boundingBox())?.y ?? 0;
  await react.click();
  await expect(shown(section)).toContainText("from '@ganttlane/react'");
  await expect(shown(section).getByRole('button', { name: 'Copy to clipboard' })).toBeAttached();
  await page.waitForLoadState('networkidle');
  expect(Math.abs(((await react.boundingBox())?.y ?? 0) - before)).toBeLessThan(2);

  // The same tab is open in the other examples of the page: the far ones wait for the reader.
  expect(urls.length).toBeGreaterThan(0);
  const { examples = [] } = groups.find(({ slug }) => slug === 'editing') ?? {};
  expect(urls.length).toBeLessThan(examples.length);

  // Opened again, it is in the page already.
  await tab(section, 'data.ts').click();
  await expect(shown(section).locator('.ec-line').first()).toBeVisible();
  const mine = urls[0];
  await react.click();
  await expect(shown(section)).toContainText("from '@ganttlane/react'");
  expect(urls.filter((url) => url === mine)).toHaveLength(1);
});

test('NFR-DX-1: the space kept for a hidden file is the height of its code', async ({ page }) => {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(FILES, async (route) => {
    await held;
    await route.continue();
  });
  const section = await openExample(page, 'theming'); // folded files and short ones
  const names = (await tabs(section).allInnerTexts()).map((name) => name.trim());
  const heights = async (loaded: boolean): Promise<number[]> => {
    const all: number[] = [];
    for (const name of names) {
      await tab(section, name).click();
      const block = shown(section).locator('pre');
      if (loaded) await expect(block.locator('.ec-line').first()).toBeVisible();
      all.push((await block.boundingBox())?.height ?? 0);
    }
    return all;
  };

  const kept = await heights(false);
  await expect(section.locator('pre[data-code-src]')).toHaveCount(names.length - 1);
  release();
  const full = await heights(true);

  expect(names.length).toBeGreaterThan(3);
  for (const [index, name] of names.entries()) {
    expect(kept[index], name).toBeGreaterThan(50);
    expect(Math.abs((full[index] ?? 0) - (kept[index] ?? 0)), name).toBeLessThan(2);
  }
});

test('NFR-DX-1: a file that does not load says so, and is tried again the next time', async ({
  page,
}) => {
  await page.route(FILES, (route) => route.abort());
  const section = await openExample(page, 'basic');
  await tab(section, 'react.tsx').click();

  await expect(shown(section)).toContainText('The code did not load.');
  await expect(shown(section).getByRole('link', { name: 'See it on GitHub' })).toHaveAttribute(
    'href',
    /\/examples\/basic$/,
  );

  await page.unroute(FILES);
  await tab(section, 'data.ts').click();
  await expect(shown(section).locator('.ec-line').first()).toBeVisible();
  await tab(section, 'react.tsx').click();
  await expect(shown(section)).toContainText("import '@ganttlane/react/styles.css'");
  await expect(shown(section)).not.toContainText('The code did not load.');
});

test('NFR-DX-1: the tab a visitor chose is open, with its code, on the next page', async ({
  page,
}) => {
  const first = await openExample(page, 'basic');
  await tab(first, 'react.tsx').click();
  await expect(shown(first).locator('.ec-line').first()).toBeVisible();

  const next = await openExample(page, 'undo-redo');

  await expect(tab(next, 'react.tsx')).toHaveAttribute('aria-selected', 'true');
  await expect(shown(next)).toContainText("from '@ganttlane/react'");
});
