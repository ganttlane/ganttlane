import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

import { watchPage } from './edit-harness';

/**
 * Bar labels that do not fit their bars (FR-BAR-1, FR-BAR-5) in real browsers: what only layout
 * and hit testing can say. A label beside its bar takes the pointer as the bar does, to hover and
 * to click, never to drag; and a custom label, vanilla or React, is placed by the width the
 * browser gives it, read after it is drawn.
 *
 * The plan is the playground's sample project; `group-2` is "Design", a bar that may be moved.
 */

const TASK = 'group-2';
/** The margins of a label inside its bar. */
const PADS = 10;
/** The resize zone of a bar, which the toggle of a group stands past. */
const ZONE = 8;

interface PageWindow {
  __ganttPlayground?: {
    core(): CoreHandle | undefined;
    gantt(): { setOptions(options: object): void } | undefined;
  };
  __ganttReact?: CoreHandle & { core: { zoomTo(pxPerDay: number): void } };
  __errors?: string[];
  __presses?: number;
}
interface CoreHandle {
  getBarRect(id: string): { x: number; width: number } | undefined;
  getSnapshot(): { selection: { tasks: readonly string[] } };
}

/**
 * Collects what the page reports, the `ResizeObserver` loop warning included: it is an `error`
 * event of the window, which is neither an uncaught exception nor a console message everywhere.
 */
async function watch(page: Page): Promise<() => Promise<readonly string[]>> {
  const problems = watchPage(page);
  await page.addInitScript(() => {
    const view = window as unknown as PageWindow;
    view.__errors = [];
    window.addEventListener('error', (event) => view.__errors!.push(event.message));
  });
  return async () => [
    ...problems.list,
    ...(await page.evaluate(() => (window as unknown as PageWindow).__errors ?? [])),
  ];
}

async function open(page: Page, display: object): Promise<void> {
  const query = new URLSearchParams({
    display: JSON.stringify(display),
    now: '2026-03-26',
    scroll: 'first-task',
  });
  await page.goto(`/vanilla/?${query.toString()}`);
  await page.locator('#gantt').scrollIntoViewIfNeeded();
  await expect(page.locator(`#gantt .gantt__bar[data-task-id="${TASK}"]`)).toBeVisible();
  await reveal(page, TASK);
}

/**
 * Scrolls a task's row to the middle of the chart, its bar near the start, so that all of the
 * label, which may end well past the bar, is in view.
 */
async function reveal(page: Page, id: string): Promise<void> {
  await page.locator(`#gantt .gantt__bar[data-task-id="${id}"]`).evaluate(async (bar) => {
    const scroller = bar.closest('.gantt__scroller')!;
    const view = scroller.getBoundingClientRect();
    const track = bar.querySelector('.gantt__bar-track')!.getBoundingClientRect();
    scroller.scrollBy({
      left: track.left - view.left - 100,
      top: track.top - view.top - view.height / 2,
      behavior: 'instant',
    });
    for (let frame = 0; frame < 2; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });
}

const barOf = (page: Page, id: string = TASK): Locator =>
  page.locator(`#gantt .gantt__bar[data-task-id="${id}"]`);
const labelOf = (page: Page, id: string = TASK): Locator =>
  barOf(page, id).locator('.gantt__bar-label');
const tooltip = (page: Page): Locator => page.locator('#gantt .gantt__popover[data-kind="task"]');

const barRect = (page: Page): Promise<{ x: number; width: number }> =>
  page.evaluate((id) => {
    const { x, width } = (window as unknown as PageWindow)
      .__ganttPlayground!.core()!
      .getBarRect(id)!;
    return { x, width };
  }, TASK);

const selected = (page: Page): Promise<readonly string[]> =>
  page.evaluate(
    () =>
      (window as unknown as PageWindow).__ganttPlayground!.core()!.getSnapshot().selection.tasks,
  );

/** A point near the far end of what a label shows, and one in its middle. */
async function points(label: Locator): Promise<Record<'far' | 'middle', [number, number]>> {
  // Asked of the page: WebKit gives Playwright a wrong box for SVG text in a scrolled container.
  const box = await label.evaluate(
    (element) => element.getBoundingClientRect().toJSON() as DOMRect,
  );
  const y = box.y + box.height / 2;
  return { far: [box.x + box.width - 3, y], middle: [box.x + box.width / 2, y] };
}

/** The classes of what the pointer meets at a point. */
const under = (page: Page, [x, y]: [number, number]): Promise<string> =>
  page.evaluate(
    ([px, py]) => {
      const hit = document.elementFromPoint(px!, py!);
      return hit?.closest('.gantt__bar-label')?.getAttribute('class') ?? '';
    },
    [x, y],
  );

/**
 * Whether every label the chart draws in `root` sits where its own width says: inside its bar if
 * it fits there, else beside it. Returns the ones that do not, and how many there are of each.
 */
const misplaced = (
  page: Page,
  root: string,
  content: string,
): Promise<{ wrong: string[]; inside: number; outside: number }> =>
  page.evaluate(
    ({ root: chart, content: selector, pads, zone }) => {
      const wrong: string[] = [];
      const counts = { inside: 0, outside: 0 };
      for (const bar of document.querySelectorAll(`${chart} .gantt__bar`)) {
        const track = bar.querySelector('.gantt__bar-track');
        const label = bar.querySelector('.gantt__bar-label');
        const node = label?.querySelector(selector);
        if (!track || !label || !node) continue;
        // A toggle inside the bar (a group) takes the start of it, past the resize zone, wherever
        // it is held while the start is scrolled out: the label has the rest.
        const toggle = bar.querySelector('.gantt__toggle[data-placement="inside"]');
        const taken = toggle === null ? 0 : zone + 22;
        const room = Number(track.getAttribute('width')) - taken;
        const width = (node as HTMLElement).offsetWidth;
        const where = label.getAttribute('data-placement') as 'inside' | 'outside';
        counts[where] += 1;
        // A rounded pixel either way is no mistake.
        if (where === 'inside' ? width > room - pads + 1 : width < room - pads - 1) {
          wrong.push(`${bar.getAttribute('data-task-id')!}: ${width} ${where} ${room}`);
        }
      }
      return { wrong, ...counts };
    },
    { root, content, pads: PADS, zone: ZONE },
  );

/** How many writes the labels of a chart get in a quarter of a second at rest. */
const writes = (page: Page, root: string): Promise<number> =>
  page.evaluate(async (chart) => {
    let count = 0;
    const observer = new MutationObserver((records) => {
      count += records.length;
    });
    observer.observe(document.querySelector(`${chart} .gantt__bars`)!, {
      subtree: true,
      attributes: true,
      childList: true,
      characterData: true,
    });
    await new Promise((resolve) => setTimeout(resolve, 250));
    observer.disconnect();
    return count;
  }, root);

test.describe('a label beside its bar takes the pointer', () => {
  test('FR-BAR-1: hovering it, to its far end, opens the tooltip of the task', async ({ page }) => {
    const problems = await watch(page);
    await open(page, { barLabel: 'outside' });
    const { far } = await points(labelOf(page));
    expect(await under(page, far)).toBe('gantt__bar-label');

    await page.mouse.move(...far);

    await expect(tooltip(page)).toBeVisible();
    await expect(tooltip(page)).toContainText('Design');
    await expect(barOf(page)).toHaveAttribute('data-hovered', '');
    await expect(labelOf(page)).toHaveCSS('cursor', 'pointer');
    expect(await problems()).toEqual([]);
  });

  test('FR-BAR-1: a click on it selects the task, and opens a tooltip that opens by click', async ({
    page,
  }) => {
    await open(page, { barLabel: 'outside' });
    await page.evaluate(() => {
      (window as unknown as PageWindow)
        .__ganttPlayground!.gantt()!
        .setOptions({ selection: { onClick: true }, tooltip: { trigger: 'click' } });
    });

    await page.mouse.click(...(await points(labelOf(page))).middle);

    await expect(barOf(page)).toHaveAttribute('data-selected', '');
    expect(await selected(page)).toEqual([TASK]);
    await expect(tooltip(page)).toBeVisible();
  });

  test('FR-BAR-1: no drag starts from it: nothing moves, and no link', async ({ page }) => {
    const problems = await watch(page);
    await open(page, { barLabel: 'outside' });
    await expect(barOf(page)).toHaveAttribute('data-movable', '');
    const before = await barRect(page);
    const [x, y] = (await points(labelOf(page))).middle;
    // The press lands on the label, so that "nothing moved" says something.
    expect(await under(page, [x, y])).toBe('gantt__bar-label');

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y, { steps: 6 });
    await page.mouse.move(x + 120, y + 40, { steps: 6 });
    // Two frames: a drag that did start would be drawn by now.
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    await expect(barOf(page)).not.toHaveAttribute('data-dragging', '');
    await expect(page.locator('#gantt .gantt__link-preview')).toHaveCount(0);
    await page.mouse.up();

    expect(await barRect(page)).toEqual(before);
    expect(await problems()).toEqual([]);
  });

  test('FR-BAR-5: a button in a custom label keeps its press', async ({ page }) => {
    await open(page, { barLabel: 'outside' });
    await page.evaluate(() => {
      const view = window as unknown as PageWindow;
      view.__presses = 0;
      view.__ganttPlayground!.gantt()!.setOptions({
        // A click on the bar would select it, so that the press that reached the label would show.
        selection: { onClick: true },
        display: {
          renderBarLabel: () => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Open';
            button.addEventListener('click', () => {
              view.__presses! += 1;
            });
            return button;
          },
        },
      });
    });

    await labelOf(page).locator('button').click();

    expect(await page.evaluate(() => (window as unknown as PageWindow).__presses)).toBe(1);
    expect(await selected(page)).toEqual([]);
  });
});

test.describe('a custom label is placed by its width', () => {
  test('FR-BAR-5: a vanilla node, drawn at once or later, goes where it fits', async ({ page }) => {
    const problems = await watch(page);
    await open(page, {});

    await page.evaluate(() => {
      (window as unknown as PageWindow).__ganttPlayground!.gantt()!.setOptions({
        display: {
          // Every other task: a node with its content, and one that gets it later.
          renderBarLabel: ({ name }: { name: string }) => {
            const node = document.createElement('span');
            const fill = (): void => {
              // A box the text says nothing about, as an avatar is.
              const dot = document.createElement('i');
              dot.style.cssText = 'display:inline-block;width:40px;height:8px';
              node.append(dot, name);
            };
            if (name.length % 2 === 0) {
              fill();
              return node;
            }
            const timer = setTimeout(fill, 50);
            return { node, dispose: () => clearTimeout(timer) };
          },
        },
      });
    });

    await expect
      .poll(() => misplaced(page, '#gantt', '.gantt__bar-label-content > span'))
      .toMatchObject({ wrong: [] });
    await expect
      .poll(
        async () => (await misplaced(page, '#gantt', '.gantt__bar-label-content > span')).outside,
      )
      .toBeGreaterThan(0);
    const counts = await misplaced(page, '#gantt', '.gantt__bar-label-content > span');
    expect(counts.inside).toBeGreaterThan(0);
    await expect.poll(() => writes(page, '#gantt')).toBe(0);

    // All of an outside label takes the pointer, to its far end.
    const id = await page
      .locator('#gantt .gantt__bar:has(.gantt__bar-label[data-placement="outside"] span)')
      .first()
      .getAttribute('data-task-id');
    await reveal(page, id!);
    const { far } = await points(labelOf(page, id!).locator('.gantt__bar-label-content > span'));
    expect(await under(page, far)).toBe('gantt__bar-label');
    expect(await problems()).toEqual([]);
  });

  test('FR-BAR-1: a React element that does not fit lands beside its bar, and stays', async ({
    page,
  }) => {
    const problems = await watch(page);
    await page.goto('/react/?slots=1&labels=auto');
    const chart = '.stub .chart';
    const check = (): Promise<{ wrong: string[]; inside: number; outside: number }> =>
      misplaced(page, chart, '.react-label');
    await expect(page.locator(`${chart} .react-label`).first()).toBeVisible();

    await expect.poll(async () => (await check()).wrong).toEqual([]);
    await expect.poll(async () => (await check()).outside).toBeGreaterThan(0);
    expect((await check()).inside).toBeGreaterThan(0);
    await expect.poll(() => writes(page, chart)).toBe(0);

    // Zoomed out, more of them stop fitting; scrolled down, new ones are drawn.
    await page.evaluate(() => {
      (window as unknown as PageWindow).__ganttReact!.core.zoomTo(6);
    });
    await expect.poll(async () => (await check()).wrong).toEqual([]);
    await page.locator(`${chart} .gantt__scroller`).evaluate((scroller) => {
      scroller.scrollTop = scroller.scrollHeight;
    });
    await expect.poll(async () => (await check()).wrong).toEqual([]);
    await expect.poll(() => writes(page, chart)).toBe(0);

    // The React page opens its tooltip by a click: one on the label does it. The page is scrolled
    // to the chart first: the focus the click gives the chart would scroll it, which closes a
    // tooltip.
    const scroller = page.locator(`${chart} .gantt__scroller`);
    await scroller.evaluate((element) => {
      element.scrollTop = 0;
    });
    await scroller.scrollIntoViewIfNeeded();
    await page
      .locator(`${chart} .gantt__bar-label[data-placement="outside"] .react-label`)
      .first()
      .click();
    await expect(page.locator(`${chart} .gantt__popover[data-kind="task"]`)).toBeVisible();
    expect(await problems()).toEqual([]);
  });

  test('FR-BAR-5: a React string is the chart’s own text, placed by its width', async ({
    page,
  }) => {
    const problems = await watch(page);
    await page.goto('/react/?slots=1&labels=text');
    const chart = page.locator('.stub .chart');

    await expect(chart.locator('text.gantt__bar-label').first()).toContainText('★');
    await expect(chart.locator('foreignObject.gantt__bar-label')).toHaveCount(0);
    await page.evaluate(() => {
      (window as unknown as PageWindow).__ganttReact!.core.zoomTo(6);
    });
    await expect(
      chart.locator('text.gantt__bar-label[data-placement="outside"]').first(),
    ).toBeVisible();
    expect(await problems()).toEqual([]);
  });
});
