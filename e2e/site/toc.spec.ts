import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * "On this page" of the built site (`pnpm test:e2e:site`): a click on one of its links moves to the
 * heading without adding an entry to the history, so that Back leaves the page however many
 * sections the reader has gone through (`apps/site/src/lib/toc-history.ts`). The hash, the place
 * of the heading under the sticky bars and the focus are what a link to an anchor leaves, and the
 * other anchor links of the page are not touched.
 */
const FROM = 'getting-started/introduction/';
/** A guide with a dozen headings. */
const GUIDE = 'guides/options/';

const historyLength = (page: Page): Promise<number> => page.evaluate(() => history.length);

/** The id of the heading a link of the contents points at. */
const headingId = async (link: Locator): Promise<string> =>
  decodeURIComponent(new URL((await link.getAttribute('href')) ?? '', 'http://x/').hash.slice(1));

/** Where the first line of the page that is not under a bar starts: the foot of the last bar. */
async function clearOfBars(page: Page, mobile: boolean): Promise<number> {
  const bars = [page.locator('header.header')];
  if (mobile) bars.push(page.locator('mobile-starlight-toc nav'));
  let bottom = 0;
  for (const bar of bars) {
    const box = await bar.boundingBox();
    bottom = Math.max(bottom, (box?.y ?? 0) + (box?.height ?? 0));
  }
  return bottom;
}

/** Visits the page the reader came from, then the guide, and returns the length of the history. */
async function openGuide(page: Page): Promise<number> {
  await page.goto(FROM);
  await page.goto(GUIDE);
  return historyLength(page);
}

for (const [name, size] of [
  ['column', { width: 1440, height: 900 }],
  ['dropdown', { width: 390, height: 800 }],
] as const) {
  test(`NFR-DX-1: a link of "On this page" (${name}) replaces the history entry`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const mobile = name === 'dropdown';
    const before = await openGuide(page);
    const toc = page.locator(mobile ? 'mobile-starlight-toc' : 'starlight-toc');
    const links = toc.locator('a');
    // Two headings from the middle of the page: the last ones cannot reach the top of a page.
    const picks = [links.nth(3), links.nth(6)];
    const open = async () => {
      if (mobile) await toc.locator('summary').click();
    };

    for (const link of picks) {
      await open();
      const id = await headingId(link);
      await link.click();
      await expect.poll(() => new URL(page.url()).hash).toBe(`#${id}`);
      expect(await historyLength(page)).toBe(before);

      // Under the bars, not behind them; and the contents follow the page.
      const heading = page.locator(`[id="${id}"]`);
      await expect
        .poll(
          async () =>
            ((await heading.boundingBox())?.y ?? -1) >= (await clearOfBars(page, mobile)) - 1,
        )
        .toBe(true);
      await expect(link).toHaveAttribute('aria-current', 'true');
      if (mobile) await expect(toc.locator('details')).not.toHaveAttribute('open');
    }

    // Back is the page the reader came from, not the previous section.
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/${FROM}$`));
  });
}

test('NFR-DX-1: a link of "On this page" leaves the focus at the heading, as an anchor does', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openGuide(page);
  const link = page.locator('starlight-toc a').nth(3);
  const heading = page.locator(`[id="${await headingId(link)}"]`);
  await link.click();
  await expect(heading).toBeFocused();
  // No ring: the heading is not a control.
  expect(await heading.evaluate((h) => getComputedStyle(h).outlineStyle)).toBe('none');

  // The next Tab is the first control after the heading, not the next link of the contents.
  await page.keyboard.press('Tab');
  const next = await page.evaluate(
    (id) => {
      const target = document.getElementById(id);
      const active = document.activeElement;
      return {
        inContents: Boolean(active?.closest('starlight-toc')),
        follows: Boolean(
          target &&
          active &&
          target.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING,
        ),
        left: target?.hasAttribute('tabindex') ?? true,
      };
    },
    await headingId(link),
  );
  expect(next.inContents).toBe(false);
  expect(next.follows).toBe(true);
  // The heading is no longer a stop of its own: nothing it was given stays on it.
  expect(next.left).toBe(false);
});

test('NFR-DX-1: a link of "On this page" with the keyboard moves to the heading as well', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const before = await openGuide(page);
  const link = page.locator('starlight-toc a').nth(4);
  const id = await headingId(link);
  await link.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => new URL(page.url()).hash).toBe(`#${id}`);
  expect(await historyLength(page)).toBe(before);
  await expect(page.locator(`[id="${id}"]`)).toBeFocused();
});

test('NFR-DX-1: the other anchor links of a page keep adding to the history', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const before = await openGuide(page);
  // The `#` beside a heading, in the content.
  const heading = page.locator('.sl-markdown-content .sl-heading-wrapper').nth(3);
  await heading.hover();
  await heading.locator('a.sl-anchor-link').click();
  await expect.poll(() => new URL(page.url()).hash).not.toBe('');
  expect(await historyLength(page)).toBe(before + 1);
});

test('NFR-DX-1: a modified click on a link of "On this page" is left to the browser', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openGuide(page);
  // Opened in a new tab, the page here stays where it is and its history unchanged.
  const link = page.locator('starlight-toc a').nth(3);
  const url = page.url();
  await link.click({ modifiers: ['ControlOrMeta'] });
  expect(page.url()).toBe(url);
});
