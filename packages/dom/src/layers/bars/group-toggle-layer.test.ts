import { createGanttCore, type GanttCore, type Task } from '@ganttlane/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createLayerHarness } from '../../testing';
import { createHoldAtEdge } from './edge-hold';
import { createBarsLayer } from './index';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

type Display = NonNullable<Parameters<typeof createLayerHarness>[1]>;

/** At 40 px a day: a group of 480 px, one of 40 px, one of 120 px and a task without children. */
const TASKS: readonly Task[] = [
  { id: 'wide', name: 'Wide', start: '2026-03-02', end: '2026-03-13' },
  { id: 'wide-1', name: 'One', parentId: 'wide', start: '2026-03-02', end: '2026-03-04' },
  { id: 'narrow', name: 'Narrow', start: '2026-03-02', end: '2026-03-02' },
  { id: 'narrow-1', name: 'Two', parentId: 'narrow', start: '2026-03-02', end: '2026-03-02' },
  { id: 'mid', name: 'Mid', start: '2026-03-02', end: '2026-03-04' },
  { id: 'mid-1', name: 'Three', parentId: 'mid', start: '2026-03-02', end: '2026-03-03' },
  { id: 'leaf', name: 'Leaf', start: '2026-03-02', end: '2026-03-13' },
];

/** What every label is estimated at, and the margin a label inside keeps. */
const LABEL = 100;
const PAD = 5;

interface Setup {
  readonly core: GanttCore;
  draw(): void;
  scrollTo(left: number): void;
  setDisplay(display: Display): void;
  bar(id: string): SVGElement;
  /** The bar of a task, `null` where it is not drawn. */
  row(id: string): SVGElement | null;
  toggle(id: string): SVGElement | null;
  label(id: string): SVGElement;
  /** What an action did to the DOM of the layer. */
  watch(action: () => void): MutationRecord[];
}

function setup(display: Display = {}): Setup {
  const core = createGanttCore({
    tasks: TASKS,
    now: () => '2026-03-04',
    scroll: { initial: 'start', behavior: 'instant' },
  });
  core.setViewport({ width: 300, height: 400 });
  const harness = createLayerHarness('bars', display);
  const layer = createBarsLayer({ measureText: () => LABEL });
  layer.mount(harness.context);
  const draw = (): void => {
    layer.update(core.getSnapshot(), undefined);
  };
  draw();
  cleanups.push(() => {
    layer.destroy();
    core.destroy();
  });
  const bar = (id: string): SVGElement =>
    harness.root.querySelector<SVGElement>(`.gantt__bar[data-task-id="${id}"]`)!;
  return {
    core,
    draw,
    scrollTo(left) {
      core.scroll({ left, top: 0 });
      draw();
    },
    setDisplay(patch) {
      harness.setDisplay(patch);
      draw();
    },
    bar,
    row: (id) => harness.root.querySelector<SVGElement>(`.gantt__bar[data-task-id="${id}"]`),
    toggle: (id) => bar(id).querySelector<SVGElement>('.gantt__toggle'),
    label: (id) => bar(id).querySelector<SVGElement>('.gantt__bar-label')!,
    watch(action) {
      const observer = new MutationObserver(() => undefined);
      observer.observe(harness.root, {
        subtree: true,
        attributes: true,
        childList: true,
        characterData: true,
      });
      action();
      return observer.takeRecords();
    },
  };
}

/** The hit area of a toggle: where a press on it lands, in the coordinates of the chart's drawing. */
const hitOf = (toggle: SVGElement): Record<'x' | 'y' | 'width' | 'height', number> => {
  const room = toggle.querySelector('foreignObject')!;
  const hit = toggle.querySelector('.gantt__toggle-hit')!;
  const read = (node: Element, name: string): number => Number(node.getAttribute(name));
  return {
    x: read(room, 'x'),
    y: read(room, 'y'),
    width: read(hit, 'width'),
    height: read(hit, 'height'),
  };
};

/** What of a toggle the browser moves: the HTML element its drawing is in. */
const holderOf = (toggle: SVGElement): HTMLElement =>
  toggle.querySelector<HTMLElement>('foreignObject > div')!;

describe('bars layer: the toggle of a group (FR-ROW-8)', () => {
  it('FR-ROW-8: a group has one, as tall as its bar; a task without children has none', () => {
    const chart = setup();
    for (const id of ['wide', 'narrow', 'mid']) expect(chart.toggle(id), id).not.toBeNull();
    expect(chart.toggle('wide-1')).toBeNull();
    expect(chart.toggle('leaf')).toBeNull();
    const { x, y, height } = chart.core.getBarRect('wide')!;
    expect(hitOf(chart.toggle('wide')!)).toEqual({ x, y, width: 22, height });
    // Not a part of the bar for a screen reader: the bar says whether it is open.
    expect(chart.toggle('wide')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('FR-ROW-8: it says whether the group is open, and follows the core when it is not', () => {
    const chart = setup();
    expect(chart.toggle('wide')!.hasAttribute('data-open')).toBe(true);
    const open = chart.toggle('wide')!.querySelector('path')!.getAttribute('d');
    chart.core.collapse('wide');
    chart.draw();
    expect(chart.toggle('wide')!.hasAttribute('data-open')).toBe(false);
    expect(chart.toggle('wide')!.querySelector('path')!.getAttribute('d')).not.toBe(open);
    expect(chart.row('wide-1')).toBeNull();
    expect(chart.toggle('narrow')!.hasAttribute('data-open')).toBe(true);
    chart.core.expand('wide');
    chart.draw();
    expect(chart.toggle('wide')!.hasAttribute('data-open')).toBe(true);
  });

  it('FR-ROW-8: it is part of the bar, between the label and the handles', () => {
    const chart = setup();
    const order = [...chart.bar('wide').children].map((child) => child.getAttribute('class'));
    const at = (name: string): number => order.indexOf(name);
    expect(at('gantt__bar-label')).toBeGreaterThan(-1);
    expect(at('gantt__toggle')).toBe(at('gantt__bar-label') + 1);
    expect(at('gantt__handle')).toBeGreaterThan(at('gantt__toggle'));
    expect(at('gantt__link-handle')).toBeGreaterThan(at('gantt__toggle'));
    expect(order.slice(0, 4)).toEqual([
      'gantt__bar-track',
      'gantt__bar-progress',
      'gantt__bar-border',
      'gantt__bar-label',
    ]);
  });

  it('FR-ROW-8: a bar too narrow for it has it before the bar, outside', () => {
    const chart = setup();
    const { x } = chart.core.getBarRect('narrow')!;
    expect(chart.toggle('narrow')!.getAttribute('data-placement')).toBe('outside');
    expect(hitOf(chart.toggle('narrow')!).x).toBe(x - 46);
    expect(chart.toggle('wide')!.getAttribute('data-placement')).toBe('inside');
    // Still a child of the bar, which is how the pointer finds the task.
    expect(chart.toggle('narrow')!.closest('.gantt__bar')!.getAttribute('data-task-id')).toBe(
      'narrow',
    );
  });

  it('FR-ROW-8: with keyboard.barFocus the bar of a group says aria-expanded, and only then', () => {
    const plain = setup({ barFocus: false });
    expect(plain.bar('wide').hasAttribute('aria-expanded')).toBe(false);
    const focusable = setup({ barFocus: true });
    expect(focusable.bar('wide').getAttribute('aria-expanded')).toBe('true');
    expect(focusable.bar('leaf').hasAttribute('aria-expanded')).toBe(false);
    focusable.core.collapse('wide');
    focusable.draw();
    expect(focusable.bar('wide').getAttribute('aria-expanded')).toBe('false');
    expect(focusable.bar('wide').getAttribute('role')).toBe('button');
  });

  it('FR-ROW-8: groupToggle: false draws none and leaves the bar as any other', () => {
    const chart = setup({ barFocus: true, groupToggle: false });
    expect(chart.toggle('wide')).toBeNull();
    expect(chart.bar('wide').hasAttribute('aria-expanded')).toBe(false);
    const { x, width } = chart.core.getBarRect('wide')!;
    expect(Number(chart.label('wide').getAttribute('x'))).toBe(x + width / 2);
    // Set later, it comes and goes.
    chart.setDisplay({ groupToggle: true });
    expect(chart.toggle('wide')).not.toBeNull();
    expect(chart.bar('wide').getAttribute('aria-expanded')).toBe('true');
    chart.setDisplay({ groupToggle: false });
    expect(chart.toggle('wide')).toBeNull();
    expect(chart.bar('wide').hasAttribute('aria-expanded')).toBe(false);
  });

  it('FR-ROW-8: a label inside is centred in what the toggle leaves, and goes outside when that is too small', () => {
    const chart = setup();
    const wide = chart.core.getBarRect('wide')!;
    expect(chart.label('wide').getAttribute('data-placement')).toBe('inside');
    expect(Number(chart.label('wide').getAttribute('x'))).toBe(wide.x + 22 + (wide.width - 22) / 2);
    // 120 px: the label (100 + 2 × 5) fits the bar, but not the 98 px past the toggle.
    const mid = chart.core.getBarRect('mid')!;
    expect(mid.width).toBe(120);
    expect(LABEL + 2 * PAD).toBeLessThanOrEqual(mid.width);
    expect(chart.label('mid').getAttribute('data-placement')).toBe('outside');
    // The task without a toggle keeps the whole bar.
    const leaf = chart.core.getBarRect('leaf')!;
    expect(Number(chart.label('leaf').getAttribute('x'))).toBe(leaf.x + leaf.width / 2);
  });

  it('FR-ROW-8: barLabel: none leaves the toggle alone on the bar', () => {
    const chart = setup({ barLabel: 'none' });
    expect(chart.toggle('wide')).not.toBeNull();
    expect(chart.bar('wide').querySelector('.gantt__bar-label')).toBeNull();
  });

  it('FR-ROW-8: without a sheet it is a line over a hit area, and takes no outline or dashes from the bar', () => {
    const chart = setup();
    const group = chart.toggle('wide')!;
    // A selected, invalid or conflicting bar sets its stroke on the bar, which the toggle inherits.
    expect(group.getAttribute('stroke')).toBe('none');
    expect(group.querySelector('.gantt__toggle-hit')!.getAttribute('fill')).toBe('transparent');
    const icon = group.querySelector('.gantt__toggle-icon')!;
    expect(icon.getAttribute('fill')).toBe('none');
    expect(icon.getAttribute('stroke')).toBe('currentColor');
    expect(icon.getAttribute('stroke-dasharray')).toBe('none');
    // The room it is held in lies over the bar and takes no press from it: the hit area alone does.
    expect(group.querySelector('foreignObject')!.getAttribute('pointer-events')).toBe('none');
    expect(group.querySelector('.gantt__toggle-hit')!.getAttribute('pointer-events')).toBe('all');
  });

  describe('while the start of the bar is scrolled out of view', () => {
    it('FR-ROW-8: the toggle is held at the edge, the label is cut where it ends', () => {
      const chart = setup();
      const { x } = chart.core.getBarRect('wide')!;
      chart.scrollTo(x + 200);
      expect(hitOf(chart.toggle('wide')!).x).toBe(x + 200);
      const label = chart.label('wide');
      expect(label.hasAttribute('data-clipped')).toBe(true);
      expect(label.style.getPropertyValue('--gantt-bar-label-clip')).toBe(`${String(x + 222)}px`);
      expect(label.style.getPropertyValue('--gantt-bar-label-x')).toBe(
        `${String(label.getAttribute('x'))}px`,
      );
      // Without `stickyBarLabels` the label scrolls with the bar.
      expect(label.hasAttribute('data-stuck')).toBe(false);
      chart.scrollTo(x - 10);
      expect(hitOf(chart.toggle('wide')!).x).toBe(x);
      expect(chart.label('wide').hasAttribute('data-clipped')).toBe(false);
      expect(chart.label('wide').style.getPropertyValue('--gantt-bar-label-clip')).toBe('');
      expect(chart.label('wide').style.getPropertyValue('--gantt-bar-label-x')).toBe('');
    });

    it('FR-ROW-8: the end of the bar takes it away: it stays inside the end', () => {
      const chart = setup();
      const { x, width } = chart.core.getBarRect('wide')!;
      chart.scrollTo(x + width - 10);
      expect(hitOf(chart.toggle('wide')!).x).toBe(x + width - 22);
      // A little farther the bar is still in the window, and the toggle where it was.
      chart.scrollTo(x + width + 20);
      expect(hitOf(chart.toggle('wide')!).x).toBe(x + width - 22);
    });

    it('FR-ROW-8, FR-BAR-8: a sticky label is held past the toggle, not under it', () => {
      const chart = setup({ stickyBarLabels: true });
      const { x, width } = chart.core.getBarRect('wide')!;
      chart.scrollTo(x + 300);
      const label = chart.label('wide');
      expect(label.hasAttribute('data-stuck')).toBe(true);
      // A text that is moved is cut from its own box, since a clip moves with its `translate`: the
      // sheet is told where the toggle ends and where the anchor of the text is.
      expect(label.hasAttribute('data-clipped')).toBe(true);
      expect(label.style.getPropertyValue('--gantt-bar-label-clip')).toBe(`${String(x + 322)}px`);
      expect(label.style.getPropertyValue('--gantt-bar-label-x')).toBe(
        `${String(label.getAttribute('x'))}px`,
      );
      // The room starts 22 px into the bar: the toggle's place at the edge pushes it by the rest.
      expect(label.style.getPropertyValue('--gantt-bar-label-shift')).toBe(
        `${String(300 + 22 - 22)}px`,
      );
      expect(label.style.getPropertyValue('--gantt-bar-label-room')).toBe(
        `${String(width - 22 - 2 * PAD)}px`,
      );
    });

    it('FR-ROW-8: a toggle before a narrow bar scrolls with its bar', () => {
      const chart = setup();
      const { x } = chart.core.getBarRect('narrow')!;
      chart.scrollTo(x + 20);
      expect(hitOf(chart.toggle('narrow')!).x).toBe(x - 46);
    });
  });

  describe('where the browser has scroll-driven animations', () => {
    interface Held {
      readonly element: Element;
      readonly frames: PropertyIndexedKeyframes;
      readonly options: KeyframeAnimationOptions;
      ended: boolean;
    }
    let holds: Held[];

    beforeEach(() => {
      holds = [];
      vi.stubGlobal(
        'ScrollTimeline',
        class {
          constructor(readonly options: ScrollTimelineOptions) {}
        },
      );
      Element.prototype.animate = function (this: Element, frames, options) {
        const held: Held = {
          element: this,
          frames: frames as PropertyIndexedKeyframes,
          options: options as KeyframeAnimationOptions,
          ended: false,
        };
        holds.push(held);
        return { cancel: () => (held.ended = true) } as unknown as Animation;
      };
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      delete (Element.prototype as Partial<Element>).animate;
    });
    const alive = (): Held[] => holds.filter((held) => !held.ended);

    it('FR-ROW-8: the browser moves the toggle with the scroll: it is drawn at its home and not again', () => {
      const chart = setup();
      const { x, width } = chart.core.getBarRect('wide')!;
      chart.scrollTo(x - 50);
      const toggle = chart.toggle('wide')!;
      const holder = holderOf(toggle);
      const held = alive().filter((one) => one.element === holder);
      expect(held).toHaveLength(1);
      expect(held[0]!.frames.transform).toEqual([
        'translateX(0px)',
        `translateX(${String(width - 22)}px)`,
      ]);
      // A pixel at a time, half a pixel early: where the browser rounds the scroll.
      expect(held[0]!.options).toMatchObject({
        rangeStart: `${String(x - 0.5)}px`,
        rangeEnd: `${String(x + width - 22 - 0.5)}px`,
        easing: `steps(${String(width - 22)})`,
        fill: 'both',
      });
      // What is in a foreignObject is clipped to it: it covers the whole way.
      expect(Number(toggle.querySelector('foreignObject')!.getAttribute('width'))).toBe(width);

      chart.scrollTo(x + 200);
      expect(hitOf(toggle).x).toBe(x);
      expect(alive().filter((one) => one.element === holder)).toEqual(held);
      // The label is cut where the toggle is seen.
      expect(chart.label('wide').style.getPropertyValue('--gantt-bar-label-clip')).toBe(
        `${String(x + 222)}px`,
      );
    });

    it('FR-ROW-8: on a dense screen it moves by device pixels, from a whole one, wherever the bar starts', () => {
      vi.stubGlobal('devicePixelRatio', 2);
      const hold = createHoldAtEdge(document.createElement('div'))!;
      hold(document.createElement('div'), 100.3, 50);
      const { frames, options } = alive()[0]!;
      const at = (frames.transform as string[]).map((value) => Number.parseFloat(value.slice(11)));
      // 100.3 px is 200.6 device pixels: from the 201st to the 300th.
      expect(at[0]).toBeCloseTo(0.2);
      expect(at[1]).toBeCloseTo(49.7);
      expect(options).toMatchObject({
        rangeStart: '100.25px',
        rangeEnd: '149.75px',
        easing: 'steps(99)',
      });
    });

    it('FR-ROW-8: a bar far from the edge has none, and none outlives the toggle or the chart', () => {
      const chart = setup();
      const { x } = chart.core.getBarRect('wide')!;
      chart.scrollTo(x + 10);
      const toggle = chart.toggle('wide')!;
      const holder = holderOf(toggle);
      const has = (): boolean => alive().some((one) => one.element === holder);
      expect(has()).toBe(true);
      expect(holder.style.willChange).toBe('transform');

      chart.setDisplay({ groupToggle: false });
      expect(alive()).toEqual([]);
      expect(holder.style.willChange).toBe('');

      chart.setDisplay({ groupToggle: true });
      expect(alive().length).toBeGreaterThan(0);
      cleanups.splice(0).forEach((run) => {
        run();
      });
      expect(alive()).toEqual([]);
    });
  });

  describe('cost', () => {
    it('FR-ROW-8: a scroll that moves no toggle touches nothing', () => {
      const chart = setup();
      const { x } = chart.core.getBarRect('wide')!;
      chart.scrollTo(x - 10);
      const records = chart.watch(() => {
        chart.scrollTo(x - 4);
        chart.scrollTo(x - 10);
      });
      expect(records).toEqual([]);
    });

    it('FR-ROW-8: a scroll that moves a toggle writes only that toggle, and nothing once it rests at the end', () => {
      const chart = setup();
      const { x, width } = chart.core.getBarRect('wide')!;
      chart.scrollTo(x + 100);
      const moving = chart.watch(() => {
        chart.scrollTo(x + 110);
      });
      expect(moving.length).toBeGreaterThan(0);
      const touched = new Set(
        moving.map((record) => (record.target as Element).closest('.gantt__bar')),
      );
      expect([...touched].map((bar) => bar?.getAttribute('data-task-id'))).toEqual(['wide']);
      chart.scrollTo(x + width + 20);
      // Still in the window, with the toggle at the end of its bar: it has nowhere to go.
      expect(chart.toggle('wide')).not.toBeNull();
      const resting = chart.watch(() => {
        chart.scrollTo(x + width + 25);
      });
      expect(resting).toEqual([]);
    });
  });
});
