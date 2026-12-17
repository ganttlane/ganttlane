import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { boxOf, drag, press, settled, watchPage } from './edit-harness';

/**
 * Whole bars and header cells of the application (`renderBar`, `renderHeaderCell`; FR-BAR-5,
 * FR-SCALE-4, FR-REACT-4) in real browsers, on both renderers: what layout, hit testing and paint
 * alone can say. The content is in a `foreignObject` as large as the bar and the bar still takes
 * the pointer through it, to be selected, dragged and resized; a button in it keeps its press; a
 * cell of the header holds its content in view; right to left nothing is mirrored; and no frame
 * ever shows an empty bar, though React fills it after the chart has drawn.
 *
 * The plan is the playground's sample project; `group-2` is "Design", a bar that may be moved.
 */

const TASK = 'group-2';

interface Core {
  getBarRect(id: string): { x: number; y: number; width: number; height: number } | undefined;
  getSnapshot(): { selection: { tasks: readonly string[] } };
  scrollToTask(id: string, options?: object): void;
}
interface PageWindow {
  __ganttPlayground?: {
    core(): Core | undefined;
    gantt(): { setOptions(options: object): void; scrollToTask: Core['scrollToTask'] } | undefined;
  };
  __ganttReact?: Core | null;
  __blank?: string[];
  __frames?: number;
  __own?: number;
}

/** The vanilla functions, which draw what the React page (`?bars=1`) does. */
async function setVanilla(page: Page): Promise<void> {
  await page.evaluate(() => {
    const renderBar = (context: {
      name: string;
      id: string;
      progress: number;
      isSelected: boolean;
      isDragging: boolean;
    }): Node | null => {
      if (context.id.startsWith('checkpoint')) return null;
      const bar = document.createElement('div');
      bar.className = 'custom-bar';
      bar.dataset.state = context.isDragging
        ? 'dragging'
        : context.isSelected
          ? 'selected'
          : 'still';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '0';
      button.addEventListener('click', () => {
        button.textContent = String(Number(button.textContent) + 1);
      });
      const name = document.createElement('span');
      name.textContent = context.name;
      bar.append(button, name);
      return bar;
    };
    const renderHeaderCell = ({ row, label }: { row: number; label: string }): Node | null => {
      if (row !== 0) return null;
      const cell = document.createElement('b');
      cell.className = 'custom-cell';
      cell.textContent = label;
      return cell;
    };
    (window as unknown as PageWindow)
      .__ganttPlayground!.gantt()!
      .setOptions({ display: { renderBar, renderHeaderCell }, selection: { onClick: true } });
  });
}

interface Renderer {
  readonly name: string;
  readonly root: string;
  open(page: Page, params?: Readonly<Record<string, string>>): Promise<void>;
}

const RENDERERS: readonly Renderer[] = [
  {
    name: 'createGantt',
    root: '#gantt',
    async open(page, params = {}) {
      const query = new URLSearchParams({ scroll: 'first-task', now: '2026-03-26', ...params });
      await page.goto(`/vanilla/?${query.toString()}`);
      await expect(page.locator('#gantt .gantt__bar').first()).toBeAttached();
      await setVanilla(page);
    },
  },
  {
    name: '<Gantt>',
    root: '.stub .chart',
    async open(page, params = {}) {
      await page.goto(`/react/?${new URLSearchParams({ bars: '1', ...params }).toString()}`);
    },
  },
];

const coreCall = <T>(page: Page, read: 'rect' | 'selection'): Promise<T> =>
  page.evaluate(
    ({ id, what }) => {
      const view = window as unknown as PageWindow;
      const core = view.__ganttReact ?? view.__ganttPlayground!.core()!;
      return (what === 'rect' ? core.getBarRect(id) : core.getSnapshot().selection.tasks) as never;
    },
    { id: TASK, what: read },
  );
const selection = (page: Page): Promise<readonly string[]> => coreCall(page, 'selection');

for (const { name, root, open } of RENDERERS) {
  test.describe(`custom bars and header cells, ${name}`, () => {
    const barOf = (page: Page): Locator =>
      page.locator(`${root} .gantt__bar[data-task-id="${TASK}"]`);
    const contentOf = (page: Page): Locator => barOf(page).locator('.custom-bar');

    /** Opens the page with the bar in the middle of the window. */
    const show = async (page: Page, params?: Readonly<Record<string, string>>): Promise<void> => {
      await open(page, params);
      await expect(contentOf(page)).toBeAttached();
      await page.locator(root).scrollIntoViewIfNeeded();
      await page.evaluate((id) => {
        const view = window as unknown as PageWindow;
        (view.__ganttReact ?? view.__ganttPlayground!.gantt()!).scrollToTask(id, {
          align: 'start',
          behavior: 'instant',
        });
      }, TASK);
      await settled(page);
    };

    test('the content has the box of the bar, with the outline and the handles over it', async ({
      page,
    }) => {
      const problems = watchPage(page);
      await show(page);
      const content = await boxOf(contentOf(page));
      const rect = await coreCall<{ width: number; height: number }>(page, 'rect');
      expect(content.width).toBeCloseTo(rect.width, 0);
      expect(content.height).toBeCloseTo(rect.height, 0);
      await expect(barOf(page).locator('.gantt__bar-track, .gantt__bar-progress')).toHaveCount(0);
      await expect(barOf(page).locator('.gantt__bar-border')).toHaveCount(1);
      await expect(barOf(page).locator('.gantt__handle')).toHaveCount(3);
      expect(problems.list).toEqual([]);
    });

    test('a click on the content selects the bar, a drag moves it, a drag of its end resizes it', async ({
      page,
    }) => {
      const problems = watchPage(page);
      await show(page);
      const before = await boxOf(contentOf(page));
      const at = { x: Math.round(before.x + before.width / 2), y: Math.round(before.y + 15) };

      await page.mouse.click(at.x, at.y);
      await expect.poll(() => selection(page)).toEqual([TASK]);
      await expect(contentOf(page)).toHaveAttribute('data-state', 'selected');

      const start = await coreCall<{ x: number; width: number }>(page, 'rect');
      await press(page, at, { x: at.x + 90, y: at.y });
      await expect(contentOf(page)).toHaveAttribute('data-state', 'dragging');
      await page.mouse.up();
      await expect(barOf(page)).not.toHaveAttribute('data-dragging');
      await expect
        .poll(async () => (await coreCall<{ x: number }>(page, 'rect')).x)
        .toBeGreaterThan(start.x + 40);

      const moved = await boxOf(contentOf(page));
      const wide = (await coreCall<{ width: number }>(page, 'rect')).width;
      const edge = { x: Math.round(moved.x + moved.width + 2), y: at.y };
      await drag(page, edge, { x: edge.x + 90, y: at.y });
      await expect
        .poll(async () => (await coreCall<{ width: number }>(page, 'rect')).width)
        .toBeGreaterThan(wide + 40);
      await settled(page);
      const { width } = await coreCall<{ width: number }>(page, 'rect');
      expect((await boxOf(contentOf(page))).width).toBeCloseTo(width, 0);
      expect(problems.list).toEqual([]);
    });

    test('a button in the content keeps its press: it clicks, and nothing is selected or moved', async ({
      page,
    }) => {
      await show(page);
      const button = contentOf(page).locator('button');
      const { x } = await coreCall<{ x: number }>(page, 'rect');
      const box = await boxOf(button);
      const at = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
      await page.mouse.click(at.x, at.y);
      await expect(button).toHaveText('1');
      await drag(page, at, { x: at.x + 90, y: at.y });
      await settled(page);
      expect(await selection(page)).toEqual([]);
      expect((await coreCall<{ x: number }>(page, 'rect')).x).toBe(x);
    });

    for (const direction of ['ltr', 'rtl'] as const) {
      test(`the content of a long header cell is held in view (${direction})`, async ({ page }) => {
        await show(page, { direction });
        const scroller = page.locator(`${root} .gantt__scroller`);
        const held = (): Promise<{ text: string; inset: number } | undefined> =>
          scroller.evaluate((element, rtl) => {
            const view = element.getBoundingClientRect();
            const cell = [...element.querySelectorAll('.gantt__header-cell')].find((candidate) => {
              const box = candidate.getBoundingClientRect();
              const content = candidate.querySelector('.custom-cell');
              // The cell the start edge of the view is in, with room for its content.
              return (
                content !== null &&
                (rtl
                  ? box.right > view.right + 10 && box.left < view.right - 200
                  : box.left < view.left - 10 && box.right > view.left + 200)
              );
            });
            if (cell === undefined) return undefined;
            const content = cell.querySelector('.custom-cell')!;
            const box = content.getBoundingClientRect();
            return {
              text: content.textContent,
              inset: rtl ? view.right - box.right : box.left - view.left,
            };
          }, direction === 'rtl');
        const scrollBy = async (px: number): Promise<void> => {
          await scroller.evaluate(
            (element, left) => {
              element.scrollBy({ left, behavior: 'instant' });
            },
            direction === 'rtl' ? -px : px,
          );
          await settled(page);
        };
        let found = await held();
        for (let i = 0; found === undefined && i < 12; i++) {
          await scrollBy(120);
          found = await held();
        }
        expect(found).toBeDefined();
        expect(found!.text).not.toBe('');
        // Within the padding of the label at the edge: it did not scroll away with its cell.
        expect(found!.inset).toBeGreaterThanOrEqual(0);
        expect(found!.inset).toBeLessThan(40);
      });
    }

    test('right to left the content is not mirrored, and its button is at the right', async ({
      page,
    }) => {
      await show(page, { direction: 'rtl' });
      const content = await boxOf(contentOf(page));
      const button = contentOf(page).locator('button');
      const box = await boxOf(button);
      expect(box.x + box.width / 2).toBeGreaterThan(content.x + content.width / 2);
      const scale = await contentOf(page).evaluate((element) => {
        let a = 1;
        for (let node: Element | null = element; node !== null; node = node.parentElement) {
          const { transform } = getComputedStyle(node);
          if (transform !== 'none') a *= new DOMMatrix(transform).a;
        }
        return a;
      });
      expect(scale).toBe(1);
      await button.click();
      await expect(button).toHaveText('1');
    });
  });
}

/**
 * React answers after the chart has drawn: a bar is filled, or given back to the chart (`null`),
 * before the browser paints. A callback at the start of every frame looks at what the last one
 * painted, from the first bar on, through a scroll of the whole plan.
 */
test('React bars: no frame shows an empty bar, at the start or while the chart scrolls', async ({
  page,
}) => {
  const problems = watchPage(page);
  await page.addInitScript(() => {
    const view = window as unknown as PageWindow;
    view.__blank = [];
    view.__frames = 0;
    view.__own = 0;
    const look = (): void => {
      const bars = document.querySelectorAll<SVGGElement>('.gantt__bar');
      if (bars.length > 0) view.__frames!++;
      for (const bar of bars) {
        const own = bar.querySelector('.gantt__bar-track, .gantt__bar-milestone') !== null;
        const custom = bar.querySelector('.custom-bar') !== null;
        if (own === custom) view.__blank!.push(`${bar.dataset.taskId ?? ''} ${String(own)}`);
        const id = bar.dataset.taskId ?? '';
        // A checkpoint is `null`: the chart's own bar, and every other one is React.
        if (own !== id.startsWith('checkpoint')) view.__blank!.push(`${id} kind`);
        if (own) view.__own!++;
      }
      for (const cell of document.querySelectorAll('.gantt__header-label')) {
        if (cell.textContent === '') view.__blank!.push('header');
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/react/?bars=1');
  await expect(page.locator('.stub .chart .custom-bar').first()).toBeAttached();
  await page.locator('.stub .chart .gantt__scroller').evaluate(async (scroller) => {
    for (let i = 0; i < 60; i++) {
      scroller.scrollTop += 60;
      scroller.scrollLeft += 40;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });
  await settled(page);
  const seen = await page.evaluate(() => {
    const { __blank, __frames, __own } = window as unknown as PageWindow;
    return { blank: __blank!, frames: __frames!, own: __own! };
  });
  expect(seen.frames).toBeGreaterThan(50);
  expect(seen.own).toBeGreaterThan(0);
  expect(seen.blank).toEqual([]);
  expect(problems.list).toEqual([]);
});
