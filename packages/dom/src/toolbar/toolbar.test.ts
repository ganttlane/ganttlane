import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createGantt, type Gantt } from '../create-gantt';
import type { ListenerTracker, ManualFrames } from '../testing';
import { createContainer, createManualFrames, stubScrollerSize, trackListeners } from '../testing';
import { createToolbar, type Toolbar, type ToolbarOptions } from './index';

const TASKS = [
  { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-06' },
  { id: 'b', name: 'B', start: '2026-06-01', end: '2026-06-12' },
];

let tracker: ListenerTracker;

beforeEach(() => {
  vi.useFakeTimers();
  tracker = trackListeners();
  stubScrollerSize(800, 400);
});

afterEach(() => {
  tracker.restore();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

interface Fixture {
  readonly gantt: Gantt;
  readonly toolbar: Toolbar;
  readonly frames: ManualFrames;
  readonly element: HTMLElement;
  readonly control: (item: string) => HTMLButtonElement;
  readonly select: () => HTMLSelectElement;
  readonly items: () => (string | undefined)[];
  readonly scale: () => number;
}

function create(
  options: ToolbarOptions = {},
  chartOptions: Partial<Parameters<typeof createGantt>[1]> = {},
): Fixture {
  const frames = createManualFrames();
  const chart = createContainer();
  const bar = createContainer();
  const gantt = createGantt(chart, {
    tasks: TASKS,
    now: () => '2026-04-01',
    scroll: { initial: 'start', behavior: 'instant' },
    renderer: { frames },
    ...chartOptions,
  });
  const toolbar = createToolbar(bar, gantt, options);
  frames.step();
  const element = toolbar.element;
  return {
    gantt,
    toolbar,
    frames,
    element,
    control: (item) => element.querySelector<HTMLButtonElement>(`[data-item="${item}"]`)!,
    select: () => element.querySelector('select')!,
    items: () =>
      [...element.querySelectorAll<HTMLElement>('[data-item]')].map((node) => node.dataset.item),
    scale: () => gantt.core.getSnapshot().timeline.scale.pxPerDay,
  };
}

const press = (target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
const choose = (select: HTMLSelectElement, value: string): void => {
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
};
const tabStops = (element: HTMLElement): (string | undefined)[] =>
  [...element.querySelectorAll<HTMLElement>('[data-item]')]
    .filter((node) => node.tabIndex === 0)
    .map((node) => node.dataset.item);

describe('createToolbar', () => {
  it('FR-UI-5: draws the five controls in a named toolbar that takes the chart tokens', () => {
    const { element, items, control, select } = create();

    expect(element.getAttribute('role')).toBe('toolbar');
    expect(element.getAttribute('aria-label')).toBe('Gantt toolbar');
    expect(element.className).toBe('gantt-toolbar gantt-scope');
    expect(items()).toEqual(['today', 'viewMode', 'zoomOut', 'zoomIn', 'zoomToFit']);
    expect(control('today').textContent).toBe('Today');
    expect(control('today').type).toBe('button');
    expect(control('zoomToFit').textContent).toBe('Fit');
    expect(control('zoomIn').textContent).toBe('+');
    expect(control('zoomIn').getAttribute('aria-label')).toBe('Zoom in');
    expect(control('zoomOut').title).toBe('Zoom out');
    expect(select().getAttribute('aria-label')).toBe('View mode');
  });

  it('FR-UI-5, FR-A11Y-3: takes its text from the strings of the chart and follows a change', () => {
    const { gantt, element, control } = create({}, { strings: { today: 'Сьогодні' } });

    expect(control('today').textContent).toBe('Сьогодні');
    gantt.setOptions({ strings: { toolbarLabel: 'Панель', zoomToFit: 'Усе' } });

    expect(element.getAttribute('aria-label')).toBe('Панель');
    expect(control('zoomToFit').textContent).toBe('Усе');
    // `strings` merges with what was set before.
    expect(control('today').textContent).toBe('Сьогодні');
  });

  it('FR-UI-5: items picks the controls and their order; unknown and repeated names are dropped', () => {
    const { toolbar, items } = create({
      items: ['zoomIn', 'today', 'nope' as never, 'zoomIn'],
    });

    expect(items()).toEqual(['zoomIn', 'today']);
    toolbar.setOptions({ items: undefined });
    expect(items()).toHaveLength(5);
  });

  it('FR-UI-5: lists the view modes of the chart by name and switches them', () => {
    const { gantt, select } = create();

    expect([...select().options].map((option) => [option.value, option.text])).toContainEqual([
      'week',
      'Week',
    ]);
    expect(select().value).toBe('day');
    choose(select(), 'month');
    expect(gantt.core.getSnapshot().viewMode.id).toBe('month');
    gantt.setViewMode('year');
    expect(select().value).toBe('year');
  });

  it('FR-UI-5: viewModes narrows the list, which always holds the mode in use', () => {
    const { gantt, select } = create({ viewModes: ['week', 'month', 'nope'] });
    const values = (): string[] => [...select().options].map((option) => option.value);

    expect(values()).toEqual(['week', 'month', 'day']);
    gantt.setViewMode('week');
    expect(values()).toEqual(['week', 'month']);
  });

  it('FR-UI-5: a mode of the application shows its label, else its id', () => {
    const { select } = create(
      {},
      {
        viewMode: 'sprint',
        viewModes: [
          {
            id: 'sprint',
            label: 'Sprint',
            unit: 'week',
            pxPerDay: 12,
            headers: [{ unit: 'week', format: { day: 'numeric' } }],
          },
          { id: 'bare', unit: 'day', pxPerDay: 30, headers: [{ unit: 'day', format: {} }] },
        ],
      },
    );

    expect([...select().options].map((option) => option.text)).toEqual(['Sprint', 'bare']);
  });

  it('FR-UI-5: Today scrolls to today and Fit zooms to every task', () => {
    const { gantt, frames, control, scale } = create();

    control('today').click();
    frames.step();
    const { range, scrollLeft, viewportWidth } = gantt.core.getSnapshot().timeline;
    const today = ((Date.UTC(2026, 3, 1) - range.start) / 86_400_000) * scale();
    expect(today).toBeGreaterThanOrEqual(scrollLeft);
    expect(today).toBeLessThan(scrollLeft + viewportWidth);

    const before = scale();
    control('zoomToFit').click();
    frames.step();
    expect(scale()).toBeLessThan(before);
  });

  it('FR-UI-5: the zoom buttons step the scale and are aria-disabled at the ends', () => {
    const { frames, control, scale } = create({}, { zoom: { min: 30, max: 90 } });

    control('zoomIn').click();
    frames.step();
    expect(scale()).toBe(60);
    expect(control('zoomIn').hasAttribute('aria-disabled')).toBe(false);
    control('zoomIn').click();
    frames.step();
    expect(scale()).toBe(90);
    expect(control('zoomIn').getAttribute('aria-disabled')).toBe('true');
    // Not the `disabled` attribute: the button keeps the focus it has.
    expect(control('zoomIn').disabled).toBe(false);
    control('zoomIn').click();
    expect(scale()).toBe(90);
    expect(control('zoomOut').hasAttribute('aria-disabled')).toBe(false);
  });

  it('FR-UI-5, FR-A11Y-1: one tab stop; Left, Right, Home and End move the focus', () => {
    const { element, control, select } = create();
    const focused = (): string | undefined =>
      (document.activeElement as HTMLElement | null)?.dataset.item;

    expect(tabStops(element)).toEqual(['today']);
    control('today').focus();
    press(control('today'), 'ArrowRight');
    expect(focused()).toBe('viewMode');
    expect(tabStops(element)).toEqual(['viewMode']);
    press(select(), 'ArrowRight');
    expect(focused()).toBe('zoomOut');
    press(control('zoomOut'), 'End');
    expect(focused()).toBe('zoomToFit');
    press(control('zoomToFit'), 'ArrowRight');
    expect(focused()).toBe('today');
    press(control('today'), 'ArrowLeft');
    expect(focused()).toBe('zoomToFit');
    press(control('zoomToFit'), 'Home');
    expect(focused()).toBe('today');
  });

  it('FR-A11Y-1: leaves the keys of the select, and keys with a modifier, to the browser', () => {
    const { control, select } = create();

    select().focus();
    for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End']) {
      expect(press(select(), key).defaultPrevented, key).toBe(false);
    }
    control('today').focus();
    expect(press(control('today'), 'ArrowRight', { altKey: true }).defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(control('today'));
  });

  it('FR-UI-5: takes the theme of the chart unless given its own', () => {
    const { gantt, toolbar, element } = create();

    gantt.setOptions({ theme: 'dark' });
    expect(element.getAttribute('data-theme')).toBe('dark');
    toolbar.setOptions({ theme: 'light' });
    expect(element.getAttribute('data-theme')).toBe('light');
  });

  it('NFR-PERF-2: a scroll of the chart writes nothing to the toolbar', async () => {
    const { gantt, frames, element } = create();
    const changes = vi.fn();
    const observer = new MutationObserver(changes);
    observer.observe(element, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });

    gantt.scrollToDate('2026-05-01');
    frames.step();
    await Promise.resolve();

    expect(changes).not.toHaveBeenCalled();
    observer.disconnect();
  });

  it('FR-API-3: destroy removes what it added, twice over, and leaves no listener', () => {
    const { gantt, toolbar, element, control, scale } = create();
    const button = control('zoomIn');

    toolbar.destroy();
    toolbar.destroy();
    toolbar.setOptions({ items: ['today'] });

    expect(element.isConnected).toBe(false);
    const before = scale();
    button.click();
    expect(scale()).toBe(before);
    gantt.destroy();
    expect(tracker.alive()).toEqual([]);
  });

  it('FR-API-3: stays harmless after the chart is destroyed', () => {
    const { gantt, control } = create();

    gantt.destroy();

    expect(() => {
      control('today').click();
      control('zoomIn').click();
      control('zoomToFit').click();
    }).not.toThrow();
  });

  it('FR-UI-5: rejects a container that is not an element', () => {
    const { gantt } = create();

    expect(() => createToolbar(null as never, gantt)).toThrow(TypeError);
  });
});

describe('createToolbar: classNames (FR-THEME-5)', () => {
  it('FR-THEME-5: every part takes its classes, and setOptions changes them in place', () => {
    const { toolbar, element } = create({
      classNames: { root: 'flex gap-2', group: 'joined', button: 'btn btn-sm', select: 'picker' },
    });
    const classes = (): (string | null)[] =>
      [element, ...element.querySelectorAll('[class]')].map((node) => node.getAttribute('class'));
    expect(classes()).toEqual([
      'gantt-toolbar gantt-scope flex gap-2',
      'gantt-toolbar__button btn btn-sm',
      'gantt-toolbar__select picker',
      'gantt-toolbar__group joined',
      'gantt-toolbar__button btn btn-sm',
      'gantt-toolbar__button btn btn-sm',
      'gantt-toolbar__button btn btn-sm',
    ]);
    const before = [...element.querySelectorAll('*')];

    toolbar.setOptions({ classNames: { button: 'other' } });

    expect([...element.querySelectorAll('*')].every((node, i) => node === before[i])).toBe(true);
    expect(classes()).toEqual([
      'gantt-toolbar gantt-scope',
      'gantt-toolbar__button other',
      'gantt-toolbar__select',
      'gantt-toolbar__group',
      'gantt-toolbar__button other',
      'gantt-toolbar__button other',
      'gantt-toolbar__button other',
    ]);
  });
});
