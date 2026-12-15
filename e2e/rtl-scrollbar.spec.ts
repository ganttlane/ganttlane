import { expect, test } from '@playwright/test';

/**
 * The vertical scrollbar of a chart that runs right to left is at its left side (FR-I18N-3), where
 * it takes room: Windows, Linux, and macOS with "always show". Headless browsers hide scrollbars;
 * Chromium can be told not to, and the styles below give it one that takes room on every system.
 */
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });
test.skip(({ browserName }) => browserName !== 'chromium', 'only Chromium can show a scrollbar');

const SCROLLBAR = `
  .gantt__scroller { scrollbar-color: auto !important; scrollbar-width: auto !important; }
  .gantt__scroller::-webkit-scrollbar { width: 16px; height: 16px; background: #eee; }
  .gantt__scroller::-webkit-scrollbar-thumb { background: #888; }
`;

for (const direction of ['ltr', 'rtl'] as const) {
  test(`FR-I18N-3, FR-EDIT-1: a press on the scrollbar scrolls and is no gesture of the chart (${direction})`, async ({
    page,
  }) => {
    await page.goto(`/scroll/?direction=${direction}`);
    await expect(page.locator('.gantt__bar').first()).toBeVisible();
    await page.addStyleTag({ content: SCROLLBAR });
    const scroller = page.locator('.gantt__scroller');
    await expect
      .poll(() =>
        scroller.evaluate((element: HTMLElement) => element.offsetWidth - element.clientWidth),
      )
      .toBe(16);
    expect(await scroller.evaluate((element) => element.clientLeft)).toBe(
      direction === 'rtl' ? 16 : 0,
    );
    await scroller.evaluate((element) => {
      element.addEventListener('gotpointercapture', () => {
        element.setAttribute('data-test-captured', '');
      });
    });

    const box = (await scroller.boundingBox())!;
    const x = direction === 'rtl' ? box.x + 8 : box.x + box.width - 8;
    await page.mouse.move(x, box.y + 12);
    await page.mouse.down();
    await page.mouse.move(x, box.y + 90, { steps: 8 });
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
    await page.mouse.up();
    await expect(scroller).not.toHaveAttribute('data-test-captured');
  });
}
