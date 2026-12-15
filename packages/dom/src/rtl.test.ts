import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BACK_DELAY_MS } from './back-to-tasks';
import { createGantt, type Gantt } from './create-gantt';
import { inlineKey, inlineScrollOf, isInlineRtl, scrollInlineTo } from './dom-utils';
import { inlineX, measureFrame, type PointerFrame } from './dom-utils/pointer';
import type { GanttOptions } from './options';
import { startEdgeOf } from './shared';
import { createTaskList } from './task-list';
import type { ListenerTracker, ManualFrames } from './testing';
import { createContainer, createManualFrames, stubScrollerSize, trackListeners } from './testing';
import { createToolbar } from './toolbar';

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
  document.body.replaceChildren();
});

const TASKS = [
  { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06' },
  { id: 'b', name: 'Bravo', start: '2026-03-09', end: '2026-03-11' },
  { id: 'z', name: 'Zulu', start: '2026-07-06', end: '2026-07-10' },
];

interface Fixture {
  readonly gantt: Gantt;
  readonly frames: ManualFrames;
  readonly chart: HTMLElement;
  readonly root: HTMLElement;
  readonly scroller: HTMLElement;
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
  return {
    gantt,
    frames,
    chart,
    root: chart.querySelector<HTMLElement>('.gantt')!,
    scroller: chart.querySelector<HTMLElement>('.gantt__scroller')!,
  };
}

describe('the inline axis of a scroll container', () => {
  it('FR-I18N-3: a container that says dir="rtl" counts its scroll back from zero', () => {
    const ltr = document.createElement('div');
    const rtl = document.createElement('div');
    rtl.setAttribute('dir', 'rtl');
    ltr.scrollLeft = 120;
    rtl.scrollLeft = -120;

    expect(isInlineRtl(ltr)).toBe(false);
    expect(isInlineRtl(rtl)).toBe(true);
    expect(inlineScrollOf(ltr)).toBe(ltr.scrollLeft);
    expect(inlineScrollOf(rtl)).toBe(-rtl.scrollLeft);
    // A written `dir="ltr"` is a left-to-right container as well.
    ltr.setAttribute('dir', 'ltr');
    expect(isInlineRtl(ltr)).toBe(false);
  });

  it('FR-I18N-3: scrollInlineTo asks for a negative offset of a right-to-left container, instantly', () => {
    const ltr = document.createElement('div');
    const rtl = document.createElement('div');
    rtl.setAttribute('dir', 'rtl');
    const asked: unknown[] = [];
    ltr.scrollTo = ((options: unknown) => asked.push(options));
    rtl.scrollTo = ((options: unknown) => asked.push(options));

    scrollInlineTo(ltr, 300, { top: 40 });
    scrollInlineTo(rtl, 300, { top: 40, behavior: 'smooth' });
    scrollInlineTo(rtl, undefined, { top: 10 });

    expect(asked).toEqual([
      { left: 300, top: 40, behavior: 'instant' },
      { left: -300, top: 40, behavior: 'smooth' },
      { left: undefined, top: 10, behavior: 'instant' },
    ]);
  });

  it('FR-I18N-3: the arrow keys swap in a chart that runs right to left, and no other key does', () => {
    expect(inlineKey('ArrowLeft', 'rtl')).toBe('ArrowRight');
    expect(inlineKey('ArrowRight', 'rtl')).toBe('ArrowLeft');
    expect(inlineKey('ArrowLeft', 'ltr')).toBe('ArrowLeft');
    expect(inlineKey('ArrowRight', 'ltr')).toBe('ArrowRight');
    for (const key of [
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
      'PageDown',
      'Enter',
      'F2',
      'Escape',
    ]) {
      expect(inlineKey(key, 'rtl')).toBe(key);
    }
  });

  it('FR-I18N-3: an offset from the start edge goes to the right side in a chart that runs right to left', () => {
    expect(startEdgeOf('ltr')).toBe('left');
    expect(startEdgeOf('rtl')).toBe('right');
  });
});

describe('the pointer in a chart that runs right to left', () => {
  const frame = (rtl: boolean, scaleX = 1): PointerFrame => ({
    left: 100,
    top: 20,
    width: 500,
    height: 300,
    scaleX,
    scaleY: 1,
    bodyTop: 0,
    ...(rtl && { rtl: true }),
  });

  it('FR-I18N-3: inlineX counts from the right edge, and from the left one in a chart left to right', () => {
    expect(inlineX(130, frame(false))).toBe(30);
    expect(inlineX(570, frame(true))).toBe(30);
    // The scaled page: the frame's width is the layout width, `scaleX` what the page makes of it.
    expect(inlineX(100 + 500 * 2 - 60, frame(true, 2))).toBe(30);
    expect(inlineX(100 + 60, frame(false, 2))).toBe(30);
  });

  it('FR-I18N-3: measureFrame marks the frame of a right-to-left scroller, and only that one', () => {
    const scroller = document.createElement('div');
    document.body.append(scroller);
    expect(measureFrame(scroller)).not.toHaveProperty('rtl');
    scroller.setAttribute('dir', 'rtl');
    expect(measureFrame(scroller)).toHaveProperty('rtl', true);
  });
});

describe('a chart that runs right to left', () => {
  it('FR-I18N-3: dir="rtl" is on the root, the scroller and the header pin, and a chart to the left has no dir at all', () => {
    const ltr = create();
    expect(ltr.root.hasAttribute('dir')).toBe(false);
    expect(ltr.scroller.hasAttribute('dir')).toBe(false);

    const rtl = create({ direction: 'rtl', layout: { height: 'auto' } });
    expect(rtl.root.getAttribute('dir')).toBe('rtl');
    expect(rtl.scroller.getAttribute('dir')).toBe('rtl');
    expect(rtl.chart.querySelector('.gantt__pin')?.getAttribute('dir')).toBe('rtl');
  });

  it("FR-I18N-3: 'auto' follows the locale, and setOptions turns the chart over and back", () => {
    const { gantt, frames, root, scroller } = create({ direction: 'auto', locale: 'ar' });
    expect(root.getAttribute('dir')).toBe('rtl');

    gantt.setOptions({ locale: 'en' });
    frames.step();
    expect(root.hasAttribute('dir')).toBe(false);
    expect(scroller.hasAttribute('dir')).toBe(false);

    gantt.setOptions({ direction: 'rtl' });
    frames.step();
    expect(root.getAttribute('dir')).toBe('rtl');
    gantt.setOptions({ direction: 'ltr' });
    frames.step();
    expect(root.hasAttribute('dir')).toBe(false);
  });

  it("FR-I18N-3: a header cell is placed from the right (and from the left in a chart to the left), as far as the core's x says", () => {
    const rtl = create({ direction: 'rtl' });
    const cell = rtl.chart.querySelector<HTMLElement>('.gantt__header-cell')!;
    expect(cell.style.right).not.toBe('');
    expect(cell.style.left).toBe('');

    const ltr = create();
    const plain = ltr.chart.querySelector<HTMLElement>('.gantt__header-cell')!;
    expect(plain.style.left).not.toBe('');
    expect(plain.style.right).toBe('');
  });

  it('FR-I18N-3: the numbers of the core do not mirror, whichever way the chart runs', () => {
    const rtl = create({ direction: 'rtl' });
    const ltr = create();
    expect(rtl.gantt.getBarRect('b')).toEqual(ltr.gantt.getBarRect('b'));
    expect(rtl.gantt.core.getSnapshot().timeline.scrollLeft).toBe(
      ltr.gantt.core.getSnapshot().timeline.scrollLeft,
    );
  });

  it('FR-I18N-3: a text label is drawn from zero, turned back by the stylesheet from its place and anchor', () => {
    const rtl = create({ direction: 'rtl', tasks: [TASKS[0]!], display: { barLabel: 'inside' } });
    const label = rtl.chart.querySelector<SVGTextElement>('text.gantt__bar-label')!;
    const rect = rtl.gantt.getBarRect('a')!;
    expect(label.getAttribute('x')).toBe('0');
    expect(label.hasAttribute('text-anchor')).toBe(false);
    expect(label.style.getPropertyValue('--_gantt-label-at')).toBe(
      `${String(rect.x + rect.width / 2)}px`,
    );
    // Inside the label is centred on its anchor: half of its own width goes before it.
    expect(label.style.getPropertyValue('--_gantt-label-k')).toBe('0.5');

    const ltr = create({ tasks: [TASKS[0]!], display: { barLabel: 'inside' } });
    const plain = ltr.chart.querySelector<SVGTextElement>('text.gantt__bar-label')!;
    expect(plain.getAttribute('x')).toBe(String(rect.x + rect.width / 2));
    expect(plain.getAttribute('text-anchor')).toBe('middle');
    expect(plain.style.getPropertyValue('--_gantt-label-at')).toBe('');
    expect(plain.style.getPropertyValue('--_gantt-label-k')).toBe('');
  });

  it('FR-I18N-3: switching the direction draws the labels again', () => {
    const { gantt, frames, chart } = create({
      tasks: [TASKS[0]!],
      display: { barLabel: 'inside' },
    });
    const label = (): SVGTextElement =>
      chart.querySelector<SVGTextElement>('text.gantt__bar-label')!;
    expect(label().getAttribute('text-anchor')).toBe('middle');

    gantt.setOptions({ direction: 'rtl' });
    frames.step();
    expect(label().getAttribute('x')).toBe('0');
    expect(label().hasAttribute('text-anchor')).toBe(false);

    gantt.setOptions({ direction: 'ltr' });
    frames.step();
    expect(label().getAttribute('text-anchor')).toBe('middle');
    expect(label().style.getPropertyValue('--_gantt-label-at')).toBe('');
  });

  it('FR-I18N-3, FR-SCROLL-4: the arrow of the button back to tasks points where the tasks are on the screen', () => {
    for (const [direction, tasksAt] of [
      ['ltr', '←'],
      ['rtl', '→'],
    ] as const) {
      const { gantt, frames, chart } = create({ direction });
      gantt.scrollToDate('2026-11-01', { behavior: 'instant' });
      frames.step();
      vi.advanceTimersByTime(BACK_DELAY_MS);
      const button = chart.querySelector<HTMLButtonElement>('.gantt__back')!;
      // Scrolled past the tasks, which are at the start: left in a chart to the left.
      expect(button.getAttribute('data-side'), direction).toBe('start');
      expect(button.querySelector('.gantt__back-arrow')?.textContent, direction).toBe(tasksAt);
    }
  });
});

describe('the list and the toolbar of a chart that runs right to left', () => {
  it('FR-I18N-3: the list has dir="rtl" only when the chart runs that way', () => {
    for (const direction of ['ltr', 'rtl'] as const) {
      const frames = createManualFrames();
      const chart = createContainer();
      const side = createContainer();
      const gantt = createGantt(chart, { tasks: TASKS, direction, renderer: { frames } });
      createTaskList(side, gantt);
      frames.step();
      const list = side.querySelector('.gantt-task-list')!;
      expect(list.getAttribute('dir'), direction).toBe(direction === 'rtl' ? 'rtl' : null);
    }
  });

  it('FR-I18N-3: the toolbar has dir="rtl" and its arrows go where they point', () => {
    const frames = createManualFrames();
    const chart = createContainer();
    const bar = createContainer();
    const gantt = createGantt(chart, { tasks: TASKS, direction: 'rtl', renderer: { frames } });
    createToolbar(bar, gantt);
    frames.step();
    const toolbar = bar.querySelector<HTMLElement>('.gantt-toolbar')!;
    expect(toolbar.getAttribute('dir')).toBe('rtl');
    const items = [...toolbar.querySelectorAll<HTMLElement>('[data-item]')];
    items[0]!.focus();
    items[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(document.activeElement).toBe(items[1]);
    items[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement).toBe(items[0]);
  });
});
