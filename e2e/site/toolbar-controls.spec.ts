import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

import { groups, openExample } from './example';

/**
 * What the live demos of the site (`apps/site/src/styles/site.css`) do to the controls the examples
 * build in their toolbars: a select, a checkbox, a radio, a range, an input and the label around it
 * take the look of the toolbar's buttons (the box, the border, the radius, the colours, the font,
 * and the hover, focus and disabled states), in both themes and both modes, and stay the browser's
 * own elements. The examples bring no styles for them: a control that falls back to the browser's
 * bare look is what these tests are there to catch.
 */
const MODES = ['vanilla', 'react'] as const;
type Mode = (typeof MODES)[number];
const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

/** The pane of a demo for a mode, with the demo drawn, and the page set to that mode. */
async function openPane(page: Page, slug: string, mode: Mode): Promise<Locator> {
  const section = await openExample(page, slug);
  if (mode === 'react') await section.getByRole('button', { name: 'React', exact: true }).click();
  const pane = section.locator(`.demo__pane[data-pane="${mode}"]`);
  await expect(pane.locator('[role="toolbar"]').first()).toBeVisible();
  await expect(pane.locator('.gantt__bar').first()).toBeVisible();
  return pane;
}

/** Makes the page light or dark, by the theme select of the header (two of them: the visible one). */
async function setTheme(page: Page, theme: Theme): Promise<void> {
  await page.locator('starlight-theme-select select').filter({ visible: true }).selectOption(theme);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

/** What a reader sees of a control: its box, border, radius, colours and font. */
async function lookOf(control: Locator): Promise<Record<string, number | string>> {
  return control.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      height: Math.round(node.getBoundingClientRect().height * 2) / 2,
      border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
      radius: style.borderTopLeftRadius,
      background: style.backgroundColor,
      color: style.color,
      fontSize: style.fontSize,
      fontFamily: style.fontFamily,
    };
  });
}

/** A colour of the site (`--sl-color-accent`) as the browser computes it: `rgb(…)`. */
const siteColor = (page: Page, name: string): Promise<string> =>
  page.evaluate((property) => {
    const probe = document.createElement('i');
    probe.style.color = `var(${property})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, name);

/**
 * Puts a toolbar of fields no example has (text, number, date and time inputs, a textarea, a radio)
 * at the top of the vanilla pane of a demo, built with DOM calls as an example would.
 */
async function addProbeToolbar(pane: Locator): Promise<void> {
  await pane.evaluate((root) => {
    const bar = document.createElement('div');
    bar.setAttribute('role', 'toolbar');
    bar.dataset.probe = '';
    for (const type of ['text', 'number', 'date', 'time', 'radio']) {
      const input = document.createElement('input');
      input.type = type;
      input.name = 'probe';
      const label = document.createElement('label');
      label.append(`${type} `, input);
      bar.append(label);
    }
    const area = document.createElement('textarea');
    area.setAttribute('aria-label', 'Notes');
    bar.append(area);
    root.prepend(bar);
  });
}

test.describe('the controls of a toolbar', () => {
  for (const mode of MODES) {
    test(`NFR-DX-1: a select and a button of a toolbar have one height, border, radius, colours and font, in both themes (${mode})`, async ({
      page,
    }) => {
      const pane = await openPane(page, 'events-log', mode);
      const select = pane.locator('[role="toolbar"] select').first();
      const button = pane.locator('[role="toolbar"] button').first();
      for (const theme of THEMES) {
        await setTheme(page, theme);
        const buttonLook = await lookOf(button);
        const selectLook = await lookOf(select);
        expect(selectLook, `${theme}: the select looks like the button`).toEqual(buttonLook);
        // Not the browser's bare box: the radius of a button, and a border of the site's grey.
        expect(buttonLook.radius).toBe('6px');
        expect(buttonLook.height).toBeGreaterThan(30);
        // Still a native select: a name, a value and options.
        await expect(select).toHaveAccessibleName(/view mode/i);
        expect(await select.evaluate((node) => (node as HTMLSelectElement).options.length)).toBe(3);
      }
    });
  }

  test('NFR-DX-1: text, number, date and time inputs and a textarea take the look of a button', async ({
    page,
  }) => {
    const pane = await openPane(page, 'events-log', 'vanilla');
    await addProbeToolbar(pane);
    const button = pane.locator('[role="toolbar"] button').first();
    for (const theme of THEMES) {
      await setTheme(page, theme);
      const reference = await lookOf(button);
      for (const type of ['text', 'number', 'date', 'time']) {
        const look = await lookOf(pane.locator(`[data-probe] input[type="${type}"]`));
        // A date field keeps a line of its own inside; it is held to the height of a button.
        expect(look, `${theme}, ${type} input`).toMatchObject({
          height: reference.height,
          border: reference.border,
          radius: reference.radius,
          background: reference.background,
          color: reference.color,
          fontSize: reference.fontSize,
        });
      }
      const area = await lookOf(pane.locator('[data-probe] textarea'));
      expect(area).toMatchObject({
        border: reference.border,
        radius: reference.radius,
        background: reference.background,
        color: reference.color,
      });
    }
  });

  for (const mode of MODES) {
    test(`NFR-DX-1: a checkbox and a radio are boxes of the site, filled with its accent colour when checked (${mode})`, async ({
      page,
    }) => {
      const pane = await openPane(page, 'grid-and-today', mode);
      await addProbeToolbar(pane);
      const checkbox = pane.locator('label', { hasText: 'Today' }).locator('input');
      const radio = pane.locator('[data-probe] input[type="radio"]');
      const button = pane.locator('[role="toolbar"] button, [role="toolbar"] select').first();
      for (const theme of THEMES) {
        await setTheme(page, theme);
        const accent = await siteColor(page, '--sl-color-accent');
        const border = (await lookOf(button)).border;

        await expect(checkbox).toBeChecked();
        const on = await lookOf(checkbox);
        expect(on).toMatchObject({ height: 18, radius: '4px', background: accent });
        await checkbox.uncheck();
        await page.mouse.move(0, 0);
        const off = await lookOf(checkbox);
        // Unchecked, the box has the border and the grey of a button.
        expect(off).toMatchObject({ height: 18, radius: '4px', border });
        expect(off.background).not.toBe(accent);
        // The box answers the pointer as a button does, when it is over its label too.
        await pane.locator('label', { hasText: 'Today' }).hover();
        expect((await lookOf(checkbox)).border).toBe(`1px solid ${accent}`);
        await checkbox.check();
        await page.mouse.move(0, 0);

        await radio.check();
        expect(await lookOf(radio)).toMatchObject({
          height: 18,
          radius: '50%',
          background: accent,
        });
        expect(await radio.evaluate((node) => getComputedStyle(node).appearance)).toBe('none');
      }
    });
  }

  for (const mode of MODES) {
    test(`NFR-DX-1: a field shows the ring of a button when the keyboard reaches it (${mode})`, async ({
      page,
    }) => {
      const pane = await openPane(page, 'grid-and-today', mode);
      await addProbeToolbar(pane);
      const controls = [
        pane.locator('[role="toolbar"] select').first(),
        pane.locator('label', { hasText: 'Today' }).locator('input'),
        pane.locator('[data-probe] input[type="number"]'),
        pane.locator('[data-probe] input[type="radio"]'),
      ];
      for (const theme of THEMES) {
        await setTheme(page, theme);
        const ring = await siteColor(page, '--sl-color-accent-high');
        for (const control of controls) {
          // A key press first, so that a programmatic focus is a keyboard focus (`:focus-visible`).
          await page.keyboard.press('Shift');
          await control.focus();
          expect(await control.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
          const outline = await control.evaluate((node) => {
            const style = getComputedStyle(node);
            return `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`;
          });
          expect(outline, theme).toBe(`2px solid ${ring}`);
        }
      }
    });
  }

  for (const mode of MODES) {
    test(`NFR-DX-1: the checkboxes of a disabled group, and their labels, are dimmed once (${mode})`, async ({
      page,
    }) => {
      const pane = await openPane(page, 'read-only', mode);
      const master = pane.locator('label', { hasText: 'editing' }).locator('input');
      const flag = pane.locator('label', { hasText: 'resize' });
      await expect(flag.locator('input')).toBeEnabled();
      expect(await flag.evaluate((node) => getComputedStyle(node).opacity)).toBe('1');

      await master.uncheck();
      await expect(flag.locator('input')).toBeDisabled();
      // The label carries the dimming, and the box inside it does not add its own.
      expect(await flag.evaluate((node) => getComputedStyle(node).opacity)).toBe('0.5');
      expect(await flag.locator('input').evaluate((node) => getComputedStyle(node).opacity)).toBe(
        '1',
      );
      expect(await flag.evaluate((node) => getComputedStyle(node).cursor)).toBe('not-allowed');
      // The control that switches the others stays at full strength.
      expect(
        await master.locator('xpath=..').evaluate((node) => getComputedStyle(node).opacity),
      ).toBe('1');
    });
  }

  test('NFR-DX-1: in forced colours the controls are the browser’s own, and still show', async ({
    page,
  }) => {
    const pane = await openPane(page, 'layout-and-sizes', 'vanilla');
    await addProbeToolbar(pane);
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);

    const select = pane.locator('[role="toolbar"] select').first();
    const range = pane.locator('[role="toolbar"] input[type="range"]').first();
    const radio = pane.locator('[data-probe] input[type="radio"]');
    for (const control of [select, range, radio]) {
      await expect(control).toBeVisible();
      expect(await control.evaluate((node) => getComputedStyle(node).appearance)).not.toBe('none');
    }
    expect(await select.evaluate((node) => getComputedStyle(node).backgroundImage)).toBe('none');
    // The mark the site draws inside a box would hide behind the system colours: it is not drawn.
    expect(await radio.evaluate((node) => getComputedStyle(node, '::before').display)).toBe('none');
    // They keep a size a pointer can hit.
    for (const control of [select, range, radio]) {
      const box = await control.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(13);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(13);
    }

    await page.emulateMedia({ forcedColors: 'none' });
    expect(await select.evaluate((node) => getComputedStyle(node).backgroundImage)).toContain(
      'svg',
    );
  });

  test('NFR-DX-1: axe finds no contrast, label or name problem in the toolbars, in both themes and modes', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const demos = ['grid-and-today', 'events-log', 'layout-and-sizes', 'read-only'];
    const scan = async (slug: string): Promise<unknown[]> => {
      const bars = `[data-demo][data-slug="${slug}"] .demo__stage [role="toolbar"], [data-demo][data-slug="${slug}"] .demo__stage [role="group"]`;
      const result = await new AxeBuilder({ page })
        .include(bars)
        .withRules(['color-contrast', 'label', 'select-name', 'form-field-multiple-labels'])
        .analyze();
      return result.violations.map(({ id, nodes }) => ({
        slug,
        id,
        nodes: nodes.map(({ target }) => target.join(' ')),
      }));
    };
    for (const mode of MODES) {
      for (const theme of THEMES) {
        for (const slug of demos) {
          const pane = await openPane(page, slug, mode);
          await setTheme(page, theme);
          // The disabled state too: the dimmed labels of the checkboxes of `read-only`.
          if (slug === 'read-only') {
            await pane.locator('label', { hasText: 'editing' }).locator('input').uncheck();
          }
          expect(await scan(slug), `${mode}, ${theme}, ${slug}`).toEqual([]);
        }
      }
    }
  });
});

test.describe('the height of a toolbar', () => {
  // Starlight's own width, as a reader on a laptop or a desktop has: narrower, a toolbar wraps
  // onto more rows in any case.
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const group of groups) {
    test(`NFR-DX-1: no demo of ${group.category} scrolls inside its window, because of its toolbar, in either mode`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.goto(`examples/${group.slug}/`);
      const demos = page.locator('[data-demo]');
      const count = await demos.count();
      expect(count).toBe(group.examples.length);

      /** The demos of the page that have more inside than the window shows. */
      const scrolling = (): Promise<string[]> =>
        page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('[data-demo]')]
            .filter((demo) => {
              const stage = demo.querySelector<HTMLElement>('.demo__stage');
              return stage !== null && stage.scrollHeight - stage.clientHeight > 1;
            })
            .map((demo) => demo.dataset.slug ?? ''),
        );
      // A demo of a mode that has both shows that one; one that has a single mode shows it.
      const drawAll = async (): Promise<void> => {
        for (let index = 0; index < count; index++) {
          const demo = demos.nth(index);
          await demo.locator('.demo__stage').scrollIntoViewIfNeeded();
          await expect(demo.locator('.demo__pane:not([hidden]) .gantt__bar').first()).toBeVisible();
        }
      };

      await drawAll();
      // Let the toolbars and the charts settle after the fonts.
      await expect.poll(scrolling).toEqual([]);
      // Examples with both modes get the other one (a group of React-only examples has no switch).
      const react = page.getByRole('button', { name: 'React', exact: true }).first();
      if ((await react.count()) > 0) {
        await react.click();
        await drawAll();
        await expect.poll(scrolling).toEqual([]);
      }
    });
  }
});
