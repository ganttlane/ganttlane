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

/** What every label is estimated at, and the margin a label inside keeps. */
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

/** What the layer tells a label about the edge of the view, and where it put it. */
function told(label: Element): {
  stuck: boolean;
  shift: string;
  room: string;
  x: string | null;
} {
  const { style } = label as SVGElement;
  return {
    stuck: label.hasAttribute('data-stuck'),
    shift: style.getPropertyValue('--gantt-bar-label-shift'),
    room: style.getPropertyValue('--gantt-bar-label-room'),
    x: label.getAttribute('x'),
  };
}

describe('bars layer: sticky labels (FR-BAR-8)', () => {
  /** A label that is told nothing: at the place the layout gives it. */
  const free = (x: number): ReturnType<typeof told> => ({
    stuck: false,
    shift: '',
    room: '',
    x: String(x),
  });

  it('FR-BAR-8: a label of a bar that starts out of view is told how far and how much room', () => {
    const chart = setup();
    const centre = chart.x + chart.width / 2;
    expect(chart.width).toBe(480);
    chart.hide(0);
    expect(told(chart.label())).toEqual(free(centre));

    chart.hide(300);

    expect(chart.core.getSnapshot().timeline.scrollLeft).toBe(chart.x + 300);
    // The stylesheet moves it: the attributes of the text are those of the layout.
    expect(told(chart.label())).toEqual({
      stuck: true,
      shift: '300px',
      room: `${String(chart.width - 2 * PAD)}px`,
      x: String(centre),
    });
    expect(chart.label().getAttribute('text-anchor')).toBe('middle');

    chart.hide(310);
    expect(told(chart.label()).shift).toBe('310px');
  });

  it('FR-BAR-8: nothing is said once the bar is in view or wholly past', () => {
    const chart = setup();
    const centre = chart.x + chart.width / 2;

    chart.hide(300);
    chart.hide(0);
    expect(told(chart.label())).toEqual(free(centre));

    chart.hide(300);
    chart.hide(chart.width + 20);
    expect(told(chart.label())).toEqual(free(centre));
  });

  it('FR-BAR-8: a label outside its bar is not held', () => {
    const chart = setup({ barLabel: 'outside' });
    const before = told(chart.label());

    chart.hide(300);

    expect(told(chart.label())).toEqual(before);
  });

  it('FR-BAR-8: a milestone is not held, also with a label that goes inside it', () => {
    // A label with a lifetime has no known width, so that `auto` puts it inside the diamond.
    const chart = setup(
      { renderBarLabel: () => ({ node: document.createElement('b'), dispose: () => undefined }) },
      [{ id: 'a', name: 'A', start: '2026-03-02', type: 'milestone' }],
    );
    expect(chart.label().getAttribute('data-placement')).toBe('inside');
    const before = told(chart.label());

    chart.hide(chart.width / 2);

    expect(told(chart.label())).toEqual(before);
    expect(before.stuck).toBe(false);
  });

  it('FR-BAR-8: without the option a scroll writes nothing to the bars', () => {
    const chart = setup({ stickyBarLabels: undefined });

    const records = chart.watch(() => {
      chart.hide(300);
    });

    expect(records).toEqual([]);
    expect(told(chart.label()).stuck).toBe(false);
  });

  it('FR-BAR-8: turning it on holds the label at once, turning it off lets it go', () => {
    const chart = setup({ stickyBarLabels: false });
    chart.hide(300);

    chart.setDisplay({ stickyBarLabels: true });
    expect(told(chart.label()).shift).toBe('300px');

    chart.setDisplay({ stickyBarLabels: false });
    expect(told(chart.label())).toEqual(free(chart.x + chart.width / 2));
  });

  it('FR-BAR-8: a scroll step writes to the label that is held, not to the others', () => {
    const chart = setup({}, [TASK, { id: 'b', name: 'B', start: '2026-03-20', end: '2026-03-31' }]);
    chart.hide(300);

    const records = chart.watch(() => {
      chart.hide(310);
    });

    expect(new Set(records.map((record) => record.target))).toEqual(new Set([chart.label('a')]));
    expect(records.map((record) => record.attributeName)).toEqual(['style']);
  });

  it('FR-BAR-8: it follows a change of the scale', () => {
    const chart = setup();
    chart.hide(300);

    chart.core.zoomTo(60);
    chart.hide(500);

    const bar = chart.core.getBarRect('a')!;
    expect(bar.width).toBe(720);
    expect(told(chart.label())).toMatchObject({
      shift: '500px',
      room: `${String(720 - 2 * PAD)}px`,
    });
  });

  describe('a node of renderBarLabel', () => {
    it('FR-BAR-8: its box keeps its place and tells the node, which stays where it is', () => {
      const node = document.createElement('b');
      const chart = setup({ renderBarLabel: () => node });
      const room = chart.width - 2 * PAD;

      chart.hide(300);

      expect(told(chart.label())).toEqual({
        stuck: true,
        shift: '300px',
        room: `${String(room)}px`,
        x: String(chart.x + PAD),
      });
      expect(chart.label().getAttribute('width')).toBe(String(room));
      expect(chart.label().firstElementChild?.firstChild).toBe(node);

      chart.hide(0);
      expect(told(chart.label())).toEqual(free(chart.x + PAD));
    });

    it('FR-BAR-8: one element with white space around it is held too', () => {
      const chart = setup({
        renderBarLabel: () => {
          const fragment = document.createDocumentFragment();
          fragment.append('\n  ', document.createElement('b'), '\n');
          return fragment;
        },
      });

      chart.hide(300);

      expect(told(chart.label()).shift).toBe('300px');
    });

    it.each([
      ['two elements', () => [document.createElement('i'), document.createElement('b')]],
      ['an element and text', () => [document.createElement('i'), 'Design']],
      ['text alone', () => ['Design']],
    ])('FR-BAR-8: %s are left alone, as each would move by its own width', (_name, nodes) => {
      const chart = setup({
        renderBarLabel: () => {
          const fragment = document.createDocumentFragment();
          fragment.append(...nodes());
          return fragment;
        },
      });

      chart.hide(300);

      expect(told(chart.label())).toEqual(free(chart.x + PAD));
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
  });
});
