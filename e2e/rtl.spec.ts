import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * A chart that runs right to left, with the list beside it (plan step 7.10b, FR-I18N-3), on both
 * renderers, written once: `/task-list/` is `createGantt` with `createTaskList`,
 * `/react-task-list/` is `<Gantt>` with `<TaskList>`, both with `direction=rtl`. What is checked is
 * what a browser alone can say: where things really are on the screen, that the keys mean what
 * the arrows show, that a real press on the toggle of a group (a node in the turned-over drawing)
 * works, and that scrolling and the wheel go the way the page's own text does. Drags, handles and
 * links are the journeys' (`journeys/rtl.ts`), labels are `rtl-labels.spec.ts`'s. The plan is in
 * `apps/playground/src/task-list-plan.ts`: `t0`, `t10`, … are groups of nine tasks, 3 days apart,
 * 40 px a day.
 */
const RENDERERS = [
  { name: 'vanilla', path: '/task-list/' },
  { name: 'React', path: '/react-task-list/' },
] as const;
type Renderer = (typeof RENDERERS)[number];

/** What the page's hook says. */
interface Hook {
  core: {
    getSnapshot(): {
      timeline: { scrollLeft: number; scale: { direction: string } };
      focusedTask: unknown;
    };
  };
  focusBar(id: string): void;
  getTask(id: string): { start: Date } | undefined;
  setOptions(options: object): void;
}
interface Win {
  __gantt: Hook;
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

async function open(
  page: Page,
  renderer: Renderer,
  params: Readonly<Record<string, string>> = {},
): Promise<void> {
  const query = new URLSearchParams({ direction: 'rtl', ...params });
  await page.goto(`${renderer.path}?${query.toString()}`);
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  if (params.list !== '0')
    await expect(page.locator('.gantt-task-list__row').first()).toBeVisible();
  // React's page sets its hook in an effect, after the commit that draws the bars.
  await page.waitForFunction(() => '__gantt' in window);
  await page.evaluate(() => document.fonts.ready);
}

const bar = (page: Page, id: string): Locator => page.locator(`.gantt__bar[data-task-id="${id}"]`);
const track = (page: Page, id: string): Locator => bar(page, id).locator('.gantt__bar-track');
const row = (page: Page, id: string): Locator =>
  page.locator(`.gantt-task-list__row[data-task-id="${id}"]`);
const scroller = (page: Page): Locator => page.locator('.gantt__scroller');
const toggle = (page: Page, id: string): Locator => bar(page, id).locator('.gantt__toggle');

/** The logical offset of the timeline, as the core counts it: from the start edge, never negative. */
const logicalLeft = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as Win).__gantt.core.getSnapshot().timeline.scrollLeft);

/** The native offset of the scroller: counted back from zero in a chart that runs right to left. */
const nativeLeft = (page: Page): Promise<number> =>
  scroller(page).evaluate((element) => element.scrollLeft);

const startOf = (page: Page, id: string): Promise<string> =>
  page.evaluate((task) => {
    const start = (window as unknown as Win).__gantt.getTask(task)?.start;
    return start === undefined
      ? ''
      : `${String(start.getFullYear())}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  }, id);

for (const renderer of RENDERERS) {
  test.describe(`a chart that runs right to left, with its list (${renderer.name})`, () => {
    test(`FR-I18N-3: the list is on the right, the chart on the left, and the rows are aligned (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      const list = (await page.locator('.gantt-task-list').boundingBox())!;
      const view = (await scroller(page).boundingBox())!;
      expect(list.x).toBeGreaterThan(view.x);
      expect(list.x + list.width).toBeGreaterThan(view.x + view.width);
      await expect(page.locator('.gantt-task-list')).toHaveAttribute('dir', 'rtl');
      await expect(page.locator('.gantt')).toHaveAttribute('dir', 'rtl');
      expect(
        await page.evaluate(
          () => (window as unknown as Win).__gantt.core.getSnapshot().timeline.scale.direction,
        ),
      ).toBe('rtl');
      // The splitter is between them, at the list's left edge.
      const splitter = (await page.locator('.gantt-task-list__splitter').boundingBox())!;
      expect(Math.abs(splitter.x + splitter.width / 2 - list.x)).toBeLessThanOrEqual(
        splitter.width,
      );
      // A later task is to the left of an earlier one, and rows line up with the list.
      const first = (await track(page, 't1').boundingBox())!;
      const second = (await track(page, 't2').boundingBox())!;
      expect(second.x + second.width).toBeLessThanOrEqual(first.x + first.width);
      expect(second.x).toBeLessThan(first.x);
      const listRow = (await row(page, 't3').boundingBox())!;
      const chartRow = (await bar(page, 't3').boundingBox())!;
      expect(
        Math.abs(listRow.y + listRow.height / 2 - (chartRow.y + chartRow.height / 2)),
      ).toBeLessThan(listRow.height / 2);
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3: a chart with the same data marks the same conflicts whichever way it runs (${renderer.name})`, async ({
      page,
    }) => {
      const conflicts = async (direction: string): Promise<string[]> => {
        await open(page, renderer, { direction, links: '1' });
        return page.evaluate(() =>
          [...document.querySelectorAll('.gantt__bar[data-conflict]')].map(
            (node) => node.getAttribute('data-task-id') ?? '',
          ),
        );
      };
      const ltr = await conflicts('ltr');
      const rtl = await conflicts('rtl');
      expect(rtl).toEqual(ltr);
    });

    test(`FR-I18N-3, FR-ROW-8: a real press on the toggle of a group shuts it and opens it again, at the start of the bar, which is its right edge (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { barFocus: '1' });
      await expect(toggle(page, 't0')).toBeVisible();
      const hit = (): Promise<{ x: number; y: number }> =>
        page.evaluate(() => {
          const rect = document
            .querySelector('.gantt__bar[data-task-id="t0"] .gantt__toggle-hit')!
            .getBoundingClientRect();
          return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        });
      // It stands in the bar, next to its right edge.
      const trackBox = (await track(page, 't0').boundingBox())!;
      const at = await hit();
      expect(at.x).toBeGreaterThan(trackBox.x + trackBox.width / 2);
      // The element under the pointer is the toggle's own hit area.
      expect(
        await page.evaluate(
          (point) => document.elementFromPoint(point.x, point.y)?.getAttribute('class') ?? '',
          at,
        ),
      ).toContain('gantt__toggle-hit');

      await page.mouse.click(at.x, at.y);
      await expect(bar(page, 't1')).toHaveCount(0);
      await expect(row(page, 't1')).toHaveCount(0);
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'false');
      await page.mouse.click((await hit()).x, (await hit()).y);
      await expect(bar(page, 't1')).toBeVisible();
      await expect(row(page, 't0')).toHaveAttribute('aria-expanded', 'true');
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3, FR-A11Y-2: in the list Right shuts a group and Left opens it, as the arrows show (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer);
      await row(page, 't0').focus();
      await page.keyboard.press('ArrowRight');
      await expect(row(page, 't0')).toHaveAttribute('aria-expanded', 'false');
      await expect(row(page, 't1')).toHaveCount(0);
      await page.keyboard.press('ArrowLeft');
      await expect(row(page, 't1')).toBeVisible();
      await page.keyboard.press('ArrowLeft');
      await expect(row(page, 't1')).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(row(page, 't0')).toBeFocused();
    });

    test(`FR-I18N-3, FR-ROW-6: the splitter drags to the left to widen the list, and its keys follow the arrows (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer);
      const list = page.locator('.gantt-task-list');
      const before = (await list.boundingBox())!;
      const chartBefore = (await scroller(page).boundingBox())!;
      const splitter = (await page.locator('.gantt-task-list__splitter').boundingBox())!;
      await page.mouse.move(splitter.x + splitter.width / 2, splitter.y + 100);
      await page.mouse.down();
      await page.mouse.move(splitter.x - 60, splitter.y + 100, { steps: 4 });
      await page.mouse.up();
      await expect
        .poll(async () => (await list.boundingBox())!.width)
        .toBeGreaterThan(before.width + 40);
      const after = (await list.boundingBox())!;
      await expect
        .poll(async () => (await scroller(page).boundingBox())!.width)
        .toBeLessThan(chartBefore.width - 40);

      // The right arrow moves the splitter to the right, which narrows the list.
      await page.locator('.gantt-task-list__splitter').focus();
      await page.keyboard.press('ArrowRight');
      await expect.poll(async () => (await list.boundingBox())!.width).toBe(after.width - 16);
      await page.keyboard.press('ArrowLeft');
      await expect.poll(async () => (await list.boundingBox())!.width).toBe(after.width);
    });

    test(`FR-I18N-3, FR-EDIT-9: Left moves the focused task a day later and Right a day earlier, as the arrows show (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { list: '0', barFocus: '1', edit: '1' });
      expect(await startOf(page, 't1')).toBe('2026-03-05');
      await page.evaluate(() => {
        (window as unknown as Win).__gantt.focusBar('t1');
      });
      await expect(bar(page, 't1')).toBeFocused();
      const before = (await track(page, 't1').boundingBox())!;
      await page.keyboard.press('ArrowLeft');
      await expect.poll(() => startOf(page, 't1')).toBe('2026-03-06');
      // On the screen the bar went to the left.
      await expect
        .poll(async () => (await track(page, 't1').boundingBox())!.x)
        .toBeLessThan(before.x);
      await page.keyboard.press('ArrowRight');
      await expect.poll(() => startOf(page, 't1')).toBe('2026-03-05');
      // Shift: the end edge, which is the left one, goes the way the arrow shows.
      const width = (await track(page, 't1').boundingBox())!.width;
      await page.keyboard.press('Shift+ArrowLeft');
      await expect
        .poll(async () => (await track(page, 't1').boundingBox())!.width)
        .toBeGreaterThan(width);
      await expect(bar(page, 't1')).toBeFocused();
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3, FR-SEL-3: Left scrolls the chart to later dates and Right to earlier ones, the focus stays (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, { list: '0', barFocus: '1' });
      await page.evaluate(() => {
        (window as unknown as Win).__gantt.focusBar('t0');
      });
      await bar(page, 't0').focus();
      const start = await logicalLeft(page);
      await expect(async () => {
        await page.keyboard.press('ArrowLeft', { delay: 50 });
        expect(await logicalLeft(page)).toBeGreaterThan(start);
      }).toPass();
      // The core counts from the start edge, the scroller from zero back: the same place.
      expect(await nativeLeft(page)).toBeLessThanOrEqual(0);
      await expect
        .poll(async () => Math.abs((await nativeLeft(page)) + (await logicalLeft(page))))
        .toBeLessThanOrEqual(1);
      const later = await logicalLeft(page);
      await expect(async () => {
        await page.keyboard.press('ArrowRight', { delay: 50 });
        expect(await logicalLeft(page)).toBeLessThan(later);
      }).toPass();
      await expect(bar(page, 't0')).toBeFocused();
    });

    test(`FR-I18N-3: the wheel and the scrollbar go the way the page does: a wheel to the left reaches later dates (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, { list: '0' });
      const view = (await scroller(page).boundingBox())!;
      await page.mouse.move(view.x + view.width / 2, view.y + 80);
      const start = await logicalLeft(page);
      await page.mouse.wheel(-400, 0);
      await expect.poll(() => logicalLeft(page)).toBeGreaterThan(start + 100);
      const later = await logicalLeft(page);
      await expect.poll(() => nativeLeft(page)).toBeLessThan(0);
      await page.mouse.wheel(400, 0);
      await expect.poll(() => logicalLeft(page)).toBeLessThan(later - 100);
      // Dragging the scrollbar's thumb is the browser's own: the core follows its position.
      await scroller(page).evaluate((element) => {
        element.scrollLeft = -1200;
      });
      await expect.poll(() => logicalLeft(page)).toBeGreaterThan(1100);
      await expect.poll(() => logicalLeft(page)).toBeLessThan(1300);
    });

    test(`FR-I18N-3, FR-SCROLL-4: the button back to tasks is at the right when the tasks are earlier, and leads back (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { list: '0' });
      const button = page.getByRole('button', { name: 'Back to tasks' });
      await expect(button).toHaveCount(0);
      // Far to the later dates: the way the page's own scroller goes, more negative.
      await scroller(page).evaluate((element) => {
        element.scrollTo({ left: -1_000_000, behavior: 'instant' });
      });
      await expect(button).toBeVisible();
      await expect(button).toHaveAttribute('data-side', 'start');
      const box = (await button.boundingBox())!;
      const chart = (await scroller(page).boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(chart.x + chart.width + 1);
      expect(box.x).toBeGreaterThan(chart.x + chart.width / 2);

      await button.click();
      await expect(button).toBeHidden();
      await expect
        .poll(() =>
          page.evaluate(() => {
            const view = document.querySelector('.gantt__scroller')!.getBoundingClientRect();
            return [...document.querySelectorAll('.gantt__bar-track')].some((node) => {
              const rect = node.getBoundingClientRect();
              return rect.right > view.left && rect.left < view.right;
            });
          }),
        )
        .toBe(true);
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3, FR-TIP-1: the tooltip of a bar opens over it, inside the chart (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { list: '0' });
      await track(page, 't2').hover();
      const tooltip = page.locator('.gantt__popover[role="tooltip"]');
      await expect(tooltip).toBeVisible();
      const popover = (await tooltip.boundingBox())!;
      const target = (await track(page, 't2').boundingBox())!;
      const chart = (await scroller(page).boundingBox())!;
      // Inside the chart, and over the bar's horizontal reach.
      expect(popover.x).toBeGreaterThanOrEqual(chart.x - 1);
      expect(popover.x + popover.width).toBeLessThanOrEqual(chart.x + chart.width + 1);
      expect(popover.x).toBeLessThan(target.x + target.width);
      expect(popover.x + popover.width).toBeGreaterThan(target.x);
      expect(errors).toEqual([]);
    });

    test(`FR-I18N-3, FR-API-3: switching direction at run time turns the chart over and keeps the date at the start edge (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { list: '0', direction: 'ltr' });
      await expect(page.locator('.gantt')).not.toHaveAttribute('dir');
      const edgeDate = (): Promise<number> =>
        page.evaluate(() => {
          const { timeline } = (window as unknown as Win).__gantt.core.getSnapshot() as unknown as {
            timeline: { scrollLeft: number; scale: { xToDate(x: number): number } };
          };
          return timeline.scale.xToDate(timeline.scrollLeft);
        });
      const date = await edgeDate();
      const before = (await track(page, 't1').boundingBox())!;
      await page.evaluate(() => {
        (window as unknown as Win).__gantt.setOptions({ direction: 'rtl' });
      });
      await expect(page.locator('.gantt')).toHaveAttribute('dir', 'rtl');
      await expect.poll(() => edgeDate()).toBe(date);
      const after = (await track(page, 't1').boundingBox())!;
      // The bar that was on the left of the view is now on its right.
      expect(after.x).toBeGreaterThan(before.x);
      await page.evaluate(() => {
        (window as unknown as Win).__gantt.setOptions({ direction: 'ltr' });
      });
      await expect(page.locator('.gantt')).not.toHaveAttribute('dir');
      await expect.poll(() => edgeDate()).toBe(date);
      expect(Math.abs((await track(page, 't1').boundingBox())!.x - before.x)).toBeLessThanOrEqual(
        1,
      );
      expect(errors).toEqual([]);
    });
  });
}

/** The core of the scrolling page (`/scroll/`) and the dates of its timeline. */
interface ScrollWindow {
  __ganttScroll?: {
    core: {
      getSnapshot(): {
        timeline: {
          scrollLeft: number;
          range: { start: number; end: number };
          scale: { xToDate(x: number): number };
        };
      };
    };
  };
}

const timeline = (
  page: Page,
): Promise<{ left: number; start: number; end: number; edge: number }> =>
  page.evaluate(() => {
    const { timeline: line } = (
      window as unknown as ScrollWindow
    ).__ganttScroll!.core.getSnapshot();
    return {
      left: line.scrollLeft,
      start: line.range.start,
      end: line.range.end,
      edge: line.scale.xToDate(line.scrollLeft),
    };
  });

test.describe('the infinite timeline of a chart that runs right to left', () => {
  test('FR-I18N-3, FR-TL-2, FR-TL-3: scrolling to the later end extends the range, and to the earlier end extends the start without a jump', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto('/scroll/?direction=rtl&infinite=1&extendBy=2w&threshold=200&tasks=40');
    await page.waitForFunction(() => '__ganttScroll' in window);
    const view = page.locator('#chart .gantt__scroller');
    await expect(page.locator('#chart .gantt__bar').first()).toBeVisible();
    await expect(page.locator('#chart .gantt')).toHaveAttribute('dir', 'rtl');
    const first = await timeline(page);

    // To the later end, the way the page's own scroller goes: more negative.
    const end = first.end;
    await expect(async () => {
      await view.evaluate((element) => {
        element.scrollLeft = -(element.scrollWidth - element.clientWidth);
      });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      expect((await timeline(page)).end).toBeGreaterThan(end);
    }).toPass();

    // To the earlier end (the native zero): the start is extended, and the date at the start edge
    // stays where it was, to the pixel.
    const startBefore = (await timeline(page)).start;
    await view.evaluate((element) => {
      element.scrollLeft = 0;
    });
    await expect.poll(async () => (await timeline(page)).start).toBeLessThan(startBefore);
    await expect
      .poll(async () => {
        const now = await timeline(page);
        return now.left > 0 ? now.edge : -1;
      })
      .toBeGreaterThan(0);
    const settled = await timeline(page);
    // The core and the scroller agree on where the start edge is.
    const native = await view.evaluate((element) => element.scrollLeft);
    expect(Math.abs(native + settled.left)).toBeLessThanOrEqual(1);
    // No jump: the dates at the edge, a frame apart, do not differ by more than a pixel's worth.
    await page.waitForTimeout(150);
    const later = await timeline(page);
    expect(Math.abs(later.edge - settled.edge)).toBeLessThanOrEqual(24 * 60 * 60 * 1000);
    expect(errors).toEqual([]);
  });
});
