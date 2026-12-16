import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The home page of the built site (`apps/site/src/components/home/`): its live charts, what their
 * controls do, the way they hold the scroll of the page, its links, and what axe finds on it.
 */

/** A block of the page, scrolled to and with its chart drawn. */
async function block(page: Page, name: string): Promise<Locator> {
  const host = page.locator(`[data-home-chart="${name}"]`);
  await host.scrollIntoViewIfNeeded();
  await expect(host).toHaveAttribute('data-ready');
  await expect(host.locator('.gantt__bar').first()).toBeVisible();
  return host;
}

const part = (host: Locator, name: string): Locator => host.locator(`[data-part="${name}"]`);
const bar = (host: Locator, id: string): Locator =>
  host.locator(`.gantt__bar[data-task-id="${id}"]`);

async function boxOf(element: Locator): Promise<{ x: number; y: number; w: number; h: number }> {
  const box = await element.boundingBox();
  if (!box) throw new Error('The element has no box.');
  return { x: Math.round(box.x), y: box.y, w: Math.round(box.width), h: box.height };
}

async function drag(page: Page, element: Locator, by: number): Promise<void> {
  const { x, y, w, h } = await boxOf(element);
  await page.mouse.move(x + w / 2, y + h / 2);
  await page.mouse.down();
  await page.mouse.move(x + w / 2 + by / 2, y + h / 2, { steps: 4 });
  await page.mouse.move(x + w / 2 + by, y + h / 2, { steps: 4 });
  await page.mouse.up();
}

/** A week of the first chart, in px. */
const WEEK = 98;

test('NFR-DX-1: a drag in the first chart moves what follows, and the panel lists the change set', async ({
  page,
}) => {
  await page.goto('');
  const plan = await block(page, 'office');
  const before = (await boxOf(bar(plan, 'opening'))).x;

  await drag(page, bar(plan, 'walls'), WEEK);

  await expect(part(plan, 'title')).toHaveText('Moved, 6 tasks');
  const rows = part(plan, 'list').getByRole('listitem');
  await expect(rows).toHaveCount(6);
  await expect(rows.first()).toContainText('Walls');
  await expect(rows.first().locator('ins')).toHaveText('Mar 25 – 31');
  await expect(rows.nth(1)).toContainText('follows Walls');
  await expect.poll(async () => (await boxOf(bar(plan, 'opening'))).x).toBe(before + WEEK);

  await part(plan, 'undo').click();
  await expect(part(plan, 'title')).toHaveText('Undone, 6 tasks');
  await expect(part(plan, 'undo')).toBeDisabled();
  await expect.poll(async () => (await boxOf(bar(plan, 'opening'))).x).toBe(before);
});

test('NFR-DX-1: with "Ask me" on, the first chart waits for Accept or Refuse, by keyboard too', async ({
  page,
}) => {
  await page.goto('');
  const plan = await block(page, 'office');
  const changes = part(plan, 'changes');
  const before = (await boxOf(bar(plan, 'walls'))).x;
  await plan.getByLabel('Ask me before each change').check();

  await plan.getByRole('button', { name: 'Delay Walls by a week' }).focus();
  await page.keyboard.press('Enter');
  await expect(changes).toHaveAttribute('data-state', 'pending');
  await expect(part(plan, 'source')).toHaveText('onBeforeTaskChange');
  // The button is gone: the focus is on what it did, and the answers are the next stops.
  await expect(part(plan, 'title')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(part(plan, 'accept')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(part(plan, 'title')).toHaveText('Refused, nothing changed');
  await expect(part(plan, 'title')).toBeFocused();
  await expect.poll(async () => (await boxOf(bar(plan, 'walls'))).x).toBe(before);

  await drag(page, bar(plan, 'walls'), WEEK);
  await expect(changes).toHaveAttribute('data-state', 'pending');
  await part(plan, 'accept').click();
  await expect(changes).toHaveAttribute('data-state', 'done');
  await expect.poll(async () => (await boxOf(bar(plan, 'walls'))).x).toBe(before + WEEK);
});

test('FR-UI-5: the toolbar of the first chart has the look of the buttons of the page', async ({
  page,
}) => {
  await page.goto('');
  const plan = await block(page, 'office');
  const look = (element: Locator): Promise<readonly string[]> =>
    element.evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.borderTopColor, style.borderRadius, style.backgroundColor, style.color];
    });
  const own = part(plan, 'nudge');
  const controls = plan.getByRole('toolbar').locator('[data-item]');
  await expect(controls).toHaveCount(5);
  const expected = await look(own);
  for (const control of await controls.all()) expect(await look(control)).toEqual(expected);

  // In one row, and the arrow of the select is there under the pointer as well.
  const tops = await controls.evaluateAll((nodes) =>
    nodes.map((node) => Math.round(node.getBoundingClientRect().top)),
  );
  expect(new Set(tops).size).toBe(1);
  const select = plan.getByRole('combobox');
  await expect(select).toHaveCSS('background-image', /^url\(/);
  await select.hover();
  await expect(select).not.toHaveCSS('background-color', expected[2] ?? '');
  await expect(select).toHaveCSS('background-image', /^url\(/);

  await select.selectOption('month');
  await expect(select).toHaveValue('month');
});

test('NFR-DX-1: the days off of the calendar block make its tasks longer', async ({ page }) => {
  await page.goto('');
  const calendar = await block(page, 'calendar');
  const width = async (): Promise<number> => (await boxOf(bar(calendar, 'a'))).w;
  const day = 30;
  // Five working days from a Thursday, with a weekend in the way.
  await expect.poll(width).toBeGreaterThan(7 * day - 4);
  const start = await width();

  await calendar.getByLabel('Fridays').check();
  await expect.poll(width).toBe(start + day);
  await calendar.getByLabel('Fridays').uncheck();
  await calendar.getByLabel('Weekends').uncheck();
  await expect.poll(width).toBe(start - 2 * day);
});

test('NFR-DX-1: a drag of Write takes the tasks of all four link types with it', async ({
  page,
}) => {
  await page.goto('');
  const links = await block(page, 'links');
  const ids = ['plan', 'write', 'draw', 'edit', 'print'];
  const lefts = async (): Promise<number[]> =>
    Promise.all(ids.map(async (id) => (await boxOf(bar(links, id))).x));
  const before = await lefts();

  await drag(page, bar(links, 'write'), 64);

  await expect.poll(lefts).toEqual(before.map((left) => left + 64));
});

test('NFR-DX-1: the large chart draws a few bars, and lets the wheel through until it is pressed', async ({
  page,
}) => {
  await page.goto('');
  const large = await block(page, 'large');
  const chart = part(large, 'chart');
  const scroller = large.locator('.gantt__scroller');
  const inside = (): Promise<number> => scroller.evaluate((element) => element.scrollTop);
  await expect(part(large, 'drawn')).toHaveText(/^\d{1,2}$/);

  await chart.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  await chart.hover();
  const pageTop = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(pageTop);
  expect(await inside()).toBe(0);

  await chart.click({ position: { x: 600, y: 300 } });
  await page.mouse.wheel(0, 120);
  await expect.poll(inside).toBeGreaterThan(0);

  // At once, with no animation over the rows between: two frames after the press it is there.
  const left = await large.getByRole('button', { name: 'End' }).evaluate(async (button) => {
    const element = button.closest('section')?.querySelector('.gantt__scroller');
    if (!(button instanceof HTMLElement) || !element) return Number.NaN;
    button.click();
    for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
    return element.scrollHeight - element.clientHeight - element.scrollTop;
  });
  expect(left).toBeLessThan(2);
  await expect(bar(large, 't10000')).toBeVisible();
  await expect(part(large, 'drawn')).toHaveText(/^\d{1,2}$/);
});

test('NFR-DX-1: the themes change the look of the last chart, and the charts follow the site', async ({
  page,
}) => {
  await page.goto('');
  const themes = await block(page, 'themes');
  const fill = (): Promise<string> =>
    bar(themes, 'call').evaluate((element) => {
      const { borderRadius, fontFamily } = getComputedStyle(element);
      return `${borderRadius} ${fontFamily}`;
    });
  const looks = new Set<string>();
  for (const name of ['Default', 'Planner', 'Native', 'Signal']) {
    await themes.getByRole('radio', { name }).check();
    await expect(part(themes, 'plan')).toHaveClass(`plan theme-${name.toLowerCase()}`);
    looks.add(await fill());
  }
  expect(looks.size).toBeGreaterThan(2);

  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'dark';
  });
  await expect(themes.locator('.gantt').first()).toHaveAttribute('data-theme', 'dark');
});

test('NFR-DX-1: every link of the home page leads to a page, and to a heading of it', async ({
  page,
}) => {
  await page.goto('');
  const hrefs = await page
    .locator('main a[href]')
    .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
  const own = [...new Set(hrefs)].filter((href) => new URL(href).hostname === 'localhost');
  expect(own.length).toBeGreaterThan(20);

  const broken: string[] = [];
  for (const href of own) {
    const { hash, origin, pathname } = new URL(href);
    const response = await page.request.get(origin + pathname);
    const html = await response.text();
    if (!response.ok() || (hash !== '' && !html.includes(`id="${hash.slice(1)}"`))) {
      broken.push(href);
    }
  }
  expect(broken).toEqual([]);
});

for (const theme of ['light', 'dark'] as const) {
  for (const width of [1280, 375]) {
    test(`FR-A11Y-3: axe finds nothing on the home page, ${theme}, ${String(width)} px wide`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await page.addInitScript((value) => {
        localStorage.setItem('starlight-theme', value);
      }, theme);
      await page.setViewportSize({ width, height: 800 });
      await page.goto('');
      for (const name of ['office', 'calendar', 'links', 'large', 'themes']) {
        await block(page, name);
      }
      // The panel with a change set in it.
      await page.getByRole('button', { name: 'Delay Walls by a week' }).click();
      await expect(page.locator('[data-part="title"]')).toHaveText('Moved by code, 6 tasks');

      const { violations } = await new AxeBuilder({ page }).include('main').analyze();

      expect(
        violations.map(({ id, nodes }) => ({
          id,
          nodes: nodes.map(({ target, any }) => [target.join(' '), any[0]?.message]),
        })),
      ).toEqual([]);
      const wider = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(wider).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
}
