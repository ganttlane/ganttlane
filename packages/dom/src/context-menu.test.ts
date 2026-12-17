import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createGantt, type Gantt } from './create-gantt';
import type { ContextMenuContext } from './layers/popover/types';
import type { GanttOptions } from './options';
import {
  createContainer,
  createManualFrames,
  type ListenerTracker,
  type ManualFrames,
  stubScrollerSize,
  trackListeners,
} from './testing';

const TASKS = [
  { id: 'g', name: 'Group', start: '2026-03-02', end: '2026-03-13' },
  { id: 'a', name: 'Alpha', parentId: 'g', start: '2026-03-02', end: '2026-03-06' },
  { id: 'b', name: 'Bravo', start: '2026-03-09', end: '2026-03-11' },
  { id: 'c', name: 'Charlie', start: '2026-03-12', end: '2026-03-13', locked: true },
];

let tracker: ListenerTracker;

beforeEach(() => {
  vi.useFakeTimers();
  tracker = trackListeners();
  stubScrollerSize(800, 300);
});

afterEach(() => {
  tracker.restore();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

interface Fixture {
  readonly gantt: Gantt;
  readonly frames: ManualFrames;
  readonly chart: HTMLElement;
  readonly scroller: HTMLElement;
  readonly bar: (id: string) => SVGElement;
  /** The part of a bar a pointer is over. */
  readonly track: (id: string) => Element;
  readonly menu: () => HTMLElement | null;
  readonly items: () => HTMLElement[];
  readonly chosen: string[];
  readonly contexts: ContextMenuContext[];
}

function create(options: Partial<GanttOptions> = {}): Fixture {
  const frames = createManualFrames();
  const chart = createContainer();
  const chosen: string[] = [];
  const contexts: ContextMenuContext[] = [];
  const action = (label: string, rest: object = {}) => ({
    label,
    onSelect: (context: ContextMenuContext) => chosen.push(`${label}:${context.task.name}`),
    ...rest,
  });
  const gantt = createGantt(chart, {
    tasks: TASKS,
    links: [{ source: 'a', target: 'b' }],
    calendar: { weekends: [] },
    scroll: { initial: 'start', behavior: 'instant' },
    keyboard: { barFocus: true },
    renderer: { frames },
    contextMenu: {
      render: (context) => {
        contexts.push(context);
        return {
          title: context.task.name,
          actions: [
            action('Open'),
            action('Move', { group: 'plan', disabled: true }),
            action('Copy', { group: 'plan' }),
            action('Delete', { group: 'danger', destructive: true }),
          ],
        };
      },
    },
    ...options,
  });
  frames.step();
  const scroller = chart.querySelector<HTMLElement>('.gantt__scroller')!;
  // happy-dom does no layout: without a box every press would be on the scrollbar.
  scroller.setPointerCapture = vi.fn();
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 800,
    height: 300,
  } as DOMRect);
  Object.defineProperty(scroller, 'offsetWidth', { value: 800, configurable: true });
  Object.defineProperty(scroller, 'offsetHeight', { value: 300, configurable: true });
  const bar = (id: string): SVGElement =>
    chart.querySelector<SVGElement>(`.gantt__bar[data-task-id="${id}"]`)!;
  const menu = (): HTMLElement | null =>
    chart.querySelector<HTMLElement>('.gantt__popover[data-kind="context"]');
  return {
    gantt,
    frames,
    chart,
    scroller,
    bar,
    track: (id) => bar(id).querySelector('.gantt__bar-track')!,
    menu,
    items: () => [...(menu()?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])],
    chosen,
    contexts,
  };
}

const rightClick = (target: Element): MouseEvent => {
  const event = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    composed: true,
    button: 2,
    clientX: 40,
    clientY: 80,
  });
  target.dispatchEvent(event);
  return event;
};

const press = (target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

const pointer = (target: Element, type: string, init: PointerEventInit = {}): void => {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: 40,
      clientY: 80,
      ...init,
    }),
  );
};

const focused = (): string | null | undefined => document.activeElement?.textContent;

describe('the context menu of a bar: opening it', () => {
  it('FR-TIP-7: a right click opens a menu of the task in place of the browser’s', () => {
    const { track, menu, items } = create();
    const event = rightClick(track('b'));
    expect(event.defaultPrevented).toBe(true);
    expect(menu()?.getAttribute('role')).toBe('menu');
    expect(menu()?.getAttribute('aria-label')).toBe('Bravo');
    expect(items().map((item) => item.textContent)).toEqual(['Open', 'Move', 'Copy', 'Delete']);
    expect(focused()).toBe('Open');
  });

  it('FR-TIP-7: without a menu nothing changes and the browser’s own menu opens', () => {
    const { chart, track, menu } = create({ contextMenu: undefined });
    expect(rightClick(track('b')).defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
    expect(chart.querySelector('.gantt')?.hasAttribute('data-context-menu')).toBe(false);
  });

  it.each([
    ['null', () => null],
    ['nothing to show', () => ({ actions: [] })],
  ])('FR-TIP-7: a task the menu has %s for keeps the browser’s menu', (_, render) => {
    const { gantt, track, menu } = create({ contextMenu: { render } });
    expect(rightClick(track('b')).defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
    expect(gantt.core.getSnapshot().selection.tasks).toEqual([]);
  });

  it('FR-TIP-7: a menu given later by setOptions works from then on', () => {
    const { gantt, frames, track, menu } = create({ contextMenu: undefined });
    gantt.setOptions({
      contextMenu: { render: () => ({ actions: [{ label: 'Late', onSelect: () => {} }] }) },
    });
    frames.step();
    expect(rightClick(track('b')).defaultPrevented).toBe(true);
    expect(menu()?.textContent).toBe('Late');
  });

  it('FR-TIP-7: the menu is given the task, its links and parent, and what may be done with it', () => {
    const { track, contexts } = create();
    rightClick(track('a'));
    expect(contexts.at(-1)).toMatchObject({
      task: { id: 'a', name: 'Alpha' },
      parent: { id: 'g' },
      predecessors: [],
      successors: [{ target: 'b' }],
      selection: ['a'],
      locale: 'en',
    });
    expect(contexts.at(-1)?.permissions.move).toBe(true);
  });

  it('FR-TIP-7: locked and read-only tasks have a menu; its permissions say what is refused', () => {
    const { gantt, frames, track, menu, contexts } = create();
    rightClick(track('c'));
    expect(menu()).not.toBeNull();
    expect(contexts.at(-1)?.permissions.move).toBe(false);
    gantt.setOptions({ editing: false });
    frames.step();
    rightClick(track('b'));
    expect(menu()?.getAttribute('aria-label')).toBe('Bravo');
    expect(contexts.at(-1)?.permissions.move).toBe(false);
  });

  it('FR-TIP-7: the ContextMenu key and Shift + F10 open it for the focused bar, F10 alone does not', () => {
    const { bar, menu, gantt } = create();
    gantt.focusBar('b');
    expect(press(bar('b'), 'F10').defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
    expect(press(bar('b'), 'F10', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(menu()?.getAttribute('aria-label')).toBe('Bravo');
    press(menu()!, 'Escape');
    expect(press(bar('b'), 'ContextMenu').defaultPrevented).toBe(true);
    expect(menu()).not.toBeNull();
  });

  it('FR-TIP-7: a control the application drew in a label keeps the browser’s menu', () => {
    const { track, menu } = create({
      display: {
        renderBarLabel: () => {
          const link = document.createElement('a');
          link.href = '#spec';
          link.textContent = 'spec';
          return link;
        },
      },
    });
    const link = track('b').closest('.gantt__bar')!.querySelector('a')!;
    expect(rightClick(link).defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
  });
});

describe('the context menu of a bar: the selection, where a click selects', () => {
  it('FR-TIP-7, FR-SEL-1: opening it on a task that is not selected selects that task alone', () => {
    const { gantt, frames, track, menu } = create({ selection: { onClick: true } });
    const selected = vi.fn();
    gantt.on('selectionChange', selected);
    gantt.select(['a', 'c']);
    selected.mockClear();
    rightClick(track('b'));
    expect(gantt.core.getSnapshot().selection.tasks).toEqual(['b']);
    expect(selected).toHaveBeenCalledTimes(1);
    frames.step();
    expect(menu()).not.toBeNull();
  });

  it('FR-TIP-7, FR-SEL-1: a task that is one of the selected ones keeps them all', () => {
    const { gantt, frames, track, menu, contexts } = create({ selection: { onClick: true } });
    gantt.select(['a', 'b']);
    frames.step();
    const selected = vi.fn();
    gantt.on('selectionChange', selected);
    rightClick(track('b'));
    expect(selected).not.toHaveBeenCalled();
    expect(contexts.at(-1)?.selection).toEqual(['a', 'b']);
    frames.step();
    expect(menu()).not.toBeNull();
  });

  it('FR-TIP-7: it closes when the selection changes under it', () => {
    const { gantt, frames, track, menu } = create({ selection: { onClick: true } });
    rightClick(track('b'));
    frames.step();
    gantt.select(['a']);
    frames.step();
    expect(menu()).toBeNull();
  });
});

describe('the context menu of a bar: a selection that moves under it', () => {
  it('FR-TIP-7: a selection that did not follow, as a controlled one, leaves it open', () => {
    const { gantt, frames, track, menu, contexts } = create({ selection: { onClick: true } });
    gantt.on('selectionChange', (selectedKeys) => {
      if (selectedKeys.length > 0) gantt.select([]);
    });
    rightClick(track('b'));
    frames.step();

    expect(menu()).not.toBeNull();
    // Made again, so that its context says what is selected.
    expect(contexts.at(-1)?.selection).toEqual([]);
  });

  it('FR-TIP-7: a selection that keeps its task makes it again, one without the task closes it', () => {
    const { gantt, frames, track, menu, contexts } = create({ selection: { onClick: true } });
    rightClick(track('b'));
    frames.step();
    expect(contexts).toHaveLength(1);

    gantt.select(['a', 'b']);
    frames.step();
    expect(menu()).not.toBeNull();
    expect(contexts.at(-1)?.selection).toEqual(['a', 'b']);

    gantt.select(['c']);
    frames.step();
    expect(menu()).toBeNull();
  });
});

describe('the context menu of a bar: the selection, where a click does not select', () => {
  it('FR-TIP-7, FR-SEL-2: opening it leaves the selection as it is and says so', () => {
    const { gantt, frames, track, menu, contexts } = create({ selection: { onClick: false } });
    gantt.select(['a', 'c']);
    const selected = vi.fn();
    gantt.on('selectionChange', selected);
    rightClick(track('b'));
    frames.step();

    expect(menu()).not.toBeNull();
    expect(selected).not.toHaveBeenCalled();
    expect(gantt.core.getSnapshot().selection.tasks).toEqual(['a', 'c']);
    expect(contexts.at(-1)?.selection).toEqual(['a', 'c']);
  });

  it('FR-TIP-7: a selection of other tasks makes it again and does not close it', () => {
    const { gantt, frames, track, menu, contexts } = create({ selection: { onClick: false } });
    rightClick(track('b'));
    frames.step();
    gantt.select(['a']);
    frames.step();

    expect(menu()).not.toBeNull();
    expect(contexts.at(-1)?.selection).toEqual(['a']);
  });

  it('FR-TIP-7: it closes when its task is taken out of the selection', () => {
    const { gantt, frames, track, menu } = create({ selection: { onClick: false } });
    gantt.select(['b']);
    frames.step();
    rightClick(track('b'));
    frames.step();
    gantt.select(['a']);
    frames.step();

    expect(menu()).toBeNull();
  });
});

describe('the context menu of a bar: the bar is marked while it is open', () => {
  const marked = (chart: HTMLElement): (string | null)[] =>
    [...chart.querySelectorAll('[data-menu-open]')].map((bar) => bar.getAttribute('data-task-id'));

  it('FR-TIP-7: `data-menu-open` is on its bar alone, and goes with the menu', () => {
    const { chart, frames, track, menu } = create();
    rightClick(track('b'));
    frames.step();
    expect(marked(chart)).toEqual(['b']);

    rightClick(track('c'));
    frames.step();
    expect(marked(chart)).toEqual(['c']);

    press(menu()!, 'Escape');
    expect(menu()).toBeNull();
    expect(marked(chart)).toEqual([]);
  });

  it('FR-TIP-7: it stays on the bar when the menu is made again and the rows move', () => {
    const { gantt, chart, frames, track, contexts } = create();
    rightClick(track('b'));
    frames.step();
    gantt.setTasks([{ ...TASKS[0]!, id: 'new', name: 'New' }, ...TASKS]);
    frames.step();
    expect(marked(chart)).toEqual(['b']);

    gantt.select(['b']);
    frames.step();
    expect(contexts.length).toBeGreaterThan(1);
    expect(marked(chart)).toEqual(['b']);

    gantt.setTasks(TASKS.filter((task) => task.id !== 'b'));
    frames.step();
    expect(marked(chart)).toEqual([]);
  });

  it('FR-TIP-7: a tooltip in place of the menu takes the mark off', () => {
    const { chart, frames, bar, track } = create({ tooltip: { trigger: 'click' } });
    rightClick(track('b'));
    frames.step();
    press(bar('a'), 'Enter');
    frames.step();
    expect(chart.querySelector('[data-kind="task"]')).not.toBeNull();
    expect(marked(chart)).toEqual([]);
  });
});

describe('the context menu of a bar: closing on its own', () => {
  it('FR-TIP-7, FR-A11Y-1: a task that goes leaves the focus on the chart, not on the page', () => {
    const { gantt, frames, scroller, bar, menu } = create();
    gantt.focusBar('b');
    frames.step();
    press(bar('b'), 'ContextMenu');

    gantt.setTasks(TASKS.filter((task) => task.id !== 'b'));
    frames.step();

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(scroller);
  });

  it('FR-TIP-7, FR-A11Y-1: a scroll of the chart gives the focus back to the bar', () => {
    const { gantt, frames, scroller, bar, menu } = create();
    gantt.focusBar('b');
    frames.step();
    press(bar('b'), 'ContextMenu');

    scroller.dispatchEvent(new Event('scroll'));

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(bar('b'));
  });

  it('FR-TIP-7: a list of the application’s own that scrolls leaves it open', () => {
    const { frames, track, menu } = create();
    const list = document.body.appendChild(document.createElement('div'));
    rightClick(track('b'));
    frames.step();

    list.dispatchEvent(new Event('scroll'));
    expect(menu()).not.toBeNull();

    document.dispatchEvent(new Event('scroll'));
    expect(menu()).toBeNull();
  });

  it('FR-TIP-7: what a menu draws itself takes the pointer', () => {
    const { track, menu } = create({
      contextMenu: {
        render: () => {
          const button = document.createElement('button');
          button.setAttribute('role', 'menuitem');
          button.textContent = 'Own';
          return button;
        },
      },
    });
    rightClick(track('b'));

    expect(menu()?.hasAttribute('data-interactive')).toBe(true);
  });
});

describe('the context menu of a bar: inside it', () => {
  it('FR-A11Y-1: the arrows go around the items, Home and End to the ends', () => {
    const { track, menu } = create();
    rightClick(track('b'));
    const key = (name: string): string | null | undefined => {
      expect(press(document.activeElement!, name).defaultPrevented).toBe(true);
      return focused();
    };
    expect(key('ArrowDown')).toBe('Move');
    expect(key('ArrowDown')).toBe('Copy');
    expect(key('End')).toBe('Delete');
    expect(key('ArrowDown')).toBe('Open');
    expect(key('ArrowUp')).toBe('Delete');
    expect(key('Home')).toBe('Open');
    expect(menu()).not.toBeNull();
  });

  it('FR-TIP-7: a disabled action is announced, stays in reach and does nothing', () => {
    const { track, menu, items, chosen } = create();
    rightClick(track('b'));
    const move = items()[1]!;
    expect(move.getAttribute('aria-disabled')).toBe('true');
    expect(move.hasAttribute('disabled')).toBe(false);
    move.click();
    expect(chosen).toEqual([]);
    expect(menu()).not.toBeNull();
  });

  it('FR-TIP-7: groups are separated and a destructive action is marked', () => {
    const { track, menu, items } = create();
    rightClick(track('b'));
    expect(menu()?.querySelectorAll('[role=separator]')).toHaveLength(2);
    expect(items().map((item) => item.hasAttribute('data-destructive'))).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });

  it('FR-TIP-7: choosing an action closes the menu, gives the focus back and calls it', () => {
    const { gantt, bar, menu, items, chosen } = create();
    gantt.focusBar('b');
    press(bar('b'), 'ContextMenu');
    items()[2]!.click();
    expect(chosen).toEqual(['Copy:Bravo']);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(bar('b'));
  });

  it.each(['Escape', 'Tab'])('FR-TIP-7: %s closes it, with the focus back on the bar', (key) => {
    const { gantt, bar, menu } = create();
    gantt.focusBar('b');
    press(bar('b'), 'ContextMenu');
    press(document.activeElement!, key);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(bar('b'));
  });

  it('FR-TIP-7: a press outside closes it', () => {
    const { track, menu } = create();
    rightClick(track('b'));
    pointer(document.body, 'pointerdown', { pointerType: 'mouse' });
    expect(menu()).toBeNull();
  });

  it('FR-TIP-7: new data makes it again with the same item focused; a task that is gone closes it', () => {
    const { gantt, frames, track, menu } = create();
    rightClick(track('b'));
    press(document.activeElement!, 'ArrowDown');
    press(document.activeElement!, 'ArrowDown');
    gantt.setTasks(TASKS.map((task) => (task.id === 'b' ? { ...task, name: 'Beta' } : task)));
    frames.step();
    expect(menu()?.querySelector('.gantt__popover-title')?.textContent).toBe('Beta');
    expect(focused()).toBe('Copy');
    gantt.setTasks(TASKS.filter((task) => task.id !== 'b'));
    frames.step();
    expect(menu()).toBeNull();
  });
});

describe('the context menu of a bar: a long press', () => {
  const rest = (ms = 500): void => {
    vi.advanceTimersByTime(ms);
  };
  /** A finger on a bar, and the frame that draws what the press changed. */
  const touchDown = (f: Fixture, id = 'b'): void => {
    pointer(f.track(id), 'pointerdown');
    f.frames.step();
  };

  it('FR-TIP-7: in a shadow root a scroll of the chart calls the press off too', () => {
    const chart = create();
    const host = document.body.appendChild(document.createElement('div'));
    host.attachShadow({ mode: 'open' }).append(chart.chart);
    touchDown(chart);

    chart.scroller.dispatchEvent(new Event('scroll'));
    rest(600);

    expect(chart.menu()).toBeNull();
  });

  it('FR-TIP-7: a finger that rests on a bar opens the menu, and the release is no click', () => {
    const chart = create();
    const { gantt, scroller, menu } = chart;
    const clicked = vi.fn();
    gantt.on('taskClick', clicked);
    touchDown(chart);
    rest(499);
    expect(menu()).toBeNull();
    rest(1);
    expect(menu()?.getAttribute('aria-label')).toBe('Bravo');
    pointer(scroller, 'pointerup');
    expect(clicked).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
    const end = new Event('touchend', { bubbles: true, cancelable: true });
    scroller.dispatchEvent(end);
    expect(end.defaultPrevented).toBe(true);
  });

  it.each([
    ['travels', (s: HTMLElement) => pointer(s, 'pointermove', { clientX: 60 })],
    ['lifts', (s: HTMLElement) => pointer(s, 'pointerup')],
    ['is cancelled', (s: HTMLElement) => pointer(s, 'pointercancel')],
    ['is joined by another', (s: HTMLElement) => pointer(s, 'pointerdown', { pointerId: 8 })],
    ['sees the page scroll', (s: HTMLElement) => s.dispatchEvent(new Event('scroll'))],
  ])('FR-TIP-7: a finger that %s opens nothing', (_, happens) => {
    const chart = create();
    const { scroller, menu } = chart;
    touchDown(chart);
    rest(100);
    happens(scroller);
    rest();
    expect(menu()).toBeNull();
  });

  it('FR-TIP-7: a mouse button held down is no long press', () => {
    const { track, menu } = create();
    pointer(track('b'), 'pointerdown', { pointerType: 'mouse' });
    rest();
    expect(menu()).toBeNull();
  });

  it('FR-TIP-7: the system’s own long press, if it is first, opens the same menu', () => {
    const chart = create();
    const { gantt, track, scroller, menu } = chart;
    const clicked = vi.fn();
    gantt.on('taskClick', clicked);
    touchDown(chart);
    rest(400);
    expect(rightClick(track('b')).defaultPrevented).toBe(true);
    expect(menu()).not.toBeNull();
    pointer(scroller, 'pointerup');
    rest();
    expect(clicked).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
  });

  it('FR-TIP-7: destroy leaves no listener and no timer behind', () => {
    const chart = create();
    const { gantt } = chart;
    touchDown(chart);
    gantt.destroy();
    expect(vi.getTimerCount()).toBe(0);
    expect(tracker.alive()).toEqual([]);
  });
});
