/**
 * The versions of the documentation (`pnpm test:e2e:versions`): the current site at the root with
 * the archive of a release under `v<major>/`, composed as `pages.yml` composes them
 * (`versions-fixture.ts`). The archive is the tree's own version; the current site is the same
 * tree, counted as the next major, without its FAQ page, and the archive without its toolbar page.
 */
import { globSync, readFileSync } from 'node:fs';

import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import { exampleSection, exampleUrl, groups } from './example';

const { version } = JSON.parse(
  readFileSync(`${import.meta.dirname}/../../packages/core/package.json`, 'utf8'),
) as { version: string };
const [major = 0, minor = 0] = version.split('.').map(Number);
/** The range the install commands of the archive name: the minor version too before 1.0. */
const range = major === 0 ? `${major}.${minor}` : `${major}`;
const newer = `${major + 1}.0.0`;

const ROOT = '/ganttlane/';
const OLD = `${ROOT}v${major}/`;
/** The archive, from the base URL of the tests. */
const old = (path = ''): string => `v${major}/${path}`;
const dist = `${import.meta.dirname}/../../apps/site/.versions/dist`;
const REPOSITORY = 'https://github.com/ganttlane/ganttlane';
const TAG = `%40ganttlane/core%40${version}`;
/** Starlight's link under a page to its source. */
const EDIT_LINK = `a[href^="${REPOSITORY}/edit/"]`;

/** Collects what the page logs as an error, and the address of what did not load. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const { url } = message.location();
    errors.push(url === '' ? message.text() : `${message.text()} (${url})`);
  });
  return errors;
}

/** The switcher that can be seen: the header's, or the one in the menu of a narrow screen. */
const switcher = (page: Page) =>
  page.locator('ganttlane-version-select select').filter({ visible: true });

const options = (page: Page) => switcher(page).locator('option');

/** The path of the page, without the server. */
const path = (page: Page): string => new URL(page.url()).pathname;

async function arrivesAt(page: Page, expected: string): Promise<void> {
  await expect.poll(() => path(page)).toBe(expected);
}

const banner = (page: Page) => page.locator('.archive-banner');

/** The code block of a command, among those shown. */
const block = (page: Page, command: string) =>
  page.locator('.expressive-code').filter({ hasText: command, visible: true }).first();

/** The block is shown with the command, and its copy button copies it. */
async function offers(page: Page, command: string): Promise<void> {
  const shown = block(page, command);
  await expect(shown.locator('pre'), command).toContainText(command);
  // The newlines of the copied code are U+007F.
  const copied = await shown.locator('button[data-code]').getAttribute('data-code');
  expect(copied?.split('\u007f').join('\n'), command).toContain(command);
}

/** The copied code of the page that has an install command naming a version of the library. */
const pinnedCopies = async (page: Page): Promise<string[]> =>
  (
    await page
      .locator('button[data-code]')
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-code') ?? ''))
  ).filter((code) => /(?:pnpm add|npm install|yarn add|bun add) @ganttlane\/\w+@/.test(code));

const MANAGERS = [
  ['pnpm', 'pnpm add'],
  ['npm', 'npm install'],
  ['Yarn', 'yarn add'],
  ['Bun', 'bun add'],
] as const;

test.describe('the archive of a release', () => {
  test('says on every kind of page that it is old, and is not indexed', async ({
    page,
    request,
  }) => {
    const errors = watchErrors(page);
    const group = groups[0]?.slug ?? '';
    for (const at of [
      '',
      'guides/options/',
      'api/ganttlane/core/',
      'examples/',
      `examples/${group}/`,
      '404.html',
    ]) {
      await page.goto(old(at));
      await expect(banner(page), at).toBeVisible();
      await expect(banner(page), at).toContainText(`Older version: ${version}.`);
      await expect(banner(page).getByRole('link'), at).toHaveAttribute('href', ROOT);
      await expect(page.locator('meta[name="robots"]'), at).toHaveAttribute('content', 'noindex');
      await expect(page.locator(EDIT_LINK), at).toHaveCount(0);
      await expect(page.locator('link[rel="canonical"], link[rel="sitemap"]'), at).toHaveCount(0);
    }
    // The address an example had: a script leads away from it at once, so it is read as served.
    const moved = await (await request.get(old('examples/basic/'))).text();
    expect(moved).toContain('name="robots" content="noindex"');
    expect(moved).toContain(`Older version: ${version}.`);
    expect((await request.get(old('sitemap-index.xml'))).status()).toBe(404);
    expect((await request.get(old('versions.json'))).status()).toBe(404);

    await page.goto(old('examples/basic/'));
    await arrivesAt(page, `${ROOT}${old(exampleUrl('basic').replace(/#.*/, ''))}`);
    expect(errors).toEqual([]);
  });

  test('is not what the current site says of itself', async ({ page, request }) => {
    const errors = watchErrors(page);
    for (const at of ['', 'guides/options/', 'api/ganttlane/core/']) {
      await page.goto(at);
      await expect(banner(page), at).toHaveCount(0);
      await expect(page.locator('meta[name="robots"]'), at).toHaveCount(0);
    }
    // Its install commands install the newest release: no version in them.
    await page.goto('');
    await offers(page, 'pnpm add @ganttlane/dom');
    await page.goto('getting-started/installation/');
    for (const [manager, add] of MANAGERS) {
      await page.getByRole('tab', { name: manager, exact: true }).first().click();
      await offers(page, `${add} @ganttlane/dom`);
    }
    await page.goto(exampleUrl('basic'));
    await offers(page, 'bun add @ganttlane/dom');
    await page.goto('guides/migration/');
    await offers(page, 'pnpm add @ganttlane/dom');
    for (const at of ['', 'getting-started/installation/', 'guides/migration/']) {
      await page.goto(at);
      expect(await pinnedCopies(page), at).toEqual([]);
    }
    await page.goto('guides/options/');
    await expect(page.locator(EDIT_LINK)).toBeVisible();
    expect(await (await request.get('versions.json')).json()).toEqual([
      { major: major + 1, version: newer, path: ROOT },
      { major, version, path: OLD },
    ]);
    expect(await (await request.get('sitemap-0.xml')).text()).not.toContain(OLD);
    expect(errors).toEqual([]);
  });

  test('names its major version in every install command, shown and copied', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(old());
    for (const [name, packages] of [
      ['Vanilla', `@ganttlane/dom@${range}`],
      ['React', `@ganttlane/react@${range} react react-dom`],
      ['Core only', `@ganttlane/core@${range}`],
    ] as const) {
      await page.getByRole('tab', { name, exact: true }).click();
      await offers(page, `pnpm add ${packages}`);
    }
    expect(await pinnedCopies(page)).toHaveLength(3);

    await page.goto(old('getting-started/installation/'));
    for (const [manager, add] of MANAGERS) {
      await page.getByRole('tab', { name: manager, exact: true }).first().click();
      for (const [name, packages] of [
        ['Vanilla', `@ganttlane/dom@${range}`],
        ['React', `@ganttlane/react@${range} react react-dom`],
        ['Core only', `@ganttlane/core@${range}`],
      ] as const) {
        await page.getByRole('tab', { name, exact: true }).first().click();
        await offers(page, `${add} ${packages}`);
      }
    }

    // The manager chosen last, Bun, is kept on the other pages.
    await page.goto(old(exampleUrl('basic')));
    await offers(page, `bun add @ganttlane/dom@${range}`);
    await offers(page, `bun add @ganttlane/react@${range} react react-dom`);

    // A block of the Markdown itself, without the tabs of the package managers.
    await page.goto(old('guides/migration/'));
    await offers(page, `pnpm add @ganttlane/dom@${range}`);
    await offers(page, `pnpm add @ganttlane/react@${range} react react-dom`);
    expect(errors).toEqual([]);
  });

  test('keeps every address of its pages in itself', () => {
    const wrong: string[] = [];
    let tagged = 0;
    const pages = globSync('**/*.html', { cwd: `${dist}/v${major}` });
    for (const file of pages) {
      const html = readFileSync(`${dist}/v${major}/${file}`, 'utf8');
      let current = 0;
      for (const [, element = '', address = ''] of html.matchAll(
        /<(a|link|script|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g,
      )) {
        // The way out: the link of the banner to the current documentation, once a page.
        if (element === 'a' && address === ROOT) current += 1;
        else if (address.startsWith('/') && !address.startsWith(OLD))
          wrong.push(`${file}: ${address}`);
        if (
          /ganttlane\.github\.io|ganttlane\/(?:(?:blob|tree|raw|edit)\/)?(?:refs\/heads\/)?(?:main|dev)\b/.test(
            address,
          )
        ) {
          wrong.push(`${file}: ${address}`);
        }
        if (address.startsWith(`${REPOSITORY}/`) && address.includes(TAG)) tagged += 1;
      }
      if (current > 1) wrong.push(`${file}: ${current} links to the current documentation`);
    }
    expect(pages.length).toBeGreaterThan(400);
    expect(tagged).toBeGreaterThan(100);
    expect(wrong.slice(0, 10)).toEqual([]);
  });

  test('leads from its start page and its menu to its own pages', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(old());
    await page.getByRole('link', { name: 'Get started' }).click();
    await arrivesAt(page, `${OLD}getting-started/introduction/`);
    const sidebar = page.getByRole('navigation', { name: 'Main' });
    await sidebar.getByRole('link', { name: 'Installation' }).click();
    await arrivesAt(page, `${OLD}getting-started/installation/`);
    await expect(page.locator('a[data-site-version]:visible')).toHaveAttribute(
      'href',
      `${REPOSITORY}/blob/${TAG}/packages/core/CHANGELOG.md`,
    );
    expect(errors).toEqual([]);
  });

  test('searches its own pages and opens them', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(old('guides/options/'));
    await page
      .getByRole('button', { name: /search/i })
      .first()
      .click();
    await page.locator('.pagefind-ui__search-input').fill('work calendar');
    const links = page.locator('.pagefind-ui__result-link');
    await expect(links.first()).toBeVisible();
    const found = await links.evaluateAll((all) =>
      all.map((link) => link.getAttribute('href') ?? ''),
    );
    expect(found.filter((href) => !href.startsWith(OLD))).toEqual([]);
    await links.first().click();
    await expect.poll(() => path(page)).toContain(OLD);
    await expect(banner(page)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('loads the code of a closed tab and mounts its live demos', async ({ page }) => {
    const errors = watchErrors(page);
    const loaded: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/_astro/code/')) loaded.push(new URL(request.url()).pathname);
    });
    await page.goto(old(exampleUrl('basic')));
    const section = exampleSection(page, 'basic');
    await section
      .locator('.demo__stage')
      .evaluate((stage) => stage.scrollIntoView({ block: 'center' }));
    await expect(
      section.locator('.demo__pane[data-pane="vanilla"] .gantt__bar').first(),
    ).toBeVisible();
    await section.getByRole('button', { name: 'React', exact: true }).click();
    await expect(
      section.locator('.demo__pane[data-pane="react"] .gantt__bar').first(),
    ).toBeVisible();

    await section.getByRole('tab', { name: 'vanilla.ts', exact: true }).click();
    const shown = section
      .locator('starlight-tabs[data-sync-key="example-file"] > [role="tabpanel"]')
      .filter({ visible: true });
    await shown.scrollIntoViewIfNeeded();
    await expect(shown.locator('pre')).toContainText('createGantt');
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.filter((url) => !url.startsWith(`${OLD}_astro/code/`))).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe('the version switcher', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('is drawn on the current site from the list it was built with', async ({ page }) => {
    const errors = watchErrors(page);
    const asked: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('versions.json')) asked.push(request.url());
    });
    await page.goto('guides/options/');
    await expect(switcher(page)).toHaveValue(ROOT);
    await expect(options(page)).toHaveText([`${major + 1}.x`, `${major}.x`]);
    await expect(
      page.getByRole('combobox', { name: 'Version of the documentation' }),
    ).toBeVisible();
    expect(asked).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('goes to the same page in the other version, both ways', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('guides/options/#right-to-left');
    await switcher(page).selectOption(OLD);
    await arrivesAt(page, `${OLD}guides/options/`);
    expect(new URL(page.url()).hash).toBe('#right-to-left');
    await expect(banner(page)).toBeVisible();
    await expect(switcher(page)).toHaveValue(OLD);
    await expect(options(page)).toHaveText([`${major + 1}.x`, `${major}.x`]);

    await switcher(page).selectOption(ROOT);
    await arrivesAt(page, `${ROOT}guides/options/`);
    await expect(banner(page)).toHaveCount(0);
    await expect(switcher(page)).toHaveValue(ROOT);

    // Back: the page as it was left shows its own version, not the one chosen on it.
    await page.goBack();
    await arrivesAt(page, `${OLD}guides/options/`);
    await expect(switcher(page)).toHaveValue(OLD);
    expect(errors).toEqual([]);
  });

  test('goes to the start page of a version that does not have the page', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('guides/toolbar/');
    await switcher(page).selectOption(OLD);
    await arrivesAt(page, OLD);
    await expect(banner(page)).toBeVisible();

    await page.goto(old('guides/faq/'));
    await expect(options(page)).toHaveCount(2);
    await switcher(page).selectOption(ROOT);
    await arrivesAt(page, ROOT);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Gantt chart/);

    // The browser reports the two pages asked for and not found, and nothing else is wrong.
    expect(errors.filter((error) => !/status of 404.*(toolbar|faq)\//.test(error))).toEqual([]);
  });

  test('of an archive learns of the versions released after it', async ({ page }) => {
    const errors = watchErrors(page);
    await page.route('**/ganttlane/versions.json', (route) =>
      route.fulfill({
        json: [
          { major: major + 2, version: `${major + 2}.0.0`, path: ROOT, added: 'later' },
          { major: major + 1, version: `${major + 1}.3.0`, path: `${ROOT}v${major + 1}/` },
          { major, version, path: OLD },
        ],
      }),
    );
    await page.goto(old('guides/options/'));
    await expect(options(page)).toHaveText([`${major + 2}.x`, `${major + 1}.x`, `${major}.x`]);
    await expect(switcher(page)).toHaveValue(OLD);
    expect(errors).toEqual([]);
  });

  test('of an archive still offers the current documentation without the list', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.route('**/ganttlane/versions.json', (route) => route.abort());
    await page.goto(old('guides/options/'));
    await expect(options(page)).toHaveText(['Latest', `${major}.x`]);
    await expect(switcher(page)).toHaveValue(OLD);
    await switcher(page).selectOption(ROOT);
    await arrivesAt(page, `${ROOT}guides/options/`);
    // The browser reports the request that failed, and nothing else is wrong.
    expect(errors.filter((error) => !error.includes('versions.json'))).toEqual([]);
  });

  test('is used with the keyboard', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('guides/options/');
    await page.locator('a[data-site-version]:visible').focus();
    await page.keyboard.press('Tab');
    await expect(switcher(page)).toBeFocused();
    // The type-ahead of a native select: the first letter of an option chooses it.
    await page.keyboard.press(String(major).charAt(0));
    await arrivesAt(page, `${OLD}guides/options/`);
    expect(errors).toEqual([]);
  });

  test('and the banner have no accessibility violation, in either theme', async ({ page }) => {
    const errors = watchErrors(page);
    for (const at of ['guides/options/', old('guides/options/')]) {
      await page.goto(at);
      await expect(options(page)).toHaveCount(2);
      for (const theme of ['light', 'dark']) {
        await page.locator('starlight-theme-select select').first().selectOption(theme);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const builder = new AxeBuilder({ page }).include('header.header ganttlane-version-select');
        if (at.startsWith('v')) builder.include('.archive-banner');
        const results = await builder.analyze();
        expect(
          results.violations.map(({ id, nodes }) => `${id}: ${nodes.length}`),
          `${at}, ${theme}`,
        ).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
  });

  test('is in the menu of a narrow screen', async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 390, height: 800 });
    for (const at of ['guides/options/', old('guides/options/')]) {
      await page.goto(at);
      // Closed, the menu is not on the screen, and neither is the switcher.
      await expect(switcher(page)).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        at,
      ).toBe(true);
    }
    // One line of text, on a screen as narrow as this.
    expect((await banner(page).boundingBox())?.height).toBeLessThan(48);
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(switcher(page)).toHaveValue(OLD);
    // In line with the theme select, as the rest of the row is.
    const middle = async (selector: string): Promise<number> => {
      const box = await page.locator(selector).filter({ visible: true }).boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0) / 2;
    };
    expect(await middle('starlight-theme-select select')).toBeCloseTo(
      await middle('ganttlane-version-select select'),
      0,
    );
    await switcher(page).selectOption(ROOT);
    await arrivesAt(page, `${ROOT}guides/options/`);
    expect(errors).toEqual([]);
  });
});
