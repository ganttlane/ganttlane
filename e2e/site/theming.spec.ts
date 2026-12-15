import { expect, type Locator, test } from '@playwright/test';

import { openExample } from './example';

/**
 * The themes of the theming example on the built site (FR-THEME-8): each in light and in dark
 * looks its own way, the task list follows the theme of the chart, and the text stays readable.
 */

const THEMES = [
  { style: 'planner', barHeight: 16, outlined: true },
  // Grey pills on a shadow: no outline, and a rest pale enough to tell from the page in the dark.
  { style: 'native', barHeight: 22, outlined: false },
  { style: 'signal', barHeight: 24, outlined: true },
] as const;

interface Look {
  readonly font: string;
  readonly background: string;
  readonly barHeight: number;
  /** Contrast of the text pairs, by name. */
  readonly contrast: Readonly<Record<string, number>>;
  /** Contrast of the graphics that say something, by name. */
  readonly graphics: Readonly<Record<string, number>>;
}

const lookOf = (pane: Locator): Promise<Look> =>
  pane.evaluate((host) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    // Any CSS colour, a color-mix() too, as the canvas paints it.
    const rgb = (colour: string): number[] => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    };
    const luminance = (colour: string): number => {
      const [r = 0, g = 0, b = 0] = rgb(colour).map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string): number => {
      const [high = 0, low = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    const style = (selector: string): CSSStyleDeclaration => {
      const element = host.querySelector(selector);
      if (!element) throw new Error(`No ${selector}`);
      return getComputedStyle(element);
    };

    const chart = style('.gantt');
    const list = style('.gantt-task-list');
    const task = '.gantt__bar[data-task-id="web"]';
    const group = '.gantt__bar[data-task-id="build"]';
    const label = style(`${task} .gantt__bar-label`).fill;
    const groupLabel = style(`${group} .gantt__bar-label`).fill;
    const day = style('.gantt__header-row:nth-of-type(2) .gantt__header-cell:not([data-current])');
    return {
      font: chart.fontFamily,
      background: chart.backgroundColor,
      barHeight: Number(host.querySelector(`${task} .gantt__bar-track`)!.getAttribute('height')),
      graphics: {
        'done part of a task': ratio(
          style(`${task} .gantt__bar-progress`).fill,
          style(`${task} .gantt__bar-track`).fill,
        ),
        'done part of a group': ratio(
          style(`${group} .gantt__bar-progress`).fill,
          style(`${group} .gantt__bar-track`).fill,
        ),
        // A pale group bar has its extent from its outline.
        'outline of a group': ratio(
          style(`${group} .gantt__bar-border`).stroke,
          chart.backgroundColor,
        ),
      },
      contrast: {
        'task list text': ratio(list.color, list.backgroundColor),
        'header text': ratio(day.color, style('.gantt__header').backgroundColor),
        'bar label on the rest': ratio(label, style(`${task} .gantt__bar-track`).fill),
        'bar label on the done part': ratio(label, style(`${task} .gantt__bar-progress`).fill),
        'group label': ratio(groupLabel, style(`${group} .gantt__bar-track`).fill),
      },
    };
  });

for (const mode of ['vanilla', 'react'] as const) {
  test(`FR-THEME-8: each theme of the example has its own look in light and in dark (${mode})`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const section = await openExample(page, 'theming');
    if (mode === 'react') {
      await section.getByRole('button', { name: 'React', exact: true }).click();
    }
    const pane = section.locator(`.demo__pane[data-pane="${mode}"]`);
    await expect(pane.locator('.gantt__bar').first()).toBeVisible();

    const seen = new Set<string>();
    for (const { style, barHeight, outlined } of THEMES) {
      await pane.getByLabel('Style').selectOption(style);
      for (const theme of ['light', 'dark']) {
        await pane.getByLabel('Theme').selectOption(theme);
        await expect(pane.locator('.gantt')).toHaveAttribute('data-theme', theme);
        await expect(pane.locator('.gantt-task-list')).toHaveAttribute('data-theme', theme);
        await expect(pane.locator('.gantt__bar[data-task-id="web"] rect').first()).toHaveAttribute(
          'height',
          String(barHeight),
        );
        const look = await lookOf(pane);
        for (const [pair, contrast] of Object.entries(look.contrast)) {
          expect(contrast, `${style} ${theme}: ${pair}`).toBeGreaterThanOrEqual(4.5);
        }
        for (const [name, contrast] of Object.entries(look.graphics)) {
          if (!outlined && name === 'outline of a group') continue;
          expect(contrast, `${style} ${theme}: ${name}`).toBeGreaterThanOrEqual(outlined ? 3 : 2.2);
        }
        seen.add(`${look.font} ${look.background}`);
      }
    }
    // Three faces, each on a light and on a dark background.
    expect(seen.size).toBe(THEMES.length * 2);
    expect(errors).toEqual([]);
  });

  test(`FR-THEME-8: Signal draws with the faces its example imports (${mode})`, async ({
    page,
  }) => {
    const section = await openExample(page, 'theming');
    if (mode === 'react') {
      await section.getByRole('button', { name: 'React', exact: true }).click();
    }
    const pane = section.locator(`.demo__pane[data-pane="${mode}"]`);
    await expect(pane.locator('.gantt__bar').first()).toBeVisible();
    await pane.getByLabel('Style').selectOption('signal');

    // A face is loaded only once something on the page is drawn with it.
    const loaded = (): Promise<string[]> =>
      page.evaluate(async () => {
        await document.fonts.ready;
        const names = [...document.fonts]
          .filter((face) => face.status === 'loaded')
          .map((face) => `${face.family.replace(/["']/g, '')} ${face.weight}`)
          .filter((name) => /^(Unbounded|Space Mono) /.test(name));
        return [...new Set(names)].sort();
      });
    await expect.poll(loaded).toEqual(['Space Mono 400', 'Space Mono 700', 'Unbounded 900']);
  });
}
