import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createGantt, type Gantt } from './create-gantt';
import type { GanttOptions } from './options';
import { createContainer, createManualFrames, stubScrollerSize } from './testing';

// 2026-03-02 is a Monday; the day mode draws 40 px per day.
const TASKS = [
  { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06' },
  { id: 'b', name: 'Bravo', start: '2026-04-20', end: '2026-04-24' },
];

/** A wheel event; happy-dom's own leaves out the fields of a mouse event. */
function wheelEvent(deltaY: number, ctrlKey = true, clientX = 200): WheelEvent {
  const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
  Object.defineProperties(event, { ctrlKey: { value: ctrlKey }, clientX: { value: clientX } });
  return event;
}

beforeEach(() => {
  stubScrollerSize(800, 300);
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function create(options: Partial<GanttOptions> = {}) {
  const frames = createManualFrames();
  const container = createContainer();
  const gantt: Gantt = createGantt(container, {
    tasks: TASKS,
    now: () => '2026-03-04',
    zoom: { wheel: true, pinch: true },
    scroll: { initial: '2026-03-16', behavior: 'instant' },
    renderer: { frames },
    ...options,
  });
  frames.step();
  const root = container.querySelector<HTMLElement>('.gantt')!;
  const scroller = container.querySelector<HTMLElement>('.gantt__scroller')!;
  const scale = (): number => gantt.core.getSnapshot().timeline.scale.pxPerDay;
  /** The date under a viewport x. */
  const dateAt = (x: number): number => {
    const { timeline } = gantt.core.getSnapshot();
    return timeline.scale.xToDate(timeline.scrollLeft + x);
  };
  const wheel = (deltaY: number, ctrlKey = true): WheelEvent => {
    const event = wheelEvent(deltaY, ctrlKey);
    scroller.dispatchEvent(event);
    frames.step();
    return event;
  };
  const touch = (type: string, ...points: (readonly [number, number])[]): void => {
    const event = new Event(type, { bubbles: true });
    const touches = points.map(([clientX, clientY]) => ({ clientX, clientY, target: scroller }));
    Object.defineProperty(event, 'touches', { value: touches });
    scroller.dispatchEvent(event);
    frames.step();
  };
  return { gantt, container, root, scroller, scale, dateAt, wheel, touch, frames };
}

describe('zoom.wheel: Ctrl + wheel (FR-SCALE-7)', () => {
  it('FR-SCALE-7: zooms around the pointer and takes the event from the page', () => {
    const { scale, dateAt, wheel } = create();
    const under = dateAt(200);
    expect(wheel(-100).defaultPrevented).toBe(true);
    // A notch counts as 25 px: exp(0.25) of 40 is 51.4, and 51 is the nearest level.
    expect(scale()).toBe(51);
    expect(dateAt(200)).toBeCloseTo(under, -4);
    wheel(100);
    expect(scale()).toBe(40);
  });

  it('FR-SCALE-7: leaves the wheel alone without Ctrl and without the option', () => {
    const plain = create();
    expect(plain.wheel(-100, false).defaultPrevented).toBe(false);
    expect(plain.scale()).toBe(40);
    const off = create({ zoom: {} });
    expect(off.wheel(-100).defaultPrevented).toBe(false);
    expect(off.scale()).toBe(40);
    // The option comes and goes with setOptions.
    off.gantt.setOptions({ zoom: { wheel: true } });
    off.frames.step();
    expect(off.wheel(-100).defaultPrevented).toBe(true);
    off.gantt.setOptions({ zoom: { wheel: false } });
    off.frames.step();
    expect(off.wheel(-100).defaultPrevented).toBe(false);
    expect(off.scale()).toBe(51);
  });

  it('FR-SCALE-7: small ticks add up while they do not reach the next level', () => {
    // Levels of whole px per day: 4 and 5 are a quarter apart.
    const { scale, wheel } = create({ viewMode: 'month' });
    for (let i = 0; i < 5; i++) wheel(-2);
    expect(scale()).toBe(4);
    for (let i = 0; i < 7; i++) wheel(-2);
    expect(scale()).toBe(5);
    // A turn starts from the scale shown.
    for (let i = 0; i < 11; i++) wheel(2);
    expect(scale()).toBe(4);
  });

  it('FR-SCALE-7: a trackpad pinch, many fractions of a px, adds up to its size', () => {
    // As Safari on macOS sends one spread of the fingers: 25 events, 67 px of deltaY in all.
    const deltas = [
      0.1, 0.8, 1.6, 2.2, 2.5, 2.8, 3.0, 3.2, 3.5, 4.4, 3.5, 3.4, 3.3, 3.2, 3.1, 3.0, 3.0, 2.9, 2.8,
      2.7, 2.6, 2.5, 2.4, 2.3, 2.2,
    ];
    const total = deltas.reduce((sum, delta) => sum + delta, 0);
    const { scale, dateAt, wheel } = create();
    const under = dateAt(200);
    for (const delta of deltas) wheel(-delta);
    expect(scale()).toBe(Math.round(40 * Math.exp(total / 100)));
    // The anchor holds through all of them, within a px of the scroller.
    expect(Math.abs(dateAt(200) - under)).toBeLessThan(86_400_000 / scale());
  });

  it('FR-SCALE-7: without limits a gesture stays within a tenth and ten times the view mode', () => {
    const { scale, wheel } = create();
    for (let i = 0; i < 40; i++) wheel(-100);
    expect(scale()).toBe(400);
    for (let i = 0; i < 40; i++) wheel(100);
    expect(scale()).toBe(4);
  });

  it('FR-SCALE-7: zoom.min and zoom.max replace the limits of the gestures', () => {
    const { scale, wheel, gantt } = create({ zoom: { wheel: true, min: 20, max: 600 } });
    for (let i = 0; i < 40; i++) wheel(-100);
    expect(scale()).toBe(600);
    for (let i = 0; i < 40; i++) wheel(100);
    expect(scale()).toBe(20);
    gantt.setOptions({ zoom: { min: undefined, max: undefined } });
    for (let i = 0; i < 40; i++) wheel(-100);
    expect(scale()).toBe(400);
  });

  it('FR-SCALE-7: a scale set from code outside the limits is not pulled back', () => {
    const { scale, wheel, gantt, frames } = create();
    gantt.zoomTo(900);
    frames.step();
    wheel(-100);
    expect(scale()).toBe(900);
    wheel(100);
    expect(scale()).toBeLessThan(900);
    expect(scale()).toBeGreaterThan(400);
  });

  it('FR-SCALE-12: the limits stay around the view mode after a zoom from code', () => {
    const { scale, wheel, gantt, frames } = create({
      viewMode: 'month',
      scheduling: { granularity: '1h' },
      zoom: { wheel: true, strict: true },
    });
    gantt.zoomTo(192);
    frames.step();
    for (let i = 0; i < 40; i++) wheel(-100);
    expect(scale()).toBe(960);
  });

  it('FR-SCALE-12: the limits are around the strict scale of the view mode', () => {
    const { scale, wheel } = create({
      viewMode: 'month',
      scheduling: { granularity: '1h' },
      zoom: { wheel: true, strict: true },
    });
    expect(scale()).toBe(96);
    for (let i = 0; i < 40; i++) wheel(-100);
    expect(scale()).toBe(960);
  });
});

describe('zoom.pinch: two fingers (FR-SCALE-7)', () => {
  it('FR-SCALE-7: scales with the distance, around the point between the fingers', () => {
    const { scale, dateAt, touch, scroller, gantt } = create();
    expect(scroller.hasAttribute('data-pinch')).toBe(true);
    // The first finger is dragging the first bar.
    gantt.zoomTo(40);
    const bar = gantt.core.getSnapshot().layout.getBarRect('a')!;
    const at = { pointerId: 1, pointerType: 'touch' as const, y: bar.y + bar.height / 2 };
    const x = bar.x + bar.width / 2;
    gantt.core.send({ type: 'down', ...at, x, time: 0 });
    gantt.core.send({ type: 'move', ...at, x: x + 90, time: 600 });
    expect(gantt.core.getSnapshot().feedback.phase).not.toBe('idle');
    touch('touchstart', [100, 50]);
    const under = dateAt(200);
    touch('touchstart', [100, 50], [300, 50]);
    expect(gantt.core.getSnapshot().feedback.phase).toBe('idle');
    touch('touchmove', [0, 50], [400, 50]);
    expect(scale()).toBe(80);
    expect(dateAt(200)).toBeCloseTo(under, -4);
    // Back to where it started: the scale is that of the start, not a sum of steps.
    touch('touchmove', [100, 50], [300, 50]);
    expect(scale()).toBe(40);
    touch('touchend', [100, 50]);
    touch('touchmove', [0, 50]);
    expect(scale()).toBe(40);
  });

  it('FR-SCALE-7: the date between the fingers goes with them', () => {
    const { scale, dateAt, touch } = create();
    const px = (a: number, b: number): number => (Math.abs(a - b) / 86_400_000) * scale();
    // One finger stays, the other moves away: the content under the first one stays too.
    const [still, between] = [dateAt(300), dateAt(350)];
    touch('touchstart', [300, 50]);
    touch('touchstart', [300, 50], [400, 50]);
    touch('touchmove', [300, 50], [600, 50]);
    expect(scale()).toBe(120);
    expect(px(dateAt(450), between)).toBeLessThan(1);
    expect(px(dateAt(300), still)).toBeLessThan(1);
    // Two fingers moving together carry the chart with them.
    touch('touchmove', [100, 50], [400, 50]);
    expect(scale()).toBe(120);
    expect(px(dateAt(250), between)).toBeLessThan(1);
  });

  it('FR-SCALE-7: a finger whose element is redrawn away keeps pinching', () => {
    const { scale, root, scroller, frames } = create();
    const cell = root.appendChild(document.createElement('div'));
    const touches = (type: string, a: number, b: number): void => {
      const event = new Event(type, { bubbles: true });
      const points = [
        { clientX: a, clientY: 50, target: cell },
        { clientX: b, clientY: 50, target: scroller },
      ];
      Object.defineProperty(event, 'touches', { value: points });
      scroller.dispatchEvent(event);
      frames.step();
    };
    touches('touchstart', 100, 200);
    cell.remove();
    touches('touchmove', 50, 250);
    expect(scale()).toBe(80);
    // A new pair of fingers starts over, whatever was left of the last one.
    touches('touchstart', 100, 200);
    expect(scale()).toBe(80);
  });

  it('FR-SCALE-7: three fingers and a chart without the option do not zoom', () => {
    const three = create();
    three.touch('touchstart', [100, 50], [300, 50], [200, 100]);
    three.touch('touchmove', [0, 50], [400, 50], [200, 100]);
    expect(three.scale()).toBe(40);
    const off = create({ zoom: { wheel: true } });
    expect(off.scroller.hasAttribute('data-pinch')).toBe(false);
    off.touch('touchstart', [100, 50], [300, 50]);
    off.touch('touchmove', [0, 50], [400, 50]);
    expect(off.scale()).toBe(40);
    off.gantt.setOptions({ zoom: { pinch: true } });
    off.frames.step();
    expect(off.scroller.hasAttribute('data-pinch')).toBe(true);
  });

  it('FR-API-4: destroy leaves no zoom listener', () => {
    const { gantt, root } = create();
    gantt.destroy();
    const event = wheelEvent(-100);
    root.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('zoomToFit and widened bars', () => {
  it('FR-SCALE-9: gantt.zoomToFit zooms and the chart scrolls itself', () => {
    const { gantt, scale, scroller, frames } = create();
    gantt.zoomToFit(['b']);
    frames.step();
    expect(scale()).toBe(160);
    expect(scroller.scrollLeft).toBe(gantt.core.getSnapshot().timeline.scrollLeft);
  });

  it('FR-SCALE-13: a bar thinner than zoom.minBarWidth is marked and has no resize handles', () => {
    const { container, frames, gantt } = create({
      tasks: [{ id: 's', name: 'S', start: '2026-03-16T00:00', end: '2026-03-16T06:00' }],
      viewMode: 'month',
      scheduling: { granularity: '1h' },
      editing: true,
    });
    const bar = (): SVGElement => container.querySelector<SVGElement>('.gantt__bar')!;
    expect(bar().hasAttribute('data-widened')).toBe(true);
    expect(bar().querySelectorAll('.gantt__handle')).toHaveLength(0);
    expect(bar().querySelector('.gantt__bar-track')?.getAttribute('width')).toBe('4');
    // The bar stays in view: zoom around its start.
    const { layout, timeline } = gantt.core.getSnapshot();
    gantt.zoomTo(48, { anchor: layout.getBarRect('s')!.x - timeline.scrollLeft });
    frames.step();
    expect(bar().hasAttribute('data-widened')).toBe(false);
    expect(bar().querySelectorAll('.gantt__handle').length).toBeGreaterThan(0);
  });
});
