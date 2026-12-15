import { expect, type Locator, type Page, test } from '@playwright/test';

/**
 * The chevron on the bar of a group (plan step 7.16, FR-ROW-8), on both renderers, written once:
 * `/task-list/` is `createGantt` with `createTaskList`, `/react-task-list/` is `<Gantt>` with
 * `<TaskList>`. What is checked is what a browser alone can say: that a real press on the chevron
 * opens and shuts the group and does nothing else (no selection, no tooltip), that the keys on a
 * focused bar do the same, that the list beside the chart follows, and that the toggled row stays
 * where it is on screen, in both heights. The page's plan is in `apps/playground/src/task-list-plan.ts`:
 * `t0`, `t10`, … are groups of nine tasks each, 3 days apart, 40 px a day.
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
  await page.goto(`${renderer.path}?${new URLSearchParams(params).toString()}`);
  await expect(page.locator('.gantt__bar').first()).toBeVisible();
  await expect(page.locator('.gantt-task-list__row').first()).toBeVisible();
  // React's page sets its hook in an effect, after the commit that draws the bars.
  await page.waitForFunction(() => '__gantt' in window);
  await page.evaluate(() => document.fonts.ready);
}

const bar = (page: Page, id: string): Locator => page.locator(`.gantt__bar[data-task-id="${id}"]`);
const toggle = (page: Page, id: string): Locator => bar(page, id).locator('.gantt__toggle');
const listRow = (page: Page, id: string): Locator =>
  page.locator(`.gantt-task-list__row[data-task-id="${id}"]`);
const tooltip = (page: Page): Locator => page.locator('.gantt__popover[data-kind="task"]');

interface Point {
  readonly x: number;
  readonly y: number;
}

/** The middle of the hit area of a toggle, asked of the page: engines differ on SVG boxes. */
const toggleAt = (page: Page, id: string): Promise<Point> =>
  page.evaluate((task) => {
    const hit = document
      .querySelector(`.gantt__bar[data-task-id="${task}"] .gantt__toggle-hit`)!
      .getBoundingClientRect();
    return { x: hit.x + hit.width / 2, y: hit.y + hit.height / 2 };
  }, id);

/** The box that scrolls the rows: the chart's own scroller, or the plan's box in `auto` height. */
const box = (page: Page, height: 'fixed' | 'auto'): Locator =>
  page.locator(height === 'auto' ? '.plan' : '.gantt__scroller');

/** Where the track of a bar is on the screen. */
const trackTop = (page: Page, id: string): Promise<number> =>
  page.evaluate(
    (task) =>
      document
        .querySelector(`.gantt__bar[data-task-id="${task}"] .gantt__bar-track`)!
        .getBoundingClientRect().top,
    id,
  );

/** Scrolls the rows to `top` and the timeline to `left` (px), and waits for the frame that draws them. */
async function scrollTo(
  page: Page,
  height: 'fixed' | 'auto',
  top: number,
  left: number,
): Promise<void> {
  await page.locator('.gantt__scroller').evaluate((element, at) => {
    element.scrollTo({ left: at, behavior: 'instant' });
  }, left);
  await box(page, height).evaluate((element, at) => {
    element.scrollTo({ top: at, behavior: 'instant' });
  }, top);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

for (const renderer of RENDERERS) {
  test.describe(`the toggle of a group (${renderer.name})`, () => {
    test(`FR-ROW-8: a press on it shuts the group and opens it again, selecting nothing and opening no tooltip (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { barFocus: '1' });
      await expect(toggle(page, 't0')).toBeVisible();
      await expect(toggle(page, 't1')).toHaveCount(0);
      await expect(bar(page, 't1')).toBeVisible();
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'true');
      await expect(listRow(page, 't0')).toHaveAttribute('aria-expanded', 'true');
      await expect(toggle(page, 't0')).toHaveAttribute('data-open', /.*/);

      const at = await toggleAt(page, 't0');
      await page.mouse.move(at.x, at.y);
      // The tooltip of a hovered bar opens after its delay: none for the toggle.
      await page.waitForTimeout(450);
      await expect(tooltip(page)).toHaveCount(0);
      await expect(toggle(page, 't0').locator('.gantt__toggle-hit')).toHaveCSS('cursor', 'pointer');
      await page.mouse.down();
      await page.mouse.up();

      await expect(bar(page, 't1')).toHaveCount(0);
      await expect(listRow(page, 't1')).toHaveCount(0);
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'false');
      await expect(listRow(page, 't0')).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle(page, 't0')).not.toHaveAttribute('data-open', /.*/);
      await expect(bar(page, 't0')).not.toHaveAttribute('data-selected', /.*/);
      await expect(listRow(page, 't0')).not.toHaveAttribute('aria-selected', 'true');
      await page.waitForTimeout(450);
      await expect(tooltip(page)).toHaveCount(0);

      // Where the pointer is on the bar itself, the tooltip does open: the wait above was fair.
      const body = await page.evaluate(() => {
        const track = document
          .querySelector('.gantt__bar[data-task-id="t0"] .gantt__bar-track')!
          .getBoundingClientRect();
        return { x: track.x + track.width * 0.6, y: track.y + track.height / 2 };
      });
      await page.mouse.move(body.x, body.y);
      await expect(tooltip(page)).toBeVisible();

      const again = await toggleAt(page, 't0');
      await page.mouse.click(again.x, again.y);
      await expect(bar(page, 't1')).toBeVisible();
      await expect(listRow(page, 't1')).toBeVisible();
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'true');
      await expect(bar(page, 't0')).not.toHaveAttribute('data-selected', /.*/);
      expect(errors).toEqual([]);
    });

    test(`FR-ROW-8: a press on the toggle of a list row and one on the chart's toggle are one state (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, { barFocus: '1' });
      await listRow(page, 't0').locator('[data-toggle]').click();
      await expect(bar(page, 't1')).toHaveCount(0);
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'false');
      const at = await toggleAt(page, 't0');
      await page.mouse.click(at.x, at.y);
      await expect(bar(page, 't1')).toBeVisible();
      await expect(listRow(page, 't0')).toHaveAttribute('aria-expanded', 'true');
    });

    test(`FR-ROW-8: the keys on the focused bar of a group shut and open it, and leave a task alone (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { barFocus: '1' });
      await bar(page, 't0').focus();

      await page.keyboard.press('-');
      await expect(bar(page, 't1')).toHaveCount(0);
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'false');
      await expect(listRow(page, 't1')).toHaveCount(0);
      // The focus stays on the bar, and the keys go on working from there.
      await expect(bar(page, 't0')).toBeFocused();
      await page.keyboard.press('+');
      await expect(bar(page, 't1')).toBeVisible();
      await page.keyboard.press('ArrowLeft');
      await expect(bar(page, 't1')).toHaveCount(0);
      await page.keyboard.press('ArrowRight');
      await expect(bar(page, 't1')).toBeVisible();

      // A task without children: the keys do nothing, and it has no `aria-expanded`.
      await page.keyboard.press('ArrowDown');
      await expect(bar(page, 't1')).toBeFocused();
      await expect(bar(page, 't1')).not.toHaveAttribute('aria-expanded', /.*/);
      await page.keyboard.press('-');
      await expect(bar(page, 't1')).toBeVisible();
      await expect(bar(page, 't2')).toBeVisible();
      expect(errors).toEqual([]);
    });

    test(`FR-ROW-8, FR-EDIT-9: with keyboard.edit the arrows never toggle, and + and - still do (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, { barFocus: '1', edit: '1' });
      await bar(page, 't0').focus();

      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowRight');
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'true');
      await expect(bar(page, 't1')).toBeVisible();

      await page.keyboard.press('-');
      await expect(bar(page, 't1')).toHaveCount(0);
      await page.keyboard.press('ArrowLeft');
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'false');
      await page.keyboard.press('+');
      await expect(bar(page, 't1')).toBeVisible();
    });

    for (const height of ['fixed', 'auto'] as const) {
      test(`FR-ROW-8: the row that is toggled stays where it is on the screen, as do the rows above it, in ${height} height (${renderer.name})`, async ({
        page,
      }) => {
        const errors = watchErrors(page);
        await open(page, renderer, { height });
        // t20 is the 21st row (36 px each); its bar starts on day 60, 2400 px in.
        await scrollTo(page, height, 600, 2300);
        await expect(bar(page, 't20')).toBeVisible();
        await expect(toggle(page, 't20')).toBeVisible();
        const top = await trackTop(page, 't20');
        const above = await trackTop(page, 't19');
        const scrolled = await box(page, height).evaluate((element) => element.scrollTop);

        const at = await toggleAt(page, 't20');
        await page.mouse.click(at.x, at.y);
        await expect(bar(page, 't21')).toHaveCount(0);

        expect(Math.abs((await trackTop(page, 't20')) - top)).toBeLessThanOrEqual(1);
        expect(Math.abs((await trackTop(page, 't19')) - above)).toBeLessThanOrEqual(1);
        expect(await box(page, height).evaluate((element) => element.scrollTop)).toBe(scrolled);

        const again = await toggleAt(page, 't20');
        await page.mouse.click(again.x, again.y);
        await expect(bar(page, 't21')).toBeVisible();
        expect(Math.abs((await trackTop(page, 't20')) - top)).toBeLessThanOrEqual(1);
        expect(errors).toEqual([]);
      });
    }

    test(`FR-ROW-8: shutting the last group, which the browser has to scroll back for, keeps it in view (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, {});
      // The end of the rows, with the bar of t50 (day 150, 6000 px in) in view.
      await scrollTo(page, 'fixed', 100_000, 5900);
      await expect(toggle(page, 't50')).toBeVisible();
      const at = await toggleAt(page, 't50');
      await page.mouse.click(at.x, at.y);
      await expect(bar(page, 't51')).toHaveCount(0);
      await expect(bar(page, 't50')).toBeVisible();
      const inView = await page.evaluate(() => {
        const track = document
          .querySelector('.gantt__bar[data-task-id="t50"] .gantt__bar-track')!
          .getBoundingClientRect();
        const view = document.querySelector('.gantt__scroller')!.getBoundingClientRect();
        return track.top >= view.top && track.bottom <= view.bottom;
      });
      expect(inView).toBe(true);
    });

    test(`FR-ROW-8: while the start of its bar is out of view the toggle is held at the edge, and works (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, {});
      // t20 starts at 2400 px and is 1120 px wide: scrolled to 3000 its start is 600 px out.
      await scrollTo(page, 'fixed', 600, 3000);
      await expect(toggle(page, 't20')).toBeVisible();
      const [edge, at] = await Promise.all([
        page
          .locator('.gantt__scroller')
          .evaluate((element) => element.getBoundingClientRect().left),
        toggleAt(page, 't20'),
      ]);
      const left = await page.evaluate(
        () =>
          document
            .querySelector('.gantt__bar[data-task-id="t20"] .gantt__toggle-hit')!
            .getBoundingClientRect().left,
      );
      expect(Math.abs(left - edge)).toBeLessThanOrEqual(1);

      await page.mouse.click(at.x, at.y);
      await expect(bar(page, 't21')).toHaveCount(0);
      await expect(toggle(page, 't20')).toBeVisible();
    });

    test(`FR-ROW-8: the held toggle does not trail a scroll, where the browser can hold it (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, {});
      test.skip(
        await page.evaluate(() => !('ScrollTimeline' in window)),
        'No scroll-driven animations: the chart moves the toggle after the scroll.',
      );
      await scrollTo(page, 'fixed', 600, 2700);
      await expect(toggle(page, 't20')).toBeVisible();
      // Measured at the start of a frame that scrolled, before the chart draws in it: what a script
      // moves after a scroll is still where the frame before left it.
      const offsets = await page.evaluate(async () => {
        const scroller = document.querySelector('.gantt__scroller')!;
        const hit = document.querySelector('.gantt__bar[data-task-id="t20"] .gantt__toggle-hit')!;
        const edge = scroller.getBoundingClientRect().left;
        const frame = (): Promise<number> => new Promise(requestAnimationFrame);
        const seen: number[] = [];
        await frame();
        for (let step = 0; step < 10; step++) {
          scroller.scrollLeft += 30;
          await frame();
          seen.push(hit.getBoundingClientRect().left - edge);
        }
        return seen;
      });
      for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(1);
    });

    test(`FR-ROW-8: display.groupToggle: false leaves the bars as they were (${renderer.name})`, async ({
      page,
    }) => {
      await open(page, renderer, { barFocus: '1' });
      await expect(toggle(page, 't0')).toBeVisible();
      await page.evaluate(() => {
        (window as unknown as { __gantt: { setOptions(o: object): void } }).__gantt.setOptions({
          display: { groupToggle: false },
        });
      });
      await expect(page.locator('.gantt__toggle')).toHaveCount(0);
      await expect(bar(page, 't0')).not.toHaveAttribute('aria-expanded', /.*/);
      await bar(page, 't0').focus();
      await page.keyboard.press('-');
      await expect(bar(page, 't1')).toBeVisible();
    });
  });
}

test('FR-ROW-8: on a screen of two device pixels to a px the held toggle stands still in every frame that is painted', async ({
  browserName,
  playwright,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium hands out the frames it paints');
  // A density of the browser itself. The `deviceScaleFactor` of a context only enlarges the picture:
  // under it Chromium animates as on a plain screen, and a toggle that trails is not seen.
  const browser = await playwright.chromium.launch({ args: ['--force-device-scale-factor=2'] });
  try {
    // The project's device has a density, which a page of the window's size refuses: none here. The
    // types do not let an option be taken away, hence the cast.
    const page = await (
      await browser.newContext({ viewport: null, deviceScaleFactor: undefined } as object)
    ).newPage();
    await open(page, RENDERERS[0]);
    expect(await page.evaluate(() => devicePixelRatio)).toBe(2);
    await page.addStyleTag({
      content:
        '.gantt__toggle-hit { fill: #f0f !important; fill-opacity: 1 !important } .gantt__toggle-icon { display: none }',
    });
    await scrollTo(page, 'fixed', 600, 2700);
    const row = await toggleAt(page, 't20');
    const view = (await page.locator('.gantt__scroller').boundingBox())!;

    const cdp = await page.context().newCDPSession(page);
    const frames: string[] = [];
    cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
      frames.push(data);
      void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
    });
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
    for (let step = 0; step < 40; step++) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseWheel',
        x: view.x + view.width / 2,
        y: view.y + view.height / 2,
        deltaX: step < 20 ? 9.3 : -9.3,
        deltaY: 0,
      });
    }
    await expect.poll(() => frames.length).toBeGreaterThan(20);
    await cdp.send('Page.stopScreencast');

    // Where the toggle is in each frame, in device pixels from the edge of the view: `start/width`.
    const seen = await page.evaluate(
      async ({ pictures, y, left }) => {
        const places = new Set<string>();
        for (const picture of pictures) {
          const image = new Image();
          image.src = `data:image/png;base64,${picture}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = 1;
          const context = canvas.getContext('2d')!;
          const ratio = image.width / innerWidth;
          context.drawImage(image, 0, -Math.round(y * ratio));
          const { data } = context.getImageData(0, 0, image.width, 1);
          const pink: number[] = [];
          for (let x = 0; x < image.width; x++) {
            if (data[x * 4]! - data[x * 4 + 1]! > 120 && data[x * 4 + 2]! > 200) pink.push(x);
          }
          places.add(`${String((pink[0] ?? NaN) - left * ratio)}/${String(pink.length)}`);
        }
        return [...places];
      },
      { pictures: frames, y: row.y, left: view.x },
    );
    expect(seen).toEqual(['0/44']);
  } finally {
    await browser.close();
  }
});

test.describe('the toggle of a group and the label of its bar', () => {
  /** "Design" (`group-2`) of the playground's sample plan: a group with a bar of 12 days. */
  const TASK = 'group-2';

  async function openVanilla(page: Page, display: object): Promise<void> {
    const query = new URLSearchParams({
      display: JSON.stringify({ barLabel: 'inside', ...display }),
      now: '2026-03-26',
      scroll: 'first-task',
    });
    await page.goto(`/vanilla/?${query.toString()}`);
    await page.locator('#gantt').scrollIntoViewIfNeeded();
    await expect(bar(page, TASK)).toBeVisible();
    // The row of the bar well inside the view, so that a picture of the toggle shows all of it.
    await page.evaluate((id) => {
      const scroller = document.querySelector('#gantt .gantt__scroller')!;
      const row = document.querySelector(`.gantt__bar[data-task-id="${id}"]`)!;
      scroller.scrollTop +=
        row.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 100;
    }, TASK);
  }

  /** The edges, on the screen, of the label and the toggle of the bar, and of the chart's view. */
  const edges = (
    page: Page,
  ): Promise<{ view: number; label: { left: number; right: number }; toggle: number }> =>
    page.evaluate((id) => {
      const root = document.querySelector(`.gantt__bar[data-task-id="${id}"]`)!;
      const label = root.querySelector('.gantt__bar-label')!.getBoundingClientRect();
      const hit = root.querySelector('.gantt__toggle-hit')!.getBoundingClientRect();
      const view = document.querySelector('#gantt .gantt__scroller')!.getBoundingClientRect();
      return {
        view: view.left,
        label: { left: label.left, right: label.right },
        toggle: hit.right,
      };
    }, TASK);

  /** Scrolls so that the label starts `at` px from the start of the view, and waits two frames. */
  async function placeLabel(page: Page, at: number): Promise<void> {
    const { view, label } = await edges(page);
    await page.locator('#gantt .gantt__scroller').evaluate(
      async (scroller, delta) => {
        scroller.scrollLeft += delta;
        for (let frame = 0; frame < 2; frame++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      },
      label.left - view - at,
    );
  }

  /** Scrolls so that the end of the bar is `back` px from the start of the view. */
  async function placeEnd(page: Page, back: number): Promise<void> {
    await page.locator('#gantt .gantt__scroller').evaluate(
      async (scroller, [id, at]) => {
        const track = document.querySelector(
          `.gantt__bar[data-task-id="${id}"] .gantt__bar-track`,
        )!;
        const view = scroller.getBoundingClientRect().left;
        scroller.scrollLeft += track.getBoundingClientRect().right - (view + at);
        for (let frame = 0; frame < 2; frame++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
      },
      [TASK, back] as const,
    );
  }

  /**
   * What the pixels say of the label and the toggle: whether the label reaches under the toggle
   * (`overlap`), whether the toggle shows nothing of it (`same`: its pixels are those of the toggle
   * with the label hidden), and whether the part of the label past the toggle is drawn (`beyond`,
   * `undefined` when there is none or less than 3 px of it).
   */
  async function showsOfLabel(
    page: Page,
  ): Promise<{ overlap: boolean; same: boolean; beyond: boolean | undefined }> {
    const { label, toggle } = await edges(page);
    const text = bar(page, TASK).locator('.gantt__bar-label');
    const box = (await bar(page, TASK).locator('.gantt__toggle-hit').boundingBox())!;
    // Not the last pixels, where an engine that rounds the box differently may show an edge of it.
    const over = { x: box.x, y: box.y, width: box.width - 2, height: box.height };
    const past = {
      x: box.x + box.width + 1,
      y: box.y,
      width: label.right - toggle - 3,
      height: box.height,
    };
    const drawn = [await page.screenshot({ clip: over })];
    if (past.width >= 3) drawn.push(await page.screenshot({ clip: past }));
    await text.evaluate((element) => (element.style.visibility = 'hidden'));
    const hidden = [await page.screenshot({ clip: over })];
    if (past.width >= 3) hidden.push(await page.screenshot({ clip: past }));
    await text.evaluate((element) => (element.style.visibility = ''));
    return {
      overlap: label.left < toggle - 2,
      same: drawn[0]!.equals(hidden[0]!),
      beyond: past.width >= 3 ? !drawn[1]!.equals(hidden[1]!) : undefined,
    };
  }

  test('FR-ROW-8, FR-BAR-8: a sticky label slides under the toggle at the end of its bar, cut by it', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await openVanilla(page, { stickyBarLabels: true });
    // The label is held at the end of the bar, which the toggle, held at the edge, runs over.
    for (const back of [60, 40, 30]) {
      await placeEnd(page, back);
      const shown = await showsOfLabel(page);
      expect(shown, `${String(back)} px before the end`).toMatchObject({
        overlap: true,
        same: true,
      });
      // Cut by the toggle, not by more: what lies past it is drawn.
      if (back > 30) expect(shown.beyond).toBe(true);
    }
    expect(errors).toEqual([]);
  });

  test('FR-ROW-8, FR-BAR-8: a sticky label is held past the toggle that is held at the edge', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await openVanilla(page, { stickyBarLabels: true });
    const label = bar(page, TASK).locator('.gantt__bar-label');
    // The start of the bar is well out of view and the label is where it was centred.
    await placeLabel(page, 5);

    await expect(label).toHaveAttribute('data-stuck', /.*/);
    const held = await edges(page);
    // The toggle is at the edge of the view, and the label starts after it.
    expect(held.toggle - held.view).toBeGreaterThan(10);
    expect(held.toggle - held.view).toBeLessThan(40);
    expect(held.label.left).toBeGreaterThanOrEqual(held.toggle - 1);
    expect(errors).toEqual([]);
  });

  test('FR-ROW-8: a label that scrolls under the toggle at the edge is cut where the toggle ends', async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await openVanilla(page, {});
    const label = bar(page, TASK).locator('.gantt__bar-label');
    await expect(label).not.toHaveAttribute('data-clipped', /.*/);
    await placeLabel(page, 10);

    await expect(label).toHaveAttribute('data-clipped', /.*/);
    // The engine understood the rule that cuts it.
    expect(await label.evaluate((element) => getComputedStyle(element).clipPath)).not.toBe('none');
    const cut = await label.evaluate((element) =>
      Number.parseFloat(element.style.getPropertyValue('--gantt-bar-label-clip')),
    );
    expect(cut).toBeGreaterThan(0);
    expect(await showsOfLabel(page)).toEqual({ overlap: true, same: true, beyond: true });
    expect(errors).toEqual([]);
  });
});

test.describe('the toggle of a group, by touch', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'only Chromium can send real touch input from a test',
  );
  test.use({ hasTouch: true });

  for (const renderer of RENDERERS) {
    test(`FR-ROW-8: a tap on it toggles the group and a swipe that starts on it scrolls (${renderer.name})`, async ({
      page,
    }) => {
      const errors = watchErrors(page);
      await open(page, renderer, { barFocus: '1' });
      const at = await toggleAt(page, 't0');
      await page.touchscreen.tap(at.x, at.y);
      await expect(bar(page, 't1')).toHaveCount(0);
      await expect(bar(page, 't0')).not.toHaveAttribute('data-selected', /.*/);
      await page.touchscreen.tap(at.x, at.y);
      await expect(bar(page, 't1')).toBeVisible();

      // A finger that starts on it and travels pans the chart, and toggles nothing.
      const scroller = page.locator('.gantt__scroller');
      expect(await scroller.evaluate((element) => element.scrollLeft)).toBe(0);
      const cdp = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number): Promise<unknown> =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y: at.y }],
        });
      await touch('touchStart', at.x);
      for (let step = 1; step <= 10; step++) await touch('touchMove', at.x - step * 15);
      await touch('touchEnd', at.x - 150);
      await expect
        .poll(() => scroller.evaluate((element) => element.scrollLeft))
        .toBeGreaterThan(50);
      await expect(bar(page, 't1')).toBeVisible();
      await expect(bar(page, 't0')).toHaveAttribute('aria-expanded', 'true');
      expect(errors).toEqual([]);
    });
  }
});
