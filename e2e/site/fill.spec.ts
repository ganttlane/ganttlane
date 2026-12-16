import { expect, type Locator, test } from '@playwright/test';

import { examples, openExample } from './example';

/**
 * A demo fills its window: the chart, or what stands under it, ends at the bottom of the window,
 * the rows of the chart reach its bottom, and no label is cut by a side of the chart. A window with
 * a gap, or with half of its chart empty, looks unfinished.
 *
 * Measured as the demo opens, on a desktop, with a fixed clock.
 */

/** The examples that are not held to this, and why. */
const EXCEPTIONS = new Map<string, string>([
  ['layout-and-sizes', 'it is about the height of the chart, which it sets and switches itself'],
  ['selection', 'it has a window of its own height, which its buttons and panel need'],
  ['events-log', 'it has a window of its own height, for the log under the chart'],
  ['programmatic-updates', 'it has a window of its own height, for its buttons and status'],
  ['react-controlled-state', 'it has a window of its own height, for the state beside the chart'],
]);

/** The examples whose labels may be cut by a side of the chart, and why; the rest still holds. */
const CUT_LABELS = new Map<string, string>([
  ['large-dataset', 'its thousands of tasks are generated, so a label can fall on any edge'],
  ['task-list', 'its plan runs past the weeks in view beside the list'],
  ['task-list-sidebar', 'its plan runs past the weeks in view beside the list'],
]);

/** The examples whose chart may show empty rows as they open, and why; the rest still holds. */
const EMPTY_ROWS = new Map<string, string>([
  ['task-list', 'the bars of its second group start after the weeks in view'],
  ['task-list-sidebar', 'the bars of its second group start after the weeks in view'],
]);

/** Space left under the last thing of the window, above its padding, in px. */
const MAX_GAP = 4;
/** Height of the chart under its last bar in view, in px: less than a row. */
const MAX_EMPTY_ROWS = 40;

/** What keeps the demo of a section from filling its window, a line each. */
function problems(section: Locator, slug: string): Promise<string[]> {
  return section.locator('.demo__stage').evaluate(
    (stage, limits) => {
      const pane = stage.querySelector('.demo__pane:not([hidden])');
      const charts = [...(pane?.querySelectorAll('.gantt') ?? [])];
      if (pane === null || charts.length === 0) return ['no chart yet'];
      const found: string[] = [];

      if (stage.scrollHeight > stage.clientHeight) {
        found.push(`the window scrolls by ${String(stage.scrollHeight - stage.clientHeight)}px`);
      }
      // What the eye sees in the pane: the charts, texts and controls. A wrapper is not one of them,
      // or one as tall as the window would hide the space left in it. The inside of a chart is left
      // out: a chart is measured by its own box.
      const boxes = [...pane.querySelectorAll('*')]
        .filter((element) => !element.parentElement?.closest('.gantt'))
        .filter(
          (element) =>
            element.matches('.gantt, input, select, button, img, canvas') ||
            [...element.childNodes].some(
              (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== '',
            ),
        )
        .filter((element) => element.getBoundingClientRect().height > 0);
      // Where an element ends for the eye: a box above it that clips or scrolls ends it there.
      const bottomOf = (element: Element): number => {
        let bottom = element.getBoundingClientRect().bottom;
        for (let box = element.parentElement; box && box !== pane; box = box.parentElement) {
          if (getComputedStyle(box).overflowY !== 'visible') {
            bottom = Math.min(bottom, box.getBoundingClientRect().bottom);
          }
        }
        return bottom;
      };
      const end = Math.max(...boxes.map(bottomOf));
      const padding = parseFloat(getComputedStyle(stage).paddingBottom);
      const gap = Math.round(stage.getBoundingClientRect().bottom - padding - end);
      if (gap > limits.gap) found.push(`${String(gap)}px left under the content`);

      for (const chart of charts) {
        const scroller = chart.querySelector('.gantt__scroller') ?? chart;
        const view = scroller.getBoundingClientRect();
        const right = view.left + scroller.clientWidth;
        // A box around a chart as tall as its rows shows only a part of it.
        const bottom = Math.min(view.top + scroller.clientHeight, bottomOf(chart));
        const bars = [...chart.querySelectorAll('.gantt__bar, .gantt__bar-milestone')]
          .map((bar) => bar.getBoundingClientRect())
          .filter((box) => box.right > view.left && box.left < right && box.top < bottom);
        const lowest = Math.max(view.top, ...bars.map((box) => Math.min(box.bottom, bottom)));
        const empty = Math.round(bottom - lowest);
        if (empty > limits.empty) found.push(`${String(empty)}px of the chart under its last bar`);

        for (const label of limits.labels ? chart.querySelectorAll('.gantt__bar-label') : []) {
          const box = label.getBoundingClientRect();
          const inView = box.width > 0 && box.top < bottom - 10 && box.bottom > view.top;
          const across = box.left < right && box.right > view.left;
          if (inView && across && (box.right > right + 1 || box.left < view.left - 1)) {
            found.push(`the label "${label.textContent.trim()}" is cut`);
          }
        }
      }
      return found;
    },
    {
      gap: MAX_GAP,
      empty: EMPTY_ROWS.has(slug) ? Number.MAX_SAFE_INTEGER : MAX_EMPTY_ROWS,
      labels: !CUT_LABELS.has(slug),
    },
  );
}

test.use({
  viewport: { width: 1440, height: 1000 },
  locale: 'en-US',
  timezoneId: 'UTC',
  contextOptions: { reducedMotion: 'reduce' },
});

test('the examples that are not held to filling their window exist', () => {
  const slugs = examples.map(({ slug }) => slug);
  expect(
    [...EXCEPTIONS.keys(), ...CUT_LABELS.keys(), ...EMPTY_ROWS.keys()].filter(
      (slug) => !slugs.includes(slug),
    ),
  ).toEqual([]);
});

for (const { slug, files } of examples) {
  for (const mode of ['vanilla', 'react'] as const) {
    if (!files.includes(mode === 'vanilla' ? 'vanilla.ts' : 'react.tsx')) continue;

    test(`fill: ${slug} (${mode})`, async ({ page }) => {
      const reason = EXCEPTIONS.get(slug);
      test.skip(reason !== undefined, reason);
      await page.clock.setFixedTime(new Date('2026-03-18T12:00:00Z'));
      await page.addInitScript((value) => {
        localStorage.setItem('ganttlane:demo-mode', value);
      }, mode);

      const section = await openExample(page, slug);
      await expect(
        section
          .locator('.demo__pane:not([hidden]) :is(.gantt__bar, .gantt__bar-milestone)')
          .first(),
        // A page of a group mounts up to a dozen demos: a busy machine takes its time.
      ).toBeAttached({ timeout: 20_000 });
      await page.evaluate(() => document.fonts.ready);

      await expect.poll(() => problems(section, slug)).toEqual([]);
    });
  }
}
