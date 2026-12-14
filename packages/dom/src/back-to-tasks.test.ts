import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BACK_DELAY_MS, tasksOutOfView } from './back-to-tasks';
import { createGantt, type Gantt } from './create-gantt';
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
  { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06' },
  { id: 'b', name: 'Bravo', start: '2026-03-09', end: '2026-03-11' },
  { id: 'z', name: 'Zulu', start: '2026-07-06', end: '2026-07-10' },
];

let tracker: ListenerTracker;

beforeEach(() => {
  vi.useFakeTimers();
  tracker = trackListeners();
  stubScrollerSize(600, 300);
});

afterEach(() => {
  tracker.restore();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

interface Fixture {
  readonly gantt: Gantt;
  readonly frames: ManualFrames;
  readonly chart: HTMLElement;
  readonly button: () => HTMLButtonElement | null;
  /** Whether the button is there to be seen. */
  readonly shown: () => boolean;
  /** Scrolls to a date and draws it. */
  readonly goTo: (date: string) => void;
  /** Lets the delay before the button pass. */
  readonly settle: () => void;
}

function create(options: Partial<GanttOptions> = {}): Fixture {
  const frames = createManualFrames();
  const chart = createContainer();
  const gantt = createGantt(chart, {
    tasks: TASKS,
    calendar: { weekends: [] },
    timeline: { range: { start: '2026-01-01', end: '2026-12-31' } },
    scroll: { initial: '2026-03-01', behavior: 'instant' },
    now: () => '2026-03-03T12:00:00',
    renderer: { frames },
    ...options,
  });
  frames.step();
  const button = (): HTMLButtonElement | null =>
    chart.querySelector<HTMLButtonElement>('.gantt__back');
  return {
    gantt,
    frames,
    chart,
    button,
    shown: () => button()?.hidden === false,
    goTo: (date) => {
      gantt.scrollToDate(date, { behavior: 'instant' });
      frames.step();
    },
    settle: () => {
      vi.advanceTimersByTime(BACK_DELAY_MS);
    },
  };
}

describe('back to tasks', () => {
  it('FR-SCROLL-4: nothing is shown while a bar of the rows in view is in the visible range', () => {
    const { shown, settle } = create();
    settle();
    expect(shown()).toBe(false);
  });

  it('FR-SCROLL-4: once none is, a button appears after a moment, on the side of the tasks', () => {
    const { button, shown, goTo, settle } = create();
    goTo('2026-11-01');
    vi.advanceTimersByTime(BACK_DELAY_MS - 1);
    expect(shown()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(shown()).toBe(true);
    expect(button()?.getAttribute('data-side')).toBe('start');
    expect(button()?.textContent).toBe('←Back to tasks');
    expect(button()?.type).toBe('button');
    goTo('2026-01-02');
    settle();
    expect(button()?.getAttribute('data-side')).toBe('end');
    expect(button()?.textContent).toBe('→Back to tasks');
  });

  it('FR-SCROLL-4, FR-A11Y-3: the arrow is drawn for the eyes only', () => {
    const { button, goTo, settle } = create();
    goTo('2026-11-01');
    settle();
    expect(button()?.querySelector('.gantt__back-arrow')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('FR-SCROLL-4: a gap that a scroll passes through shows nothing', () => {
    const { shown, goTo, settle } = create();
    goTo('2026-11-01');
    vi.advanceTimersByTime(BACK_DELAY_MS / 2);
    goTo('2026-03-01');
    settle();
    expect(shown()).toBe(false);
  });

  it('FR-SCROLL-4: a click scrolls to the nearest task, and the button goes', () => {
    const { gantt, frames, button, shown, goTo, settle } = create();
    goTo('2026-11-01');
    settle();
    button()?.click();
    frames.step();
    expect(shown()).toBe(false);
    const { left, right } = {
      left: gantt.core.getSnapshot().timeline.scrollLeft,
      right:
        gantt.core.getSnapshot().timeline.scrollLeft +
        gantt.core.getSnapshot().timeline.viewportWidth,
    };
    const bar = gantt.core.getBarRect('z')!;
    expect(bar.x).toBeGreaterThanOrEqual(left);
    expect(bar.x + bar.width).toBeLessThanOrEqual(right);
  });

  it('FR-SCROLL-4: a button that goes while it has the focus gives it to the chart', () => {
    const { chart, button, goTo, settle } = create();
    goTo('2026-11-01');
    settle();
    button()?.focus();
    goTo('2026-03-01');
    expect(document.activeElement).toBe(chart.querySelector('.gantt__scroller'));
  });

  it('FR-SCROLL-4: only the rows in view count, so it also shows after a vertical scroll', () => {
    const far = Array.from({ length: 30 }, (_, i) => ({
      id: `late${String(i)}`,
      name: `Late ${String(i)}`,
      start: '2026-07-06',
      end: '2026-07-10',
    }));
    const { gantt, frames, button, shown, settle } = create({ tasks: [...TASKS, ...far] });
    gantt.scrollToTask('late20', { align: false, alignY: 'start', behavior: 'instant' });
    frames.step();
    settle();
    expect(shown()).toBe(true);
    expect(button()?.getAttribute('data-side')).toBe('end');
  });

  it('FR-SCROLL-4: it keeps its side while the other one is only a little nearer', () => {
    const { gantt, frames } = create();
    const near = gantt.core.getBarRect('b')!;
    const far = gantt.core.getBarRect('z')!;
    const { viewportWidth } = gantt.core.getSnapshot().timeline;
    // The view half way between the two, then 10 px nearer to the later one.
    const middle = (near.x + near.width + far.x - viewportWidth) / 2;
    gantt.core.scroll({ left: middle + 10, top: 0 });
    frames.step();
    const snapshot = gantt.core.getSnapshot();
    expect(tasksOutOfView(snapshot)?.side).toBe('end');
    expect(tasksOutOfView(snapshot, 'start')?.side).toBe('start');
    expect(tasksOutOfView(snapshot, 'end')?.side).toBe('end');
  });

  it('FR-SCROLL-4: `display.backToTasks: false` draws none, and it can be switched at any time', () => {
    const { gantt, frames, button, shown, goTo, settle } = create({
      display: { backToTasks: false },
    });
    goTo('2026-11-01');
    settle();
    expect(button()).toBeNull();
    gantt.setOptions({ display: { backToTasks: true } });
    frames.step();
    settle();
    expect(shown()).toBe(true);
    gantt.setOptions({ display: { backToTasks: false } });
    frames.step();
    expect(shown()).toBe(false);
  });

  it('FR-I18N-2: its text is `strings.backToTasks`, also when changed while it shows', () => {
    const { gantt, frames, button, goTo, settle } = create({
      strings: { backToTasks: 'До задач' },
    });
    goTo('2026-11-01');
    settle();
    expect(button()?.textContent).toBe('←До задач');
    gantt.setOptions({ strings: { backToTasks: 'Zurück' } });
    frames.step();
    expect(button()?.textContent).toBe('←Zurück');
  });

  it.each([
    ['prefers', true, 'instant'],
    ['has no preference for', false, 'smooth'],
  ])('FR-SCROLL-4: a user who %s reduced motion is scrolled accordingly', (_, reduce, behavior) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: reduce,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { gantt, button, goTo, settle } = create({
      scroll: { initial: '2026-03-01', behavior: 'smooth' },
    });
    goTo('2026-11-01');
    settle();
    button()?.click();
    expect(gantt.core.getSnapshot().scrollRequest?.behavior).toBe(behavior);
  });

  it('FR-SCROLL-4: if the way there is interrupted, the button comes back', () => {
    const { button, shown, goTo, settle } = create();
    goTo('2026-11-01');
    settle();
    button()?.click();
    // Another scroll before the first one is drawn: it never arrives.
    goTo('2026-10-01');
    settle();
    expect(shown()).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(shown()).toBe(true);
  });

  it('FR-SCROLL-4: a chart without tasks has no button', () => {
    const { button, goTo, settle } = create({ tasks: [] });
    goTo('2026-11-01');
    settle();
    expect(button()).toBeNull();
  });

  it('FR-SCROLL-4: destroy leaves no listener and no timer behind', () => {
    const { gantt, goTo } = create();
    goTo('2026-11-01');
    gantt.destroy();
    expect(vi.getTimerCount()).toBe(0);
    expect(tracker.alive()).toEqual([]);
  });
});
