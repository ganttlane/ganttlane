import { expect, type Page, test } from '@playwright/test';

/**
 * The caller's classes against the library's stylesheet (FR-THEME-5), in a real cascade. The
 * stylesheet is in `@layer gantt`, so what wins depends on the order of the layers, which happy-dom
 * does not compute. The sheet below is put at the top of the page, where an application imports
 * Tailwind: a reset in `base`, as Preflight has it, and a few of its utilities, as it writes them.
 */
const SHEET = `
  @layer base {
    *, ::before, ::after { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }
    button, select { font: inherit; color: inherit; border-radius: 0; background-color: transparent; }
  }
  @layer utilities {
    .bg-paper { background-color: rgb(255, 250, 240); }
    .fill-teal { fill: rgb(0, 120, 111); }
    .fill-pink { fill: rgb(230, 0, 118); }
    .stroke-teal { stroke: rgb(0, 120, 111); }
    .border-ink { border-color: rgb(20, 20, 20); }
    .square { --gantt-bar-radius: 0px; }
    .grip-9 { --gantt-handle-size: 9px; }
  }`;
/** The line of the README, and the order a page gets that leaves it out and loads the theme last. */
const RIGHT = '@layer theme, base, gantt, components, utilities;';
const GANTT_LAST = '@layer theme, base, components, utilities, gantt;';

interface Hook {
  readonly __gantt: { setOptions(patch: object): readonly { code: string; path?: string }[] };
}

async function open(page: Page, order: string): Promise<void> {
  await page.route('**/toolbar/*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('<head>', `<head><style>${order}${SHEET}</style>`);
    await route.fulfill({ response, body });
  });
  await page.goto('/toolbar/?theme=light');
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  await page.waitForFunction(() => '__gantt' in window);
}

const setClasses = (page: Page, classNames: Readonly<Record<string, string | undefined>>) =>
  page.evaluate(
    (names) =>
      (window as unknown as Hook).__gantt
        .setOptions({ classNames: names })
        .map(({ code, path }) => `${code} ${path ?? ''}`),
    classNames,
  );

const css = (page: Page, selector: string, property: string): Promise<string> =>
  page
    .locator(selector)
    .first()
    .evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);

test.describe('classNames (FR-THEME-5)', () => {
  test('FR-THEME-5: with the layers in order a utility beats the theme, and a reset does not', async ({
    page,
  }) => {
    await open(page, RIGHT);
    // The reset of `base` leaves the controls of the library their box.
    const button = '.gantt-toolbar__button';
    expect(await css(page, button, 'border-top-width')).toBe('1px');
    expect(await css(page, button, 'padding-left')).not.toBe('0px');
    expect(await css(page, button, 'border-top-left-radius')).not.toBe('0px');
    expect(await css(page, '.gantt__header', 'border-bottom-width')).toBe('1px');

    const bar = page.locator('.gantt__bar').first();
    const node = await bar.elementHandle();
    expect(
      await setClasses(page, {
        root: 'bg-paper square',
        header: 'bg-paper border-ink',
        barTrack: 'fill-teal',
        barProgress: 'fill-teal',
        gridline: 'stroke-teal',
      }),
    ).toEqual([]);

    expect(await css(page, '.gantt', 'background-color')).toBe('rgb(255, 250, 240)');
    expect(await css(page, '.gantt__header', 'background-color')).toBe('rgb(255, 250, 240)');
    expect(await css(page, '.gantt__header', 'border-bottom-color')).toBe('rgb(20, 20, 20)');
    expect(await css(page, '.gantt__bar-track', 'fill')).toBe('rgb(0, 120, 111)');
    expect(await css(page, '.gantt__gridline', 'stroke')).toBe('rgb(0, 120, 111)');
    expect(await css(page, '.gantt__bar-track', 'rx')).toBe('0px');

    // A change is written on the nodes that are there.
    await setClasses(page, { barTrack: 'fill-pink', barProgress: undefined });
    expect(await css(page, '.gantt__bar-track', 'fill')).toBe('rgb(230, 0, 118)');
    expect(await css(page, '.gantt__bar-progress', 'fill')).not.toBe('rgb(0, 120, 111)');
    expect(await css(page, '.gantt', 'background-color')).toBe('rgb(255, 250, 240)');
    expect(await bar.evaluate((now, before) => now === before, node)).toBe(true);
  });

  test('FR-THEME-5: with the layer of the theme last the utilities lose, unlayered rules never do', async ({
    page,
  }) => {
    await open(page, GANTT_LAST);
    const before = await css(page, '.gantt__bar-track', 'fill');
    await setClasses(page, { barTrack: 'fill-teal plain' });
    expect(await css(page, '.gantt__bar-track', 'fill')).toBe(before);

    await page.addStyleTag({ content: '.plain { fill: rgb(1, 2, 3); }' });
    expect(await css(page, '.gantt__bar-track', 'fill')).toBe('rgb(1, 2, 3)');
  });

  test('FR-THEME-5, FR-THEME-7: a size token in a class of the root sizes the handles at once', async ({
    page,
  }) => {
    await open(page, RIGHT);
    const bar = page.locator('.gantt__bar:has(.gantt__bar-track)').first();
    await bar.hover();
    const grip = bar.locator('.gantt__grip[data-grip="resize-end"]');
    await expect(grip).toHaveCount(1);
    await setClasses(page, { root: 'grip-9' });
    await expect(grip).toHaveAttribute('width', '9');
  });

  test('FR-API-2: a part that does not exist is reported, in a production build too', async ({
    page,
  }) => {
    await open(page, RIGHT);
    expect(await setClasses(page, { bars: 'fill-teal' })).toEqual([
      'unknown-option classNames.bars',
    ]);
  });
});
