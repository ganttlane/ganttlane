import { createGanttCore, type GanttCore, type Task } from '@ganttlane/core';
import { afterEach, describe, expect, it } from 'vitest';

import { createLayerHarness } from '../../testing';
import { createBarsLayer } from './index';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

type Display = NonNullable<Parameters<typeof createLayerHarness>[1]>;

/** Twelve days of 40 px: a bar of 480 px. */
const TASK: Task = { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-13' };

/** What every label measures, and the margin a label inside keeps. */
const LABEL = 100;
const PAD = 5;

interface Setup {
  readonly core: GanttCore;
  /** The start of the first task's bar and its width, in content px. */
  readonly x: number;
  readonly width: number;
  draw(): void;
  /** Scrolls so that this much of the first bar is out of view at its start, and draws. */
  hide(px: number): void;
  setDisplay(display: Display): void;
  label(id?: string): SVGElement;
  /** What an action did to the DOM of the layer. */
  watch(action: () => void): MutationRecord[];
}

function setup(display: Display = {}, tasks: readonly Task[] = [TASK]): Setup {
  const core = createGanttCore({ tasks, now: () => '2026-03-04' });
  core.setViewport({ width: 300, height: 400 });
  const harness = createLayerHarness('bars', { stickyBarLabels: true, ...display });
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
  const { x, width } = core.getBarRect(tasks[0]!.id)!;
  return {
    core,
    x,
    width,
    draw,
    hide(px) {
      core.scroll({ left: core.getBarRect(tasks[0]!.id)!.x + px, top: 0 });
      draw();
    },
    setDisplay(patch) {
      harness.setDisplay(patch);
      draw();
    },
    label: (id = 'a') =>
      harness.root.querySelector<SVGElement>(`[data-task-id="${id}"] .gantt__bar-label`)!,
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

/** Where a text label is and how it is anchored. */
function placed(label: Element): { x: number; anchor: string | null; stuck: boolean } {
  return {
    x: Number(label.getAttribute('x')),
    anchor: label.getAttribute('text-anchor'),
    stuck: label.hasAttribute('data-stuck'),
  };
}

describe('bars layer: sticky labels (FR-BAR-8)', () => {
  it('FR-BAR-8: a label stays centred until the edge of the view reaches it', () => {
    const chart = setup();
    const centred = { x: chart.x + chart.width / 2, anchor: 'middle', stuck: false };
    expect(chart.width).toBe(480);

    // The label starts 190 px into the bar.
    chart.hide(100);
    expect(chart.core.getSnapshot().timeline.scrollLeft).toBe(chart.x + 100);
    expect(placed(chart.label())).toEqual(centred);
  });

  it('FR-BAR-8: then it is held at the edge while the bar scrolls under it', () => {
    const chart = setup();

    chart.hide(250);
    expect(placed(chart.label())).toEqual({
      x: chart.x + 250 + PAD,
      anchor: 'start',
      stuck: true,
    });

    chart.hide(300);
    expect(placed(chart.label()).x).toBe(chart.x + 300 + PAD);
  });

  it('FR-BAR-8: the end of the bar pushes the label out of the view', () => {
    const chart = setup();

    chart.hide(450);

    expect(placed(chart.label())).toEqual({
      x: chart.x + chart.width - PAD - LABEL,
      anchor: 'start',
      stuck: true,
    });
  });

  it('FR-BAR-8: it is back in the middle once the bar is in view or wholly past', () => {
    const chart = setup();
    const centred = { x: chart.x + chart.width / 2, anchor: 'middle', stuck: false };

    chart.hide(300);
    chart.hide(0);
    expect(placed(chart.label())).toEqual(centred);

    chart.hide(300);
    chart.hide(chart.width + 20);
    expect(placed(chart.label())).toEqual(centred);
  });

  it('FR-BAR-8: a label outside, a label too wide for its bar and a milestone are not held', () => {
    const outside = setup({ barLabel: 'outside' });
    const before = placed(outside.label());
    outside.hide(300);
    expect(placed(outside.label())).toEqual(before);

    // Two days, 80 px, for a label of 100.
    const narrow = setup({ barLabel: 'inside' }, [
      { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-03' },
    ]);
    const centred = placed(narrow.label());
    expect(centred.anchor).toBe('middle');
    narrow.hide(60);
    expect(placed(narrow.label())).toEqual(centred);

    const milestone = setup({}, [{ id: 'a', name: 'A', start: '2026-03-02', type: 'milestone' }]);
    const beside = placed(milestone.label());
    milestone.hide(milestone.width / 2);
    expect(placed(milestone.label())).toEqual(beside);
  });

  it('FR-BAR-8: it is off by default, and then a scroll writes nothing to the bars', () => {
    const chart = setup({ stickyBarLabels: false });

    const records = chart.watch(() => {
      chart.hide(300);
    });

    expect(records).toEqual([]);
    expect(placed(chart.label()).stuck).toBe(false);
  });

  it('FR-BAR-8: turning it on holds the label at once, turning it off puts it back', () => {
    const chart = setup({ stickyBarLabels: false });
    chart.hide(300);

    chart.setDisplay({ stickyBarLabels: true });
    expect(placed(chart.label()).x).toBe(chart.x + 300 + PAD);

    chart.setDisplay({ stickyBarLabels: false });
    expect(placed(chart.label())).toEqual({
      x: chart.x + chart.width / 2,
      anchor: 'middle',
      stuck: false,
    });
  });

  it('FR-BAR-8: a scroll step writes to the label that is held, not to the others', () => {
    const chart = setup({}, [TASK, { id: 'b', name: 'B', start: '2026-03-20', end: '2026-03-31' }]);
    chart.hide(300);

    const records = chart.watch(() => {
      chart.hide(310);
    });

    expect(new Set(records.map((record) => record.target))).toEqual(new Set([chart.label('a')]));
    expect(records.map((record) => record.attributeName)).toEqual(['x']);
  });

  it('FR-BAR-8: it follows a change of the scale', () => {
    const chart = setup();
    chart.hide(300);

    chart.core.zoomTo(60);
    chart.hide(500);

    const bar = chart.core.getBarRect('a')!;
    expect(bar.width).toBe(720);
    expect(placed(chart.label())).toEqual({
      x: bar.x + 500 + PAD,
      anchor: 'start',
      stuck: true,
    });
  });

  describe('a node of renderBarLabel', () => {
    const wrapperOf = (chart: Setup): HTMLElement => chart.label().firstElementChild as HTMLElement;
    const shiftOf = (chart: Setup): string =>
      wrapperOf(chart).style.getPropertyValue('--gantt-bar-label-shift');
    const box = (label: Element): { x: number; width: number; stuck: boolean } => ({
      x: Number(label.getAttribute('x')),
      width: Number(label.getAttribute('width')),
      stuck: label.hasAttribute('data-stuck'),
    });

    it('FR-BAR-8: its box starts at the edge of the view and is told how far that is', () => {
      const node = document.createElement('b');
      const chart = setup({ renderBarLabel: () => node });
      const inner = chart.width - 2 * PAD;

      chart.hide(300);

      expect(box(chart.label())).toEqual({
        x: chart.x + PAD + 300,
        width: inner - 300,
        stuck: true,
      });
      expect(shiftOf(chart)).toBe('300px');
      expect(wrapperOf(chart).firstChild).toBe(node);

      chart.hide(0);
      expect(box(chart.label())).toEqual({ x: chart.x + PAD, width: inner, stuck: false });
      expect(shiftOf(chart)).toBe('');
    });

    it('FR-BAR-8: the box never gets a negative width', () => {
      const chart = setup({ renderBarLabel: () => document.createElement('b') });

      chart.hide(chart.width - 2);

      expect(box(chart.label()).width).toBe(0);
      expect(shiftOf(chart)).toBe(`${String(chart.width - 2 * PAD)}px`);
    });

    it('FR-BAR-8: scrolling makes no new content and disposes of none', () => {
      const log: string[] = [];
      const chart = setup({
        renderBarLabel: () => {
          log.push('make');
          return {
            node: document.createElement('b'),
            dispose: () => {
              log.push('dispose');
            },
          };
        },
      });

      chart.hide(100);
      chart.hide(300);
      chart.hide(0);

      expect(log).toEqual(['make']);
    });

    it('FR-BAR-8: a node outside the bar keeps its box', () => {
      const chart = setup({
        barLabel: 'outside',
        renderBarLabel: () => document.createElement('b'),
      });
      const before = box(chart.label());

      chart.hide(300);

      expect(box(chart.label())).toEqual(before);
      expect(shiftOf(chart)).toBe('');
    });
  });
});
