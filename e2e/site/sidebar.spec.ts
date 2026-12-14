import { readFileSync } from 'node:fs';

import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The sidebar of the built site (`pnpm test:e2e:site`): every page carries the branch of the tree
 * it sits on and nothing else. Of the top-level groups the one of the page is open with all of its
 * contents, and the others are one link to their first page. In the API reference the module of the
 * page is open with its kinds (the one that holds the page open), and the other modules are links
 * to their pages (`apps/site/src/route-data.ts`, `apps/site/typedoc/sidebar.ts`).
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
  '@ganttlane/dom/toolbar',
  '@ganttlane/react',
  '@ganttlane/react/core',
];

/** Where the top-level groups lead when the page is not in them. */
const LANDING = {
  'Getting started': '/ganttlane/getting-started/introduction/',
  Guides: '/ganttlane/guides/concepts/',
  Examples: '/ganttlane/examples/',
  'API reference': '/ganttlane/api/',
} as const;

/** The last interface of the largest module: far down a list of almost 300. */
const FAR_DOWN = 'api/ganttlane/core/interfaces/zoomtooptions/';

const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const current = (page: Page) => sidebar(page).locator('a[aria-current="page"]');

/** The labels of the open groups of the sidebar, from the top. */
const openGroups = async (page: Page): Promise<string[]> =>
  (await sidebar(page).locator('details[open] > summary').allInnerTexts()).map((text) =>
    text.trim(),
  );

/** The API reference group of the sidebar. */
const apiGroup = (page: Page) =>
  sidebar(page).locator('.top-level > li > details', { hasText: /^\s*API reference/ });

/** The labels of the kinds (Functions, Interfaces, ...) the module of the page lists, sorted. */
const kindsOfModule = async (page: Page): Promise<string[]> =>
  (await apiGroup(page).locator('details details > summary').allInnerTexts())
    .map((text) => text.trim())
    .sort();

test('NFR-DX-1: the sidebar opens the branch of the page and links the others', async ({
  page,
}) => {
  for (const [path, root] of [
    ['getting-started/installation/', 'Getting started'],
    ['guides/options/', 'Guides'],
    ['guides/concepts/hierarchy/', 'Guides'],
    ['examples/basics/', 'Examples'],
    ['examples/customization/', 'Examples'],
    ['api/', 'API reference'],
    ['api/ganttlane/react/', 'API reference'],
    ['api/ganttlane/dom/facade/functions/createchart/', 'API reference'],
  ] as const) {
    await page.goto(path);
    const top = sidebar(page).locator('.top-level > li');
    expect(await top.locator('> details > summary').allInnerTexts(), path).toEqual([root]);
    for (const [label, href] of Object.entries(LANDING)) {
      if (label === root) continue;
      await expect(top.locator('> a', { hasText: label }), `${path}: ${label}`).toHaveAttribute(
        'href',
        href,
      );
    }
  }

  // Outside the API reference no group is closed: it is open, or it is a page of its own (a group
  // of the examples), which the sidebar links to.
  for (const path of ['guides/options/', 'examples/', 'examples/customization/']) {
    await page.goto(path);
    await expect(sidebar(page).locator('details:not([open])'), path).toHaveCount(0);
  }
});

test('NFR-DX-1: in the API reference the sidebar opens the module of the page and its kind', async ({
  page,
}) => {
  await page.goto(FAR_DOWN);
  expect(await openGroups(page)).toEqual(['API reference', '@ganttlane/core', 'Interfaces']);
  expect(await kindsOfModule(page)).toEqual([
    'Functions',
    'Interfaces',
    'Type Aliases',
    'Variables',
  ]);
  await expect(current(page)).toHaveText('ZoomToOptions');

  // The other modules are links to their pages, each with its own branch.
  const others = apiGroup(page).locator('> ul > li > a');
  await expect(others).toHaveText(['Overview', ...MODULES.slice(1)]);
  await expect(others.nth(3)).toHaveAttribute('href', '/ganttlane/api/ganttlane/dom/');
});

test('NFR-DX-1: on the page of a module the sidebar marks that module, with its kinds closed', async ({
  page,
}) => {
  for (const name of MODULES) {
    await page.goto(`api/${name.slice(1)}/`);
    // The module opens with its own page first, as "Overview", which is the one marked.
    await expect(current(page), name).toHaveText(['Overview']);
    await expect(current(page), name).toHaveAttribute('href', `/ganttlane/api/${name.slice(1)}/`);
    expect(await openGroups(page), name).toEqual(['API reference', name]);
    await expect(apiGroup(page).locator('> ul > li > a'), name).toHaveText([
      'Overview',
      ...MODULES.filter((other) => other !== name),
    ]);
  }

  await page.goto('api/ganttlane/react/');
  expect(await kindsOfModule(page)).toEqual([
    'Functions',
    'Interfaces',
    'References',
    'Type Aliases',
    'Variables',
  ]);
});

/**
 * How a row of the sidebar looks: the row (a link, or the summary of a group), its label and its
 * arrow, which is a drawn image after a link and an icon in a summary.
 */
async function lookOf(row: Locator) {
  return row.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const label = element.querySelector('.large') ?? element.querySelector('span');
    const labelStyle = getComputedStyle(label ?? element);
    const isLink = element instanceof HTMLAnchorElement;
    const arrow = isLink
      ? getComputedStyle(element, '::after')
      : getComputedStyle(element.querySelector('.caret') ?? element);
    return {
      height: Math.round(box.height * 10) / 10,
      width: Math.round(box.width),
      labelOffset:
        Math.round(((label ?? element).getBoundingClientRect().left - box.left) * 10) / 10,
      label: [labelStyle.fontSize, labelStyle.fontWeight, labelStyle.color],
      arrow: [arrow.width, arrow.height, isLink ? arrow.backgroundColor : arrow.color],
      drawn: isLink ? arrow.content !== 'none' : true,
    };
  });
}

/** A pattern for text that is the label and nothing else. */
const exactly = (label: string): RegExp => new RegExp(`^\\s*${label}\\s*$`);

test('NFR-DX-1: a link for a closed branch looks like the closed group, and a leaf has no arrow', async ({
  page,
}) => {
  // The link of a branch, and then the group it has opened to on its own page: same row, same
  // label, in the sidebar of a wide screen and in the menu of a narrow one.
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const menu = async () => {
      if (width < 800) await page.getByRole('button', { name: 'Menu' }).click();
    };
    for (const [from, label, landing] of [
      ['guides/options/', 'Getting started', LANDING['Getting started']],
      ['guides/options/', 'Examples', LANDING.Examples],
      ['examples/basics/', 'Guides', LANDING.Guides],
      ['examples/customization/', 'Time scale', '/ganttlane/examples/time-scale/'],
      ['guides/options/', 'API reference', LANDING['API reference']],
      ['api/ganttlane/react/', '@ganttlane/dom', '/ganttlane/api/ganttlane/dom/'],
    ] as const) {
      const where = `${width}px, ${from} to ${landing}: ${label}`;
      await page.goto(from);
      await menu();
      const link = sidebar(page).locator('a[data-branch]', { hasText: exactly(label) });
      await expect(link, where).toHaveCount(1);
      const closed = await lookOf(link);
      expect(closed.drawn, where).toBe(true);

      await link.click();
      await page.waitForURL((url) => url.pathname === landing);
      await menu();
      const group = sidebar(page).locator('summary', { hasText: exactly(label) });
      await expect(group, where).toHaveCount(1);
      expect(await lookOf(group), where).toEqual(closed);
    }
  }

  // A page has no arrow, in the group that is open or in a list.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('guides/options/');
  for (const name of ['Options', 'Events', 'Overview']) {
    const leaf = sidebar(page).getByRole('link', { name, exact: true }).first();
    expect((await lookOf(leaf)).drawn, name).toBe(false);
  }
});

test('NFR-DX-1: a link for a branch says that it opens a section, and the arrow is not announced', async ({
  page,
}) => {
  await page.goto('api/ganttlane/react/');
  const branches = sidebar(page).locator('a[data-branch]');
  // Three sections and eight modules besides the one the page is in.
  await expect(branches).toHaveCount(3 + (MODULES.length - 1));
  for (const link of await branches.all()) {
    await expect(link).toHaveAccessibleDescription('Opens a section');
    // The name is the label alone: the arrow is a style, and the hint a description.
    await expect(link).toHaveAccessibleName((await link.innerText()).trim());
  }
  // A link to a page, the one marked as current among them, carries no hint.
  await expect(current(page)).toHaveAccessibleDescription('');
  await expect(current(page)).not.toHaveAttribute('aria-describedby');
});

test('NFR-DX-1: axe finds nothing the sidebar adds to a page', async ({ page }) => {
  for (const path of ['guides/options/', 'api/ganttlane/react/', FAR_DOWN]) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).include('#starlight__sidebar').analyze();
    expect(
      results.violations.map(
        ({ id, nodes }) =>
          `${id}: ${nodes
            .map(({ target }) => target.join(' '))
            .slice(0, 3)
            .join(' | ')}`,
      ),
      path,
    ).toEqual([]);
  }
});

test('NFR-DX-1: a group the reader opened or closed is not kept on the next page', async ({
  page,
}) => {
  const saved = () => page.evaluate(() => sessionStorage.getItem('sl-sidebar-state') ?? '');
  const labels = ['API reference', '@ganttlane/core', 'Interfaces'];

  // Same branch, so Starlight would otherwise bring the groups the reader left open or shut.
  await page.goto(FAR_DOWN);
  await sidebar(page).locator('summary', { hasText: 'Functions' }).click();
  await expect.poll(saved).toContain('true');
  await page.goto('api/ganttlane/core/interfaces/zoomoptions/');
  expect(await openGroups(page)).toEqual(labels);

  await sidebar(page).locator('summary', { hasText: 'Interfaces' }).click();
  await expect.poll(saved).toContain('false');
  await page.goto('api/ganttlane/core/interfaces/zoomanchor/');
  expect(await openGroups(page)).toEqual(labels);
});

test('NFR-DX-1: the sidebar shows the entry of the page without scrolling it', async ({ page }) => {
  // Far down in a long group, on a first visit.
  await page.goto('guides/faq/');
  await expect(current(page)).toBeInViewport();
  await page.goto(FAR_DOWN);
  await expect(current(page)).toBeInViewport();

  // On the same branch from another page: Starlight puts the sidebar back where it was left, which
  // is far from the entry of this page. (The saved position is only used on the same branch.)
  await page.goto('api/ganttlane/core/interfaces/ganttcore/');
  await sidebar(page).locator('summary', { hasText: 'Functions' }).click();
  await page.goto(FAR_DOWN);
  await expect(current(page)).toBeInViewport();
});

test('NFR-DX-1: the menu of a narrow screen shows the entry of the page when opened', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(FAR_DOWN);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(current(page)).toBeInViewport();
  expect(await openGroups(page)).toEqual(['API reference', '@ganttlane/core', 'Interfaces']);
});

test('NFR-DX-1: a module of the sidebar and a name on its page reach an export', async ({
  page,
}) => {
  await page.goto('guides/options/');
  await sidebar(page).getByRole('link', { name: 'API reference', exact: true }).click();
  await expect(page).toHaveURL(/\/ganttlane\/api\/$/);
  await expect(apiGroup(page).locator('> ul > li > a')).toHaveText(['Overview', ...MODULES]);

  await sidebar(page).getByRole('link', { name: '@ganttlane/react', exact: true }).click();
  await page.locator('main').getByRole('link', { name: 'GanttChart', exact: true }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('GanttChart');
  await expect(current(page)).toHaveText('GanttChart');
  expect(await openGroups(page)).toEqual(['API reference', '@ganttlane/react', 'Functions']);

  // A re-export leads to the module that defines it, and the sidebar follows.
  await page.goto('api/ganttlane/react/');
  await page.locator('main').getByRole('link', { name: 'Task', exact: true }).click();
  await expect(page).toHaveURL(/\/ganttlane\/api\/ganttlane\/core\/interfaces\/task\/$/);
  expect(await openGroups(page)).toEqual(['API reference', '@ganttlane/core', 'Interfaces']);
  await expect(current(page)).toHaveText('Task');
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
