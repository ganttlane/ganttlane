import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The context menu of a bar (plan step 7.12, FR-TIP-7) on both renderers, written once: the
 * vanilla chart gets `contextMenu` actions, React draws its own `ReactNode` with
 * `renderContextMenu` (`apps/playground/src/task-list-plan.ts`, `menu=1`). A long press is made of
 * synthetic pointer events in every engine, and of real touch input in Chromium, the only engine a
 * test can send it to.
 */
const RENDERERS = [
  { name: 'vanilla', path: '/task-list/' },
  { name: 'React', path: '/react-task-list/' },
] as const;
type Renderer = (typeof RENDERERS)[number];

const MENU = '.gantt__popover[data-kind="context"]';

async function open(
  page: Page,
  renderer: Renderer,
  params: Readonly<Record<string, string>> = {},
): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const query = new URLSearchParams({ list: '0', menu: '1', barFocus: '1', ...params });
  await page.goto(`${renderer.path}?${query.toString()}`);
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  // React's page sets its hook in an effect, after the commit that draws the bars.
  await page.waitForFunction(() => '__gantt' in window);
  return errors;
}

const bar = (page: Page, id: string): Locator => page.locator(`.gantt__bar[data-task-id="${id}"]`);
const track = (page: Page, id: string): Locator => bar(page, id).locator('.gantt__bar-track');
const menu = (page: Page): Locator => page.locator(MENU);
const item = (page: Page, name: string): Locator => menu(page).getByRole('menuitem', { name });

const centre = async (target: Locator): Promise<{ x: number; y: number }> => {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const chosen = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __chosen?: string[] }).__chosen ?? []);

const focusBar = (page: Page, id: string): Promise<void> =>
  page.evaluate((task) => {
    (window as unknown as { __gantt: { focusBar(id: string): void } }).__gantt.focusBar(task);
  }, id);

async function rightClick(page: Page, target: Locator): Promise<void> {
  const at = await centre(target);
  await page.mouse.click(at.x, at.y, { button: 'right' });
}

/** A finger put on an element and left there, as synthetic pointer events: every engine has them. */
async function rest(target: Locator): Promise<void> {
  const at = await centre(target);
  await target.evaluate((element, point) => {
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        composed: true,
        pointerId: 21,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  }, at);
}

async function lift(page: Page): Promise<void> {
  await page.locator('.gantt__scroller').evaluate((scroller) => {
    scroller.dispatchEvent(
      new PointerEvent('pointerup', { bubbles: true, pointerId: 21, pointerType: 'touch' }),
    );
  });
}

for (const renderer of RENDERERS) {
  test.describe(`context menu (${renderer.name})`, () => {
    test(`FR-TIP-7: a right click opens the menu of the task and selects it (${renderer.name})`, async ({
      page,
    }) => {
      const errors = await open(page, renderer);

      await rightClick(page, track(page, 't1'));

      await expect(menu(page)).toBeVisible();
      await expect(menu(page)).toHaveAttribute('role', 'menu');
      await expect(menu(page)).toHaveAttribute('aria-label', 'Task 1');
      await expect(item(page, 'Open details')).toBeFocused();
      // The page has `selection.onClick`.
      await expect(bar(page, 't1')).toHaveAttribute('data-selected');
      // Within the window.
      const box = (await menu(page).boundingBox())!;
      const viewport = page.viewportSize()!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      expect(errors).toEqual([]);
    });

    test(`FR-TIP-7, FR-SEL-2: where a click does not select, neither does the menu: it outlines the bar while it is open (${renderer.name})`, async ({
      page,
    }) => {
      const errors = await open(page, renderer, { select: '0' });
      const outline = (): Promise<string> =>
        bar(page, 't1').evaluate((element) => getComputedStyle(element).strokeWidth);

      await rightClick(page, track(page, 't1'));
      await expect(menu(page)).toBeVisible();
      await expect(bar(page, 't1')).toHaveAttribute('data-menu-open');
      await expect(bar(page, 't1')).not.toHaveAttribute('data-selected');
      expect(await outline()).toBe('2px');

      await page.keyboard.press('Escape');
      await expect(menu(page)).toHaveCount(0);
      await expect(page.locator('.gantt__bar[data-menu-open]')).toHaveCount(0);
      await expect(page.locator('.gantt__bar[data-selected]')).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test(`FR-TIP-7, FR-A11Y-1: the arrows walk it, a disabled item does nothing, a choice closes it (${renderer.name})`, async ({
      page,
    }) => {
      const errors = await open(page, renderer);
      await focusBar(page, 't2');
      await page.keyboard.press('Shift+F10');
      await expect(item(page, 'Open details')).toBeFocused();

      await page.keyboard.press('ArrowDown');
      await expect(item(page, 'Move later')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(menu(page)).toBeVisible();
      await page.keyboard.press('End');
      await expect(item(page, 'Delete task')).toBeFocused();
      await page.keyboard.press('Home');
      await page.keyboard.press('Enter');

      await expect(menu(page)).toHaveCount(0);
      await expect(bar(page, 't2')).toBeFocused();
      expect(await chosen(page)).toEqual(['open t2']);
      expect(errors).toEqual([]);
    });

    test(`FR-TIP-7: the ContextMenu key opens it too; Escape and Tab leave it (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer);
      await focusBar(page, 't1');

      await page.keyboard.press('ContextMenu');
      await expect(menu(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu(page)).toHaveCount(0);
      await expect(bar(page, 't1')).toBeFocused();

      await page.keyboard.press('ContextMenu');
      await expect(item(page, 'Open details')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(menu(page)).toHaveCount(0);
    });

    test(`FR-TIP-7: a press outside and a scroll close it (${renderer.name})`, async ({ page }) => {
      await open(page, renderer);
      await rightClick(page, track(page, 't1'));
      await expect(menu(page)).toBeVisible();
      await page.mouse.click(2, 2);
      await expect(menu(page)).toHaveCount(0);

      await rightClick(page, track(page, 't1'));
      await expect(menu(page)).toBeVisible();
      await page.locator('.gantt__scroller').evaluate((scroller) => {
        scroller.scrollLeft += 60;
      });
      await expect(menu(page)).toHaveCount(0);
    });

    test(`FR-TIP-7: a long press opens it, and the release does not close or choose (${renderer.name})`, async ({
      page,
    }) => {
      const errors = await open(page, renderer);

      await rest(track(page, 't1'));
      await expect(menu(page)).toBeVisible();
      await lift(page);

      await expect(menu(page)).toHaveAttribute('aria-label', 'Task 1');
      await expect(menu(page)).toBeVisible();
      expect(await chosen(page)).toEqual([]);
      expect(errors).toEqual([]);
    });

    test(`FR-TIP-7: without a menu the browser’s own stays (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, { menu: '0' });
      const prevented = await track(page, 't1').evaluate((element) => {
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        element.dispatchEvent(event);
        return event.defaultPrevented;
      });
      expect(prevented).toBe(false);
      await expect(menu(page)).toHaveCount(0);
    });

    for (const theme of ['light', 'dark']) {
      test(`FR-A11Y-1, FR-A11Y-3: the open menu has no axe violations, ${theme} (${renderer.name})`, async ({
        page,
      }) => {
        await open(page, renderer, { theme });
        await rightClick(page, track(page, 't1'));
        await expect(menu(page)).toBeVisible();

        const results = await new AxeBuilder({ page }).include('.plan').analyze();

        expect(results.violations.map(({ id, nodes }) => [id, nodes[0]?.target])).toEqual([]);
      });
    }
  });
}

test('FR-TIP-7: a menu that is a node of the application’s own takes a real click', async ({
  page,
}) => {
  const errors = await open(page, RENDERERS[0], { menu: '0', menuNode: '1' });
  await rightClick(page, track(page, 't1'));

  await item(page, 'Own action').click();

  await expect(menu(page)).toHaveCount(0);
  expect(await chosen(page)).toEqual(['own t1']);
  expect(errors).toEqual([]);
});

test('FR-THEME-7: in a theme of filled buttons the menu rows can be quiet, and a disabled one keeps its colours', async ({
  page,
}) => {
  const errors = await open(page, RENDERERS[0], { menu: '1' });
  // A theme whose buttons are filled, with menu items set apart from them.
  await page.addStyleTag({
    content: `.gantt {
      --gantt-control-background-color: rgb(194, 254, 11);
      --gantt-control-text-color: rgb(1, 2, 3);
      --gantt-control-hover-background-color: rgb(143, 104, 245);
      --gantt-menu-item-background-color: transparent;
      --gantt-menu-item-text-color: rgb(10, 20, 30);
      --gantt-menu-item-hover-text-color: rgb(40, 50, 60);
    }`,
  });
  await rightClick(page, track(page, 't1'));
  const paint = (name: string): Promise<string[]> =>
    item(page, name).evaluate((button) => {
      const style = getComputedStyle(button);
      return [style.color, style.backgroundColor];
    });
  const quiet = ['rgb(10, 20, 30)', 'rgba(0, 0, 0, 0)'];
  expect(await paint('Open details')).toEqual(quiet);
  expect(await paint('Move later')).toEqual(quiet);

  await item(page, 'Move later').hover({ force: true });
  expect(await paint('Move later')).toEqual(quiet);
  await item(page, 'Open details').hover();
  expect(await paint('Open details')).toEqual(['rgb(40, 50, 60)', 'rgb(143, 104, 245)']);
  expect(errors).toEqual([]);
});

test.describe('context menu by real touch', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'only Chromium can send real touch input from a test',
  );
  test.use({ hasTouch: true });

  const touch = async (page: Page, target: Locator, ms: number): Promise<void> => {
    const cdp = await page.context().newCDPSession(page);
    const at = await centre(target);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };

  for (const [what, target, id] of [
    ['a bar that can be dragged', '.gantt__bar[data-task-id="t1"] .gantt__bar-track', 't1'],
    ['the toggle of a group', '.gantt__bar[data-task-id="t0"] .gantt__toggle', 't0'],
  ] as const) {
    test(`FR-TIP-7: a finger resting on ${what} opens the menu and does nothing else`, async ({
      page,
    }) => {
      const errors = await open(page, RENDERERS[0]);
      // Where the bar is drawn: a selected bar has a wider outline, so not its box on screen.
      const drawn = (): Promise<(string | null)[]> =>
        track(page, 't1').evaluate((element) => [
          element.getAttribute('x'),
          element.getAttribute('width'),
        ]);
      const before = await drawn();

      await touch(page, page.locator(target), 800);

      await expect(menu(page)).toBeVisible();
      await expect(menu(page)).toHaveAttribute('aria-label', id === 't0' ? 'Group 0' : 'Task 1');
      // The group stayed open and no bar moved.
      await expect(bar(page, 't1')).toBeVisible();
      expect(await drawn()).toEqual(before);
      expect(await chosen(page)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

  test('FR-TIP-7: a tap is not a long press', async ({ page }) => {
    await open(page, RENDERERS[0]);
    await touch(page, track(page, 't1'), 50);
    await page.waitForTimeout(600);
    await expect(menu(page)).toHaveCount(0);
  });
});
