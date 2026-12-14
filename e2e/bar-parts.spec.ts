import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The parts of a focused bar (plan step 7.11b, FR-A11Y-1, FR-TIP-8), on both renderers, written
 * once: F2 and the real Tab, the sliders, a new link and the links of a task, the tooltip of a
 * keyboard focus, the focus ring on SVG, and axe over every state they draw, light and dark.
 * The pages are the task list's, with `links=1` (`apps/playground/src/task-list-plan.ts`):
 * `t1 → t2 → t3` and a start-to-start `t2 → t5`.
 */
const RENDERERS = [
  { name: 'vanilla', path: '/task-list/' },
  { name: 'React', path: '/react-task-list/' },
] as const;
type Renderer = (typeof RENDERERS)[number];

/** Collects what the page logs as an error, to be checked at the end of a test. */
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
  const query = new URLSearchParams({
    barFocus: '1',
    edit: '1',
    announce: '1',
    links: '1',
    tasks: '10',
    ...params,
  }).toString();
  await page.goto(`${renderer.path}?${query}`);
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  await page.waitForFunction(() => '__gantt' in window);
  await page.evaluate(() => document.fonts.ready);
  // Something to Tab to after the chart: Firefox keeps the focus where it is at the end of a page.
  await page.evaluate(() => {
    const after = document.createElement('button');
    after.textContent = 'After the chart';
    document.body.append(after);
  });
}

const bar = (page: Page, id: string): Locator => page.locator(`.gantt__bar[data-task-id="${id}"]`);
const part = (page: Page, key: string): Locator => page.locator(`.gantt__part[data-key="${key}"]`);
const live = (page: Page): Locator => page.locator('.gantt__live');
const tooltip = (page: Page): Locator => page.locator('.gantt__popover[data-kind="task"]');
const menu = (page: Page): Locator => page.locator('.gantt__popover[data-kind="link"]');

/** The keyboard focus on the bar of a task: a key first, so that it is `:focus-visible`. */
async function focusBar(page: Page, id: string): Promise<void> {
  await page.keyboard.press('Shift');
  await page.evaluate(
    (task) =>
      (window as unknown as { __gantt: { focusBar(id: string): void } }).__gantt.focusBar(task),
    id,
  );
  await expect(bar(page, id)).toBeFocused();
}

/** The dates and the progress of a task, as the chart has them. */
async function taskOf(page: Page, id: string): Promise<string> {
  return page.evaluate((task) => {
    const { __gantt } = window as unknown as {
      __gantt: { getTask(id: string): { start: Date; end: Date; progress?: number } };
    };
    const { start, end, progress } = __gantt.getTask(task);
    return `${String(start.getDate())}-${String(end.getDate())} ${String(progress)}`;
  }, id);
}

/** The violations axe finds in the chart and its list. */
async function violations(page: Page): Promise<unknown[]> {
  const results = await new AxeBuilder({ page }).include('.plan').analyze();
  return results.violations.map(({ id, nodes }) => ({
    id,
    nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }));
}

for (const renderer of RENDERERS) {
  test.describe(`parts of a bar (${renderer.name})`, () => {
    test('FR-A11Y-1: Tab walks the parts and F2 goes back to the bar', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      await focusBar(page, 't2');
      await page.keyboard.press('F2');
      const order = [
        'start',
        'end',
        'progress',
        'new:end',
        'new:start',
        'link:one',
        'link:two',
        'link:side',
      ];
      for (const [index, key] of order.entries()) {
        if (index > 0) await page.keyboard.press('Tab');
        await expect(part(page, key), key).toBeFocused();
      }
      await page.keyboard.press('Shift+Tab');
      await expect(part(page, 'link:two')).toBeFocused();
      await page.keyboard.press('F2');
      await expect(bar(page, 't2')).toBeFocused();
      await expect(page.locator('.gantt__parts')).toHaveCount(0);

      await page.keyboard.press('e');
      await expect(part(page, 'start')).toBeFocused();
      // The next Tab past the last part leaves the chart's parts, which then close.
      for (let index = 0; index < order.length; index++) await page.keyboard.press('Tab');
      await expect(page.locator('.gantt__parts')).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('FR-A11Y-1, FR-EDIT-9, FR-PROG-3: the sliders edit the task', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      await focusBar(page, 't2');
      await page.keyboard.press('F2');
      expect(await taskOf(page, 't2')).toMatch(/^8-11 /);
      await page.keyboard.press('ArrowRight');
      await expect.poll(() => taskOf(page, 't2')).toMatch(/^9-11 /);
      await expect(part(page, 'start')).toHaveAttribute('aria-valuetext', /Mar 9, 2026/);
      await expect(part(page, 'start')).toBeFocused();
      await expect(live(page)).toContainText('Task 2');

      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowUp');
      await expect.poll(() => taskOf(page, 't2')).toMatch(/^9-12 /);
      await page.keyboard.press('Tab');
      await page.keyboard.press('End');
      await expect.poll(() => taskOf(page, 't2')).toBe('9-12 100');
      await expect(part(page, 'progress')).toHaveAttribute('aria-valuetext', '100% done');
      await page.keyboard.press('Home');
      await expect.poll(() => taskOf(page, 't2')).toBe('9-12 0');
      expect(errors).toEqual([]);
    });

    test('FR-LINK-4: a new link from the keyboard, and Escape that cancels one', async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      await focusBar(page, 't3');
      await page.keyboard.press('F2');
      await part(page, 'new:end').focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowDown');
      await expect(live(page)).toHaveText('Task 4: finish to start');
      await expect(page.locator('.gantt__link-label')).toHaveText('Task 4: finish to start');
      await expect(page.locator('.gantt__link-preview')).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(live(page)).toHaveText('Link cancelled');
      await expect(page.locator('.gantt__link-preview')).toHaveCount(0);
      await expect(part(page, 'new:end')).toBeFocused();

      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(live(page)).toHaveText('Linked: Task 3 → Task 4, finish to start');
      await expect(page.locator('.gantt__link')).toHaveCount(4);
      await expect(part(page, 'new:end')).toBeFocused();
      expect(errors).toEqual([]);
    });

    test('FR-A11Y-1, FR-TIP-8: a link opens its menu, and Delete removes it', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      await focusBar(page, 't2');
      await page.keyboard.press('F2');
      await part(page, 'link:two').focus();
      await page.keyboard.press('Enter');
      await expect(menu(page)).toBeVisible();
      await expect(menu(page).getByRole('menuitem').first()).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(menu(page).getByRole('menuitem').first()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(menu(page)).toHaveCount(0);
      await expect(part(page, 'link:two')).toBeFocused();

      await page.keyboard.press('Delete');
      await expect(page.locator('.gantt__link')).toHaveCount(2);
      await expect(live(page)).toHaveText('Dependency removed');
      await expect(part(page, 'link:side')).toBeFocused();
      expect(errors).toEqual([]);
    });

    test('FR-TIP-8: the keyboard focus opens the tooltip, a click does not keep it', async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      await focusBar(page, 't2');
      await expect(tooltip(page)).toContainText('Task 2');
      await page.keyboard.press('Escape');
      await expect(tooltip(page)).toHaveCount(0);
      await page.keyboard.press('ArrowDown');
      await expect(tooltip(page)).toContainText('Task 3');
      await page.keyboard.press('Tab');
      await expect(tooltip(page)).toHaveCount(0);

      const track = bar(page, 't4').locator('.gantt__bar-track');
      await track.click();
      await page.mouse.move(2, 2);
      await expect(tooltip(page)).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('FR-EDIT-9: the pointer still drags an edge while the parts are open', async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer);
      await focusBar(page, 't4');
      await page.keyboard.press('F2');
      const handle = bar(page, 't4').locator('[data-handle="resize-end"]');
      const box = await handle.boundingBox();
      if (box === null) throw new Error('no handle');
      const before = await taskOf(page, 't4');
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 80, y, { steps: 6 });
      await page.mouse.up();
      await expect.poll(() => taskOf(page, 't4')).not.toBe(before);
      expect(errors).toEqual([]);
    });

    for (const theme of ['light', 'dark'] as const) {
      test(`FR-A11Y-1, FR-A11Y-3: axe on the parts and what they open (${theme})`, async ({
        page,
      }) => {
        await open(page, renderer, { theme });
        await focusBar(page, 't2');
        await expect(tooltip(page)).toBeVisible();
        expect(await violations(page)).toEqual([]);
        await page.keyboard.press('F2');
        await expect(part(page, 'start')).toBeFocused();
        expect(await violations(page)).toEqual([]);

        await part(page, 'new:end').focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('ArrowDown');
        await expect(page.locator('.gantt__link-label')).toBeVisible();
        expect(await violations(page)).toEqual([]);
        await page.keyboard.press('Escape');

        await part(page, 'link:two').focus();
        await page.keyboard.press('Enter');
        await expect(menu(page)).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });
    }

    test('FR-A11Y-1: the focused part has the focus ring, in the style of the token', async ({
      page,
    }) => {
      await open(page, renderer);
      await page.addStyleTag({ content: '.gantt { --gantt-focus-ring-style: dashed; }' });
      await focusBar(page, 't2');
      await page.keyboard.press('F2');
      const ring = (locator: Locator): Promise<string[]> =>
        locator.evaluate((node) => {
          const { outlineStyle, fill, stroke } = getComputedStyle(node);
          return [outlineStyle, fill === stroke ? 'filled' : 'open'];
        });
      expect(await ring(part(page, 'start'))).toEqual(['dashed', 'filled']);
      expect(await ring(part(page, 'end'))).toEqual(['none', 'open']);
      for (let index = 0; index < 3; index++) await page.keyboard.press('Tab');
      expect(await ring(part(page, 'new:end'))).toEqual(['dashed', 'filled']);
    });
  });
}
