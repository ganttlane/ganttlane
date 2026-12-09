import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

import { exampleSection, openExample } from './example';

/**
 * The page of a group of examples on the built site (`apps/site/src/components/ExampleGroup.astro`):
 * the long files folded to their first lines (`Demo.astro`, `src/lib/fold-client.ts`), what axe finds
 * on it, the menu of a narrow screen, which closes when it leads to an example on the page, and
 * the link of the sidebar that marks the example in view (`src/lib/sidebar-place.ts`).
 */

/** The file of an example that is longest: `vanilla.ts` of the task list beside the chart. */
async function longFile(page: Page): Promise<{ fold: Locator; button: Locator; lines: number }> {
  const section = await openExample(page, 'task-list-sidebar');
  await section.getByRole('tab', { name: 'vanilla.ts', exact: true }).click();
  const fold = section.locator('[data-fold]').filter({ visible: true });
  await expect(fold).toHaveCount(1);
  await fold.scrollIntoViewIfNeeded();
  const button = fold.locator('.fold__toggle');
  const lines = Number(/\d+/.exec(await button.innerText())?.[0]);
  expect(lines).toBeGreaterThan(300);
  return { fold, button, lines };
}

const heightOf = async (element: Locator): Promise<number> =>
  (await element.boundingBox())?.height ?? 0;

test('NFR-DX-1: a long file shows its first lines, and its button opens and closes the rest', async ({
  page,
}) => {
  const { fold, button, lines } = await longFile(page);
  const pre = fold.locator('pre');

  await expect(button).toHaveRole('button');
  await expect(button).toHaveAccessibleName(`Show all ${lines} lines`);
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  // It controls the block of code, and the block holds nothing the keyboard reaches.
  const controls = (await button.getAttribute('aria-controls')) ?? '';
  expect(controls).not.toBe('');
  await expect(fold.locator(`[id="${controls}"] pre`)).toHaveCount(1);
  await expect(pre.locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(0);
  const folded = await heightOf(pre);
  expect(folded).toBeLessThan(400);
  // Copy copies the whole file, not the lines in sight (Expressive Code keeps it in `data-code`,
  // a line break written as U+007F).
  const code = await fold.locator('button[data-code]').getAttribute('data-code');
  expect(code?.split('\u007f')).toHaveLength(lines);

  // The pointer.
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(button).toHaveAccessibleName('Show less');
  expect(await heightOf(pre)).toBeGreaterThan(folded * 10);
  // Open, the button stays in sight at the bottom of the window; closing it leaves it there.
  await expect(button).toBeInViewport();
  const open = (await button.boundingBox())?.y ?? 0;
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(Math.abs(((await button.boundingBox())?.y ?? 0) - open)).toBeLessThan(2);
  expect(await heightOf(pre)).toBe(folded);

  // The keyboard.
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Space');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button).toBeFocused();
});

test('NFR-DX-1: a folded file opens when it scrolls from inside, as find in page does', async ({
  page,
}) => {
  const { fold, button } = await longFile(page);

  await fold.locator('pre').evaluate((pre) => {
    pre.scrollTop = 200;
  });

  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(fold).toHaveAttribute('data-open');
});

test('NFR-DX-1: a printed page has every file whole, and no button', async ({ page }) => {
  const { fold, button } = await longFile(page);
  const folded = await heightOf(fold.locator('pre'));

  await page.emulateMedia({ media: 'print' });

  expect(await heightOf(fold.locator('pre'))).toBeGreaterThan(folded * 10);
  await expect(button).toBeHidden();
});

test('NFR-DX-1: axe finds nothing on the page of a group, its files folded and open', async ({
  page,
}) => {
  // The page holds the highlighted files of eleven examples: a scan of it takes seconds.
  test.setTimeout(120_000);
  const { button } = await longFile(page);
  const section = exampleSection(page, 'task-list-sidebar');
  await expect(section.locator('.gantt__bar').first()).toBeVisible();
  // Each chart's region is named after its example: the page has several.
  await expect(section.locator('.gantt__scroller')).toHaveAccessibleName(
    'Task list beside the chart: Gantt chart',
  );

  const scan = async (): Promise<unknown[]> => {
    // Expressive Code makes a block of code that scrolls sideways a focusable region, a moment
    // after the block is laid out (a tab shown, a file opened); the site names it after its example.
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.expressive-code pre')].every(
        (pre) =>
          pre.scrollWidth <= pre.clientWidth ||
          (pre.hasAttribute('tabindex') && pre.hasAttribute('aria-label')),
      ),
    );
    return (await new AxeBuilder({ page }).include('main').analyze()).violations.map(
      ({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target.join(' ')) }),
    );
  };
  expect(await scan()).toEqual([]);

  await button.click();
  await section.locator('.example__more > summary').click();
  expect(await scan()).toEqual([]);
});

test('NFR-DX-1: the menu of a narrow screen closes when it leads to an example on the same page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('examples/customization/');

  await page.getByRole('button', { name: 'Menu' }).click();
  const sidebar = page.locator('#starlight__sidebar');
  await expect(sidebar).toBeVisible();
  await sidebar.getByRole('link', { name: 'Unstyled', exact: true }).click();

  await expect(page).toHaveURL(/#unstyled$/);
  await expect(sidebar).toBeHidden();
  await expect(page.locator('h2#unstyled')).toBeInViewport();

  // Open again, the menu marks where the reader is.
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(sidebar.locator('a[aria-current="location"]')).toHaveText('Unstyled');
});

test('NFR-DX-1: the sidebar marks the example in view, as "On this page" does, as the page scrolls', async ({
  page,
}) => {
  await page.goto('examples/customization/#theming');
  const sidebar = page.locator('#starlight__sidebar');
  const marked = sidebar.locator('a[aria-current="location"]');
  const toc = page.locator('starlight-toc a[aria-current="true"]');
  await expect(marked).toHaveText('Theming');
  await expect(marked).toHaveCount(1);
  // Drawn as the link of the page itself is elsewhere: filled.
  expect(await marked.evaluate((link) => getComputedStyle(link).backgroundColor)).not.toBe(
    'rgba(0, 0, 0, 0)',
  );

  // Scrolled into another example, the mark follows, with "On this page".
  await page.evaluate(() => {
    document.getElementById('custom-tooltip')?.scrollIntoView({ block: 'start' });
    window.scrollBy(0, 200);
  });
  await expect(marked).toHaveText('Custom tooltip');
  await expect(toc).toHaveText('Custom tooltip');
  await expect(marked).toHaveCount(1);

  // A link of the sidebar leads there, and the mark with it.
  await sidebar.getByRole('link', { name: 'Unstyled', exact: true }).click();
  await expect(marked).toHaveText('Unstyled');

  // Above the first example no link is marked.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(marked).toHaveCount(0);
});
