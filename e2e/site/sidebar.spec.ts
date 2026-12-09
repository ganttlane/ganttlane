import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

/**
 * The sidebar of the built site (`pnpm test:e2e:site`): of the top-level groups only the one that
 * holds the page being read is open, with everything inside it, and the API reference is a list of
 * its modules, whose pages list every export (`apps/site/typedoc/sidebar.ts`,
 * `apps/site/src/route-data.ts`).
 */
const dist = `${import.meta.dirname}/../../apps/site/dist`;

const MODULES = [
  '@ganttlane/core',
  '@ganttlane/core/migrate',
  '@ganttlane/core/schema',
  '@ganttlane/dom',
  '@ganttlane/dom/dom-utils',
  '@ganttlane/dom/facade',
  '@ganttlane/dom/task-list',
  '@ganttlane/react',
  '@ganttlane/react/core',
];

const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Main' });

/** The open top-level groups of the sidebar. */
const openRootGroups = (page: Page) => sidebar(page).locator('.top-level > li > details[open]');

/** Their labels, from the top. */
const openRoots = async (page: Page): Promise<string[]> =>
  (await openRootGroups(page).locator('> summary').allInnerTexts()).map((text) => text.trim());

test('NFR-DX-1: the sidebar opens the group of the page, all of it, and no other', async ({
  page,
}) => {
  for (const [path, root] of [
    ['getting-started/installation/', 'Getting started'],
    ['guides/options/', 'Guides'],
    ['guides/concepts/hierarchy/', 'Guides'],
    ['examples/basic/', 'Examples'],
    ['api/', 'API reference'],
    ['api/ganttlane/react/', 'API reference'],
    ['api/ganttlane/dom/facade/functions/createchart/', 'API reference'],
  ] as const) {
    await page.goto(path);
    expect(await openRoots(page), path).toEqual([root]);
    await expect(openRootGroups(page).locator('details:not([open])'), path).toHaveCount(0);
  }
});

test('NFR-DX-1: a group the reader opened is closed again on the next page', async ({ page }) => {
  await page.goto('guides/options/');
  await sidebar(page).locator('summary', { hasText: 'Examples' }).click();
  await expect.poll(() => openRoots(page)).toEqual(['Guides', 'Examples']);

  // Same sidebar, so Starlight would otherwise bring the open groups of the page before.
  await page.goto('guides/events/');

  expect(await openRoots(page)).toEqual(['Guides']);
});

test('NFR-DX-1: on the page of a module the sidebar marks that module, and only it', async ({
  page,
}) => {
  for (const name of MODULES) {
    await page.goto(`api/${name.slice(1)}/`);
    await expect(sidebar(page).locator('a[aria-current="page"]'), name).toHaveText([name]);
    await expect(openRootGroups(page).locator('details'), name).toHaveCount(0);
  }
});

test('NFR-DX-1: the sidebar shows the entry of the page without scrolling it', async ({ page }) => {
  const current = sidebar(page).locator('a[aria-current="page"]');

  // Far down in a long group, on a first visit.
  await page.goto('guides/faq/');
  await expect(current).toBeInViewport();

  // From a long group to another one: the scroll position saved there does not fit here.
  await sidebar(page).locator('summary', { hasText: 'Examples' }).click();
  await sidebar(page).getByRole('link', { name: 'A large plan', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A large plan');
  await expect(current).toBeInViewport();
});

test('NFR-DX-1: a module of the sidebar and a name on its page reach an export', async ({
  page,
}) => {
  await page.goto('api/');
  const api = sidebar(page).locator('details', { has: page.locator('a[href="/ganttlane/api/"]') });
  await expect(api.locator('a')).toHaveText(['Overview', ...MODULES]);

  await sidebar(page).getByRole('link', { name: '@ganttlane/react', exact: true }).click();
  await page.locator('main').getByRole('link', { name: 'GanttChart', exact: true }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('GanttChart');
  await expect(sidebar(page).locator('a[aria-current="page"]')).toHaveText('GanttChart');

  // A re-export leads to the module that defines it, and the sidebar follows.
  await page.goto('api/ganttlane/react/');
  await page.locator('main').getByRole('link', { name: 'Task', exact: true }).click();
  await expect(page).toHaveURL(/\/ganttlane\/api\/ganttlane\/core\/interfaces\/task\/$/);
  expect(await openRoots(page)).toEqual(['API reference']);
  await expect(sidebar(page).locator('a[aria-current="page"]')).toHaveText('Task');
});

test('NFR-DX-1: the page of a module links the page of every export', async ({ request }) => {
  const sitemap = await (await request.get('sitemap-0.xml')).text();
  const paths = [...sitemap.matchAll(/<loc>([^<]*\/ganttlane\/api\/ganttlane\/[^<]*)<\/loc>/g)].map(
    (match) => new URL(match[1] ?? '').pathname,
  );
  const modules = MODULES.map((name) => `/ganttlane/api/${name.slice(1)}/`);
  const linked = new Set<string>();
  for (const path of modules) {
    const html = readFileSync(`${dist}${path.replace('/ganttlane', '')}index.html`, 'utf8');
    const main = html.slice(html.indexOf('<main '), html.indexOf('</main>'));
    for (const [, href] of main.matchAll(/<a href="([^"]+)"/g)) linked.add(href ?? '');
  }

  const exported = paths.filter((path) => !modules.includes(path));
  expect(exported.length).toBeGreaterThan(300);
  expect(exported.filter((path) => !linked.has(path))).toEqual([]);
});
