import { readFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { examples, exampleSection, exampleUrl, groups, openExample } from './example';

/**
 * The documentation site (`apps/site`), built and previewed under `/ganttlane/` (`pnpm
 * test:e2e:site`, see `playwright.config.ts`): the pages are there, every example folder is on the
 * page of its group with a chart drawn in each mode it has, and the charts follow the theme of the
 * site.
 */

/** The pages of the guides (`apps/site/src/content/docs/guides/`), in the order of the sidebar. */
const GUIDE_PAGES = [
  'guides/concepts/',
  'guides/concepts/tasks-and-records/',
  'guides/concepts/links-and-types/',
  'guides/concepts/dates-and-time/',
  'guides/concepts/granularity-and-alignment/',
  'guides/concepts/work-calendar/',
  'guides/concepts/hierarchy/',
  'guides/concepts/propagation-and-conflicts/',
  'guides/concepts/data-ownership/',
  'guides/concepts/change-sets-and-hooks/',
  'guides/concepts/edit-sessions-and-history/',
  'guides/concepts/issues/',
  'guides/options/',
  'guides/events/',
  'guides/methods/',
  'guides/theming/',
  'guides/task-list/',
  'guides/toolbar/',
  'guides/react/',
  'guides/react-compound/',
  'guides/custom-renderers/',
  'guides/performance/',
  'guides/accessibility/',
  'guides/migration/',
  'guides/faq/',
];

/** What the TSDoc of the sources cites that is not published: requirement ids, decision records, local documents. */
const PRIVATE_REFERENCE =
  /\bN?FR-[A-Z0-9]+-(?:\d+|\*)|\bADR-\d+|docs\/[a-z]+(?:\/[\w.-]+)*\.md|\bplan steps?\b/;

const vanilla = '.demo__pane[data-pane="vanilla"]';
const react = '.demo__pane[data-pane="react"]';

/** Collects what the page logs as an error, to be checked at the end of a test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

test('NFR-DX-1: the home page has the title, the call to action and the groups of the sidebar', async ({
  page,
}) => {
  const errors = watchErrors(page);

  await page.goto('');

  await expect(page).toHaveTitle(/ganttlane/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ganttlane');
  await page.getByRole('link', { name: 'Get started' }).click();
  await expect(page).toHaveURL(/\/ganttlane\/getting-started\/introduction\/$/);
  const sidebar = page.getByRole('navigation', { name: 'Main' });
  for (const group of ['Getting started', 'Guides', 'Examples', 'API reference']) {
    await expect(sidebar.getByText(group, { exact: true }).first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('NFR-DX-1: the Getting started and Guides pages exist', async ({ page }) => {
  for (const path of [
    'getting-started/introduction/',
    'getting-started/installation/',
    'getting-started/quick-start/',
    ...GUIDE_PAGES,
    'api/',
  ]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 }), path).toBeVisible();
  }
});

test('NFR-DX-1: the install and quick start pages show their code as code blocks', async ({
  page,
}) => {
  await page.goto('getting-started/installation/');
  await expect(page.locator('pre', { hasText: 'pnpm add @ganttlane/dom' }).first()).toBeAttached();
  await page.getByRole('tab', { name: 'React' }).first().click();
  await expect(
    page.locator('pre', { hasText: 'pnpm add @ganttlane/react react react-dom' }).first(),
  ).toBeVisible();

  // The tab chosen above is kept (`syncKey`), so choose each one.
  await page.goto('getting-started/quick-start/');
  await page.getByRole('tab', { name: 'Vanilla' }).first().click();
  await expect(page.locator('pre', { hasText: 'createGantt(container' }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'React' }).first().click();
  await expect(page.locator('pre', { hasText: '<Gantt' }).first()).toBeVisible();
});

test('NFR-DX-1: the install commands have a tab per package manager, and the choice is kept', async ({
  page,
}) => {
  await page.goto('getting-started/installation/');
  for (const [manager, command] of [
    ['pnpm', 'pnpm add @ganttlane/dom'],
    ['npm', 'npm install @ganttlane/dom'],
    ['Yarn', 'yarn add @ganttlane/dom'],
    ['Bun', 'bun add @ganttlane/dom'],
  ] as const) {
    await page.getByRole('tab', { name: manager, exact: true }).first().click();
    await expect(page.locator('pre', { hasText: command }).first()).toBeVisible();
  }

  // Bun, the last one chosen, on the other pages; and inside the other package's tab.
  await page.getByRole('tab', { name: 'React', exact: true }).first().click();
  await expect(
    page.locator('pre', { hasText: 'bun add @ganttlane/react react react-dom' }).first(),
  ).toBeVisible();
  await page.goto('guides/react/');
  await expect(
    page.locator('pre', { hasText: 'bun add @ganttlane/react react react-dom' }).first(),
  ).toBeVisible();
  await page.goto(exampleUrl('basic'));
  await expect(page.locator('pre', { hasText: 'bun add @ganttlane/dom' }).first()).toBeVisible();
});

test('NFR-DX-1: the gallery lists every example folder, and leads to it on the page of its group', async ({
  page,
}) => {
  await page.goto('examples/');

  for (const { slug, title } of examples) {
    await expect(
      page.locator(`.sl-link-card a[href="/ganttlane/${exampleUrl(slug)}"]`),
      slug,
    ).toContainText(title);
  }
  // A description is shown as its README writes it: a tag name is text, backticks are code.
  const cards = page.locator('.sl-link-card');
  await expect(cards.filter({ hasText: 'createToolbar' })).toContainText('<Toolbar>');
  await expect(cards.filter({ hasText: 'Right to left' }).locator('code')).toHaveText('direction');
  await page.locator(`.sl-link-card a[href="/ganttlane/${exampleUrl('highlights')}"]`).click();
  await expect(page).toHaveURL(/\/ganttlane\/examples\/time-scale\/#highlights$/);
  await expect(page.locator('h2#highlights')).toBeInViewport();
});

test('NFR-DX-1: every example is on exactly one page, that of its group, whose sidebar lists it', async ({
  page,
  request,
}) => {
  const found = new Map<string, string[]>();
  for (const { slug: group } of groups) {
    const html = await (await request.get(`examples/${group}/`)).text();
    for (const [, slug = ''] of html.matchAll(
      /<section class="example" aria-labelledby="([^"]+)"/g,
    )) {
      found.set(slug, [...(found.get(slug) ?? []), group]);
    }
  }
  expect(Object.fromEntries(found)).toEqual(
    Object.fromEntries(examples.map(({ slug }) => [slug, [exampleUrl(slug).split('/')[1]]])),
  );

  // On the page of a group the sidebar lists its examples, in the order of the page; the other
  // groups are links to their pages.
  for (const group of groups) {
    await page.goto(`examples/${group.slug}/`);
    const sidebar = page.getByRole('navigation', { name: 'Main' });
    const titles = group.examples.map(({ title }) => title);
    await expect(
      sidebar.locator(`a[href^="/ganttlane/examples/${group.slug}/#"]`),
      group.slug,
    ).toHaveText(titles);
    await expect(page.locator('section.example h2'), group.slug).toHaveText(titles);
    for (const other of groups) {
      if (other === group) continue;
      await expect(
        sidebar.locator(`a[href="/ganttlane/examples/${other.slug}/"]`),
        `${group.slug}: ${other.slug}`,
      ).toHaveAttribute('data-branch', 'true');
    }
  }
});

for (const example of examples) {
  const { slug, files, height } = example;
  const hasVanilla = files.includes('vanilla.ts');
  const hasReact = files.includes('react.tsx');

  test(`NFR-DX-1: the section of ${slug} draws its chart in each mode and lists its files`, async ({
    page,
  }) => {
    const errors = watchErrors(page);

    const section = await openExample(page, slug);

    // The stage has its height before anything is drawn, and keeps it.
    const stage = section.locator('.demo__stage');
    await expect(stage).toHaveCSS('height', `${height}px`);
    await expect(section.locator('.demo__github')).toHaveAttribute(
      'href',
      `https://github.com/ganttlane/ganttlane/tree/main/examples/${slug}`,
    );

    if (hasVanilla) {
      await expect(section.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
    }
    if (hasVanilla && hasReact) {
      await section.getByRole('button', { name: 'React', exact: true }).click();
      await expect(section.locator(`${react} .gantt__bar`).first()).toBeVisible();
      // The other mode is hidden and cleaned up, not kept in the background.
      await expect(section.locator(vanilla)).toBeHidden();
      await expect(section.locator(`${vanilla} .gantt`)).toHaveCount(0);
      await section.getByRole('button', { name: 'Vanilla', exact: true }).click();
      await expect(section.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
      await expect(section.locator(`${react} .gantt`)).toHaveCount(0);
    } else if (hasReact) {
      await expect(section.locator(`${react} .gantt__bar`).first()).toBeVisible();
    }
    await expect(stage).toHaveCSS('height', `${height}px`);

    // One tab per file of the folder, with its code.
    for (const file of files) {
      await expect(section.getByRole('tab', { name: file, exact: true })).toBeAttached();
    }
    expect(errors).toEqual([]);
  });
}

test('NFR-DX-1: the install commands of an example are shown once: above its group, or under its title', async ({
  page,
}) => {
  const words = (text: string): string => text.replaceAll(/\s+/g, ' ').trim();
  const commands = (body: string): string =>
    words(/^```sh\n(pnpm add [^`]*?)\n```$/m.exec(body)?.[1] ?? '');
  for (const group of groups) {
    await page.goto(`examples/${group.slug}/`);
    // The tabs of the group's commands come before its first example.
    const top = page.locator('.sl-markdown-content > starlight-tabs pre', {
      hasText: 'pnpm add @ganttlane/',
    });
    await expect(top, group.slug).toHaveCount(1);
    const shared = words(await top.innerText());
    for (const { slug, body } of group.examples) {
      const own = exampleSection(page, slug).locator('pre', { hasText: 'pnpm add @ganttlane/' });
      if (commands(body) === shared) {
        await expect(own, slug).toHaveCount(0);
      } else {
        await expect(own, slug).toHaveCount(1);
        expect(words(await own.innerText()), slug).toBe(commands(body));
      }
    }
  }
});

test('NFR-DX-1: the address of an example leads to it on the page of its group', async ({
  page,
  browser,
}) => {
  // A page of its group for each of the examples.
  test.setTimeout(120_000);
  for (const { slug } of examples) {
    await page.goto(`examples/${slug}/`);
    await expect(page, slug).toHaveURL(new RegExp(`/ganttlane/${exampleUrl(slug)}$`));
    await expect(page.locator(`h2#${slug}`), slug).toBeInViewport();
  }

  // A heading of the old page is the example's own on the new one, its fold opened.
  await page.goto('examples/link-gap-tooltip/#notes');
  await expect(page).toHaveURL(/\/examples\/customization\/#link-gap-tooltip-notes$/);
  await expect(page.locator('#link-gap-tooltip-notes')).toBeInViewport();

  // Without JavaScript the page refreshes to the example.
  const context = await browser.newContext({ javaScriptEnabled: false });
  const noScript = await context.newPage();
  await noScript.goto(new URL('/ganttlane/examples/theming/', page.url()).href);
  await expect(noScript).toHaveURL(/\/ganttlane\/examples\/customization\/#theming$/);
  await context.close();
});

test('NFR-DX-1: a demo is mounted once it comes near the window, and stays', async ({ page }) => {
  await page.goto('examples/time-scale/');
  const first = exampleSection(page, 'view-modes');
  const far = exampleSection(page, 'large-dataset').locator('[data-demo]');
  await expect(first.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
  await expect(far).not.toHaveAttribute('data-live');
  await expect(far.locator('.gantt')).toHaveCount(0);

  await far.scrollIntoViewIfNeeded();
  await expect(far).toHaveAttribute('data-live');
  await expect(far.locator('.gantt__bar').first()).toBeVisible();

  // Far from the window again, it is still there, with its chart.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await expect(far.locator('.gantt__bar').first()).toBeAttached();
});

test('NFR-DX-1: the mode chosen in one demo is the mode of every demo of the page', async ({
  page,
}) => {
  const theming = await openExample(page, 'theming');
  await expect(theming.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
  await theming.getByRole('button', { name: 'React', exact: true }).click();
  await expect(theming.locator(`${react} .gantt__bar`).first()).toBeVisible();

  // A demo further down, not mounted yet, shows React once it is.
  const tooltip = exampleSection(page, 'custom-tooltip');
  await expect(tooltip.locator('[data-demo]')).not.toHaveAttribute('data-live');
  await expect(tooltip.getByRole('button', { name: 'React', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await tooltip.locator('.demo__stage').scrollIntoViewIfNeeded();
  await expect(tooltip.locator(`${react} .gantt__bar`).first()).toBeVisible();
  await expect(tooltip.locator(`${vanilla} .gantt`)).toHaveCount(0);
});

test('NFR-DX-1: the code tabs show the files that run', async ({ page }) => {
  await page.goto(exampleUrl('basic'));

  await page.getByRole('tab', { name: 'react.tsx', exact: true }).click();

  const code = page.getByRole('tabpanel').filter({ hasText: '<Gantt' });
  await expect(code.first()).toBeVisible();
  await expect(code.first()).toContainText("import '@ganttlane/react/styles.css'");
});

/** How many rules of the library's `@layer gantt` the document has: its stylesheet, wherever it came from. */
const libraryRules = (page: Page): Promise<number> =>
  page.evaluate(() => {
    let count = 0;
    const visit = (rules: CSSRuleList): void => {
      for (const rule of rules) {
        if (rule instanceof CSSLayerBlockRule && rule.name === 'gantt') count++;
        else if ('cssRules' in rule) visit((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        visit(sheet.cssRules);
      } catch {
        // A sheet of another origin cannot be read; the site has none.
      }
    }
    return count;
  });

/** The value a chart's root has for a custom property: empty when no stylesheet declares it. */
const token = (page: Page, pane: string, name: string): Promise<string> =>
  page
    .locator(`${pane} .gantt`)
    .evaluate((root, property) => getComputedStyle(root).getPropertyValue(property).trim(), name);

test('NFR-DX-1: the stylesheets of an example are on its page while its demo is shown, and only then', async ({
  page,
}) => {
  const statusColour = (selector: string) =>
    page
      .locator(`${selector} .gantt__bar.is-done`)
      .first()
      .evaluate((bar) => getComputedStyle(bar).getPropertyValue('--gantt-bar-color').trim());
  await page.goto(exampleUrl('release-plan'));

  // The library's stylesheet and the example's own: one `<style>` each, in each mode.
  await expect(page.locator(`${vanilla} .gantt__bar.is-done`).first()).toBeVisible();
  expect(await statusColour(vanilla)).toBe('#2f9e44');
  await expect(page.locator('style[data-example-css="release-plan"]')).toHaveCount(2);
  await page.getByRole('button', { name: 'React', exact: true }).click();
  await expect(page.locator(`${react} .gantt__bar.is-done`).first()).toBeVisible();
  expect(await statusColour(react)).toBe('#2f9e44');
  await expect(page.locator('style[data-example-css="release-plan"]')).toHaveCount(2);

  // Another example's page does not have the release plan's sheet, but has the library's. (It opens
  // in React: the mode the visitor chose last is kept.)
  await page.goto(exampleUrl('basic'));
  await expect(page.locator(`${react} .gantt__bar`).first()).toBeVisible();
  await expect(page.locator('style[data-example-css="release-plan"]')).toHaveCount(0);
  await expect(page.locator('style[data-example-css="basic"]')).toHaveCount(1);
  expect(await libraryRules(page)).toBeGreaterThan(0);
  expect(await token(page, react, '--gantt-bar-color')).not.toBe('');
  await page.getByRole('button', { name: 'Vanilla', exact: true }).click();
  await expect(page.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
  await expect(page.locator('style[data-example-css="basic"]')).toHaveCount(1);
  expect(await token(page, vanilla, '--gantt-bar-color')).not.toBe('');
});

for (const mode of ['vanilla', 'react'] as const) {
  test(`FR-SEL-2: in the unstyled example a click beside the bars clears the selected one (${mode})`, async ({
    page,
  }) => {
    const section = await openExample(page, 'unstyled');
    if (mode === 'react') {
      await section.getByRole('button', { name: 'React', exact: true }).click();
    }
    const pane = section.locator(`.demo__pane[data-pane="${mode}"]`);
    const selected = pane.locator('.gantt__bar[data-selected]');
    // By its place: the done part may lie over the track, and is the bar too.
    await pane
      .locator('.gantt__bar:not([data-group]) .gantt__bar-track')
      .first()
      .click({ force: true });
    await expect(selected).toHaveCount(1);
    await expect(pane.getByText('is selected: its bar has data-selected.')).toBeVisible();

    // The foot of the rows, at the start of the view: no bar is there.
    const view = (await pane.locator('.gantt__scroller').boundingBox())!;
    await page.mouse.click(view.x + 12, view.y + view.height - 40);
    await expect(selected).toHaveCount(0);
    await expect(pane.getByText('Click a bar (data-selected)')).toBeVisible();
  });
}

for (const example of ['selection', 'keyboard-editing']) {
  test(`FR-SEL-2: in the ${example} example a click beside the bars clears the selection`, async ({
    page,
  }) => {
    const section = await openExample(page, example);
    const pane = section.locator('.demo__pane[data-pane="vanilla"]');
    const selected = pane.locator('.gantt__bar[data-selected]');
    await pane
      .locator('.gantt__bar:not([data-group]) .gantt__bar-track')
      .first()
      .click({ force: true });
    await expect(selected).toHaveCount(1);

    // A pixel inside the row of the bar, above the bar itself.
    const track = (await selected.locator('.gantt__bar-track').boundingBox())!;
    await page.mouse.click(track.x + track.width / 2, track.y - 4);
    await expect(selected).toHaveCount(0);
  });
}

test('NFR-DX-1: the unstyled example has no default stylesheet, in either mode, beside one that has', async ({
  page,
}) => {
  const errors = watchErrors(page);
  // Theming, above it on the page, puts the library's stylesheet on the page while it is shown.
  const theming = await openExample(page, 'theming');
  await expect(theming.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
  const unstyled = await openExample(page, 'unstyled');
  await expect(unstyled.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
  await expect(theming.locator(`${vanilla} .gantt__bar`).first()).toBeAttached();

  const value = (section: Locator, pane: string, name: string): Promise<string> =>
    section
      .locator(`${pane} .gantt`)
      .evaluate((root, property) => getComputedStyle(root).getPropertyValue(property).trim(), name);
  // The library's rules are on the page, for theming only: no token they declare reaches the chart
  // of unstyled, which has the example's own sheet.
  expect(await libraryRules(page)).toBeGreaterThan(0);
  expect(await value(theming, vanilla, '--gantt-bar-color')).not.toBe('');
  expect(await value(unstyled, vanilla, '--gantt-bar-color')).toBe('');
  expect(await value(unstyled, vanilla, '--gantt-font-family')).toBe('');
  expect(await value(unstyled, vanilla, '--page')).not.toBe('');
  await expect(page.locator('style[data-example-css="unstyled"]')).toHaveCount(1);

  // The mode applies to both demos.
  await unstyled.getByRole('button', { name: 'React', exact: true }).click();
  await expect(unstyled.locator(`${react} .gantt__bar`).first()).toBeVisible();
  await expect(theming.locator(`${react} .gantt__bar`).first()).toBeAttached();
  expect(await value(theming, react, '--gantt-bar-color')).not.toBe('');
  expect(await value(unstyled, react, '--gantt-bar-color')).toBe('');
  expect(await value(unstyled, react, '--page')).not.toBe('');
  await expect(page.locator('style[data-example-css="unstyled"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('NFR-DX-1: no page of the examples links a chart stylesheet in its head', async ({
  request,
}) => {
  test.setTimeout(120_000);
  // The build links into the head of a page every stylesheet its scripts can reach, dynamic imports
  // included, so a stylesheet imported by an example used to be on the page of every example.
  const text = new Map<string, Promise<string>>();
  const sheet = (href: string): Promise<string> => {
    let found = text.get(href);
    if (found === undefined) {
      found = request.get(href).then((response) => response.text());
      text.set(href, found);
    }
    return found;
  };

  const problems: string[] = [];
  for (const path of [
    'examples/',
    ...groups.map(({ slug }) => `examples/${slug}/`),
    ...examples.map(({ slug }) => `examples/${slug}/`),
  ]) {
    const html = await (await request.get(path)).text();
    for (const [tag] of html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)) {
      const href = /\bhref="([^"]+)"/.exec(tag)?.[1];
      if (href === undefined) continue;
      const css = await sheet(href);
      if (/@layer gantt\b|\.gantt__|\.plain\b/.test(css)) problems.push(`${path} links ${href}`);
    }
  }

  expect(problems).toEqual([]);
});

test('NFR-DX-1: an address that is nothing gets the 404 page, whose links work from anywhere', async ({
  page,
  request,
}) => {
  const response = await page.goto('no/such/page/');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  const hrefs = await page
    .locator('main a[href]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  expect(hrefs.length).toBeGreaterThan(3);
  for (const href of hrefs) {
    // Absolute: the same HTML is served at every address.
    expect(href, href).toMatch(/^\/ganttlane\//);
    expect((await request.get(href)).status(), href).toBe(200);
  }
});

test('NFR-DX-1: the charts follow the theme of the site, in both modes', async ({ page }) => {
  await page.goto(exampleUrl('basic'));
  await expect(page.locator(`${vanilla} .gantt__bar`).first()).toBeVisible();
  // Two of them (the header's and the mobile menu's): the visible one.
  const theme = page.locator('starlight-theme-select select').filter({ visible: true });

  await theme.selectOption('dark');
  await expect(page.locator(`${vanilla} .gantt`)).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'React', exact: true }).click();
  await expect(page.locator(`${react} .gantt`)).toHaveAttribute('data-theme', 'dark');

  await theme.selectOption('light');
  await expect(page.locator(`${react} .gantt`)).toHaveAttribute('data-theme', 'light');
});

test('NFR-DX-1: the mode a visitor chooses is kept on the next page', async ({ page }) => {
  await page.goto(exampleUrl('basic'));
  await page.getByRole('button', { name: 'React', exact: true }).click();
  await expect(page.locator(`${react} .gantt__bar`).first()).toBeVisible();

  const tooltip = await openExample(page, 'custom-tooltip');

  await expect(tooltip.locator(`${react} .gantt__bar`).first()).toBeVisible();
  await expect(tooltip.getByRole('button', { name: 'React', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('NFR-DX-1: the search finds an example', async ({ page }) => {
  await page.goto('');

  await page
    .getByRole('button', { name: /search/i })
    .first()
    .click();
  // The whole phrase of the title: "tooltip" alone also matches the guides and the API reference,
  // which fill the first results.
  await page.locator('.pagefind-ui__search-input').fill('custom tooltip');

  await expect(page.getByRole('link', { name: /Custom tooltip/ }).first()).toBeVisible();
});

test('NFR-DX-1: every guide has a title, a sidebar entry and no placeholder text', async ({
  page,
}) => {
  for (const path of GUIDE_PAGES) {
    await page.goto(path);
    // One title (the page's own), and the sidebar of the guides leads here.
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveCount(1);
    await expect(
      page.getByRole('navigation', { name: 'Main' }).locator(`a[href="/ganttlane/${path}"]`),
      path,
    ).toHaveCount(1);
    await expect(page.locator('main'), path).not.toContainText(/coming soon|not written yet/i);
    // The pages are long and have sections: the table of contents beside them lists some.
    await expect(page.locator('starlight-toc a').first(), path).toBeAttached();
  }
});

test('NFR-DX-1: the pages link only to pages and headings that exist, and the guides link every example', async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  /** The ids of each page fetched, by URL path: a link to `#heading` is checked against them. */
  const ids = new Map<string, Set<string> | null>();
  const idsOf = async (path: string): Promise<Set<string> | null> => {
    if (!ids.has(path)) {
      const response = await request.get(path);
      const html = response.ok() ? await response.text() : null;
      ids.set(
        path,
        html === null
          ? null
          : new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1] ?? '')),
      );
    }
    return ids.get(path) ?? null;
  };

  const problems: string[] = [];
  /** The examples a page of the guides links to. */
  const linkedFromGuides = new Set<string>();
  const guides = new Set(GUIDE_PAGES);
  const pages = [
    '',
    'getting-started/introduction/',
    'getting-started/installation/',
    'getting-started/quick-start/',
    'examples/',
    ...groups.map(({ slug }) => `examples/${slug}/`),
    ...GUIDE_PAGES,
    'api/',
  ];
  /** The pages that only lead to an example, at the address it had a page at. */
  const moved = new Set(examples.map(({ slug }) => `/ganttlane/examples/${slug}/`));
  for (const path of pages) {
    await page.goto(path);
    const here = new URL(page.url());
    const hrefs = await page
      .locator('main a[href]')
      .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute('href') ?? ''))]);
    for (const href of hrefs) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue; // Another site, `mailto:`.
      const target = new URL(href, here);
      const isGroup = /^\/ganttlane\/examples\/[^/]+\/$/.test(target.pathname);
      if (isGroup && target.hash.length > 1 && guides.has(path)) {
        linkedFromGuides.add(decodeURIComponent(target.hash.slice(1)));
      }
      const found = await idsOf(target.pathname);
      if (moved.has(target.pathname)) {
        problems.push(`${path}: ${href} is the old address of an example`);
      } else if (found === null) {
        problems.push(`${path}: ${href} does not exist`);
      } else if (target.hash.length > 1 && !found.has(decodeURIComponent(target.hash.slice(1)))) {
        problems.push(`${path}: ${href} has no such heading`);
      }
    }
  }
  for (const { slug } of examples) {
    if (!linkedFromGuides.has(slug))
      problems.push(`no page of the guides links to ${exampleUrl(slug)}`);
  }

  expect(problems).toEqual([]);
});

test('NFR-DX-1: the migration guide is generated from MIGRATION.md', async ({ page }) => {
  const source = readFileSync(`${import.meta.dirname}/../../MIGRATION.md`, 'utf8');
  // The headings of the file, without the Markdown of their text (`code`, links).
  const headings = [...source.matchAll(/^(#{1,2}) (.+)$/gm)]
    .map(([, marks, text]) => ({
      level: (marks ?? '').length,
      text: (text ?? '').replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'),
    }))
    // The list of contents is not carried over: the page has a table of contents of its own.
    .filter(({ text }) => text !== 'Contents');
  expect(headings.length).toBeGreaterThan(20);

  await page.goto('guides/migration/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Migration');
  // The title of the file is the page's own; the two parts are its sections (`h2`), and the
  // sections of the file are theirs (`h3`): one level down, so that the outline is well formed.
  for (const { level, text } of headings.slice(1)) {
    await expect(
      page.getByRole('heading', { level: level + 1, name: text, exact: true }),
      text,
    ).toHaveCount(1);
  }
  // Links to a file of the repository lead to it on GitHub.
  await expect(
    page
      .locator(
        'a[href="https://github.com/ganttlane/ganttlane/blob/main/packages/dom/README.md#height"]',
      )
      .first(),
  ).toBeAttached();
});

test('NFR-DX-1: the API reference has a page per package, listed in the sidebar', async ({
  page,
}) => {
  await page.goto('api/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('API reference');
  for (const name of ['@ganttlane/core', '@ganttlane/dom', '@ganttlane/react']) {
    await expect(page.locator('main a').filter({ hasText: name }).first()).toBeVisible();
  }

  await page.goto('api/ganttlane/dom/functions/creategantt/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('createGantt');
  await expect(page.locator('main pre', { hasText: "from '@ganttlane/dom'" })).toBeVisible();
  // The modules, the overview first, and the page being read is the current one.
  const sidebar = page.getByRole('navigation', { name: 'Main' });
  for (const group of [
    '@ganttlane/core',
    '@ganttlane/dom',
    '@ganttlane/dom/facade',
    '@ganttlane/dom/dom-utils',
    '@ganttlane/react',
    '@ganttlane/react/core',
  ]) {
    await expect(sidebar.getByText(group, { exact: true }), group).toBeVisible();
  }
  await expect(sidebar.locator('a[href="/ganttlane/api/"]')).toHaveCount(1);
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveText('createGantt');
  // The source link points at GitHub, not at a local path.
  await expect(
    page.locator(
      'main a[href^="https://github.com/ganttlane/ganttlane/blob/main/packages/dom/src/create-gantt.ts"]',
    ),
  ).toBeVisible();
});

test('NFR-DX-1: the API pages cite no private reference', async ({ request }) => {
  test.setTimeout(120_000);
  const sitemap = await (await request.get('sitemap-0.xml')).text();
  const pages = [...sitemap.matchAll(/<loc>([^<]*\/ganttlane\/api\/[^<]*)<\/loc>/g)].map(
    (match) => match[1] ?? '',
  );
  // One page per export of the three packages, and the modules, and the overview.
  expect(pages.length).toBeGreaterThan(300);

  const dirty: string[] = [];
  for (const url of pages) {
    // The sitemap has the addresses of the published site: the path is the page of this build.
    const html = await (await request.get(new URL(url).pathname)).text();
    const found = PRIVATE_REFERENCE.exec(html.replace(/<[^>]*>/g, ' '));
    if (found) dirty.push(`${url}: ${found[0]}`);
  }

  expect(dirty).toEqual([]);
});

test('FR-THEME-8, FR-EDIT-1: the square example themes have square handles, Native and the default round ones', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const theming = await openExample(page, 'theming');
  const chart = theming.locator(vanilla);
  await expect(chart.locator('.gantt__bar').first()).toBeVisible();

  /** The corners the browser draws on the first handle mark and the first link handle. */
  const corners = async (): Promise<{ grip: number; link: number; gripWidth: number }> =>
    chart
      .locator('.gantt__bar')
      .first()
      .evaluate((bar) => {
        const radius = (selector: string): number =>
          Number.parseFloat(getComputedStyle(bar.querySelector(selector)!).getPropertyValue('rx'));
        return {
          grip: radius('.gantt__grip'),
          link: radius('.gantt__link-handle'),
          gripWidth: Number(bar.querySelector('.gantt__grip')!.getAttribute('width')),
        };
      });

  for (const [theme, square] of [
    ['default', false],
    ['planner', true],
    ['native', false],
    ['signal', true],
  ] as const) {
    await chart.getByRole('combobox', { name: 'Style' }).selectOption(theme);
    await expect(chart.locator('.plan')).toHaveClass(new RegExp(`theme-${theme}`));
    // The chart reads the tokens again when its layout changes, which the select does.
    await expect.poll(async () => (await corners()).grip === 0, { message: theme }).toBe(square);
    expect((await corners()).link === 0, `${theme}: link handles`).toBe(square);
  }
  // The widths are the tokens' too: Signal's marks are wider than the default 3 px.
  expect((await corners()).gripWidth).toBe(5);
  expect(errors).toEqual([]);
});
