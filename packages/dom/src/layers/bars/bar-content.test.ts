import { createGanttCore, type GanttCore, type Task } from '@ganttlane/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createLayerHarness } from '../../testing';
import type { BarContext, BarRenderer } from '../types';
import { createBarsLayer } from './index';

type Display = Parameters<typeof createLayerHarness>[1];

// The day mode draws 40 px per day: `wide` is 200 px, `narrow` 40 px.
const TASKS: readonly Task[] = [
  { id: 'wide', name: 'Design', start: '2026-03-02', end: '2026-03-06', progress: 40 },
  { id: 'narrow', name: 'A name longer than its bar', start: '2026-03-03', end: '2026-03-03' },
  { id: 'gate', name: 'Gate', start: '2026-03-05', type: 'milestone' },
];

const ends: (() => void)[] = [];

afterEach(() => {
  for (const end of ends.splice(0)) end();
  document.body.replaceChildren();
});

/** The bars layer over a real core, drawn once; `draw` draws the core's snapshot of now. */
function chartOf(display: Display, tasks: readonly Task[] = TASKS) {
  const core = createGanttCore({ tasks, now: () => '2026-03-04' });
  core.setViewport({ width: 800, height: 400 });
  const harness = createLayerHarness('bars', display);
  const layer = createBarsLayer();
  layer.mount(harness.context);
  let previous: ReturnType<GanttCore['getSnapshot']> | undefined;
  const draw = (): void => {
    const snapshot = core.getSnapshot();
    const before = previous;
    previous = snapshot;
    layer.update(snapshot, before);
  };
  draw();
  let alive = true;
  const destroy = (): void => {
    if (!alive) return;
    alive = false;
    layer.destroy();
    core.destroy();
  };
  ends.push(destroy);
  return {
    core,
    harness,
    draw,
    destroy,
    bar: (id: string) => harness.root.querySelector<SVGGElement>(`[data-task-id="${id}"]`)!,
  };
}

const element = (text = ''): HTMLElement => {
  const node = document.createElement('b');
  node.textContent = text;
  return node;
};

const boxOf = (bar: Element): HTMLElement | null =>
  bar.querySelector<HTMLElement>('.gantt__bar-content > .gantt__bar-box');
const isBuiltIn = (bar: Element): boolean =>
  bar.querySelector('.gantt__bar-track, .gantt__milestone') !== null && boxOf(bar) === null;

/** Presses a part of a bar and moves the pointer, through the core as the input does. */
function drag(
  core: GanttCore,
  id: string,
  part: 'body' | 'resize-end' | 'progress',
  dx: number,
): void {
  const bar = core.getBarRect(id)!;
  const y = bar.y + bar.height / 2;
  const x =
    bar.x +
    (part === 'body' ? bar.width / 2 : part === 'resize-end' ? bar.width : bar.progressWidth);
  const base = { pointerId: 1, y, time: 0 } as const;
  core.send({ ...base, type: 'down', x, target: { kind: 'task', id, part } });
  core.send({ ...base, type: 'move', x: x + dx });
}

describe('display.renderBar (FR-BAR-5)', () => {
  it('FR-BAR-5: the content fills the box of the bar, in place of the track and the progress', () => {
    const node = element('mine');
    const chart = chartOf({ renderBar: ({ id }) => (id === 'wide' ? node : undefined) });
    const bar = chart.bar('wide');
    const rect = chart.core.getBarRect('wide')!;

    expect(boxOf(bar)?.firstChild).toBe(node);
    const content = bar.querySelector('.gantt__bar-content')!;
    for (const name of ['x', 'y', 'width', 'height'] as const) {
      expect(Number(content.getAttribute(name)), name).toBe(rect[name]);
      expect(Number(bar.querySelector('.gantt__bar-hit')!.getAttribute(name)), name).toBe(
        rect[name],
      );
    }
    expect(bar.querySelector('.gantt__bar-track')).toBeNull();
    expect(bar.querySelector('.gantt__bar-progress')).toBeNull();
    // The states are drawn by the border, over the content.
    const classes = [...bar.children].map((child) => child.classList[0]);
    expect(classes.indexOf('gantt__bar-border')).toBeGreaterThan(
      classes.indexOf('gantt__bar-content'),
    );
    expect(isBuiltIn(chart.bar('narrow'))).toBe(true);
  });

  it.each([undefined, null, false, 'a string', 12])(
    'FR-BAR-5: %j in place of a node is the built-in bar',
    (answer) => {
      const chart = chartOf({ renderBar: () => answer as undefined });
      expect(isBuiltIn(chart.bar('wide'))).toBe(true);
      expect(chart.bar('wide').querySelector('.gantt__bar-label')?.textContent).toBe('Design');
    },
  );

  it('FR-BAR-5: the context says what the bar is and how it stands', () => {
    const seen: BarContext[] = [];
    const chart = chartOf({
      renderBar: (context) => {
        seen.push(context);
      },
    });
    const { width, height } = chart.core.getBarRect('wide')!;
    expect(seen.find(({ id }) => id === 'wide')).toEqual({
      id: 'wide',
      name: 'Design',
      task: expect.objectContaining({ id: 'wide', name: 'Design' }) as Task,
      progress: 40,
      width,
      height,
      isSelected: false,
      isDragging: false,
    });
  });

  it('FR-BAR-5, FR-TASK-3: a milestone is asked for too, and is a box when it has content', () => {
    const chart = chartOf({
      renderBar: ({ task }) => (task.type === 'milestone' ? element('◆') : null),
    });
    const gate = chart.bar('gate');
    expect(boxOf(gate)?.textContent).toBe('◆');
    expect(gate.querySelector('.gantt__milestone')).toBeNull();
    expect(gate.dataset.type).toBe('milestone');
    expect(isBuiltIn(chart.bar('wide'))).toBe(true);
  });

  it('FR-BAR-5: what throws is reported, the bar is the built-in one and the others are drawn', () => {
    const chart = chartOf({});
    const failure = new Error('no bar');
    chart.harness.setDisplay({
      renderBar: ({ id }) => {
        if (id === 'wide') throw failure;
        return element(String(id));
      },
    });
    expect(() => {
      chart.draw();
    }).toThrow(failure);
    expect(isBuiltIn(chart.bar('wide'))).toBe(true);
    expect(boxOf(chart.bar('narrow'))?.textContent).toBe('narrow');
    // Not asked again, so not reported again, until something it was asked about changes.
    expect(() => {
      chart.core.scroll({ left: chart.core.getSnapshot().timeline.scrollLeft + 1, top: 0 });
      chart.draw();
    }).not.toThrow();
  });
});

describe('when display.renderBar is asked again (FR-BAR-5)', () => {
  it('FR-BAR-5, NFR-PERF-2: a scroll, a zoom and the steps of a resize keep the node and ask nothing', () => {
    const renderBar = vi.fn<BarRenderer>(({ id }) => element(String(id)));
    const chart = chartOf({ renderBar });
    const { core } = chart;
    expect(renderBar).toHaveBeenCalledTimes(3);
    const node = boxOf(chart.bar('wide'))!.firstChild;

    core.scroll({ left: core.getSnapshot().timeline.scrollLeft + 10, top: 0 });
    chart.draw();
    core.zoomTo(60);
    chart.draw();
    expect(renderBar).toHaveBeenCalledTimes(3);

    renderBar.mockClear();
    const { x, width } = core.getBarRect('narrow')!;
    drag(core, 'narrow', 'resize-end', 60);
    chart.draw();
    // Once: the bar is being dragged now.
    expect(renderBar.mock.calls.map(([{ id, isDragging }]) => [id, isDragging])).toEqual([
      ['narrow', true],
    ]);
    const held = boxOf(chart.bar('narrow'))!.firstChild;
    for (const dx of [120, 180, 240]) {
      core.send({ type: 'move', pointerId: 1, x: x + width + dx, y: 20, time: 0 });
      chart.draw();
    }
    expect(renderBar).toHaveBeenCalledTimes(1);
    const after = core.getBarRect('narrow')!.width;
    expect(after).toBeGreaterThan(width + 100);
    const content = chart.bar('narrow').querySelector('.gantt__bar-content')!;
    expect(Number(content.getAttribute('width'))).toBe(after);
    expect(boxOf(chart.bar('narrow'))!.firstChild).toBe(held);
    expect(boxOf(chart.bar('wide'))!.firstChild).toBe(node);
  });

  it('FR-BAR-5, FR-INT-1: the selection asks again for the bars it changes', () => {
    const renderBar = vi.fn<BarRenderer>(({ isSelected }) => element(isSelected ? 'on' : 'off'));
    const chart = chartOf({ renderBar });
    renderBar.mockClear();
    chart.core.select(['wide']);
    chart.draw();
    expect(renderBar).toHaveBeenCalledTimes(1);
    expect(boxOf(chart.bar('wide'))?.textContent).toBe('on');
    expect(boxOf(chart.bar('narrow'))?.textContent).toBe('off');
  });

  it('FR-BAR-5: a progress drag asks with the previewed progress', () => {
    const seen: number[] = [];
    const chart = chartOf({
      renderBar: ({ id, progress }) => {
        if (id === 'wide') seen.push(progress);
        return element();
      },
    });
    drag(chart.core, 'wide', 'progress', 60);
    chart.draw();
    expect(seen[0]).toBe(40);
    expect(seen.at(-1)).toBeGreaterThan(40);
  });

  it('FR-BAR-5: a new record and a new function ask again; taking the option away gives the bar back', () => {
    const chart = chartOf({ renderBar: ({ name }) => element(name) });
    chart.core.setTasks(
      TASKS.map((task) => (task.id === 'wide' ? { ...task, name: 'Draft' } : task)),
    );
    chart.draw();
    expect(boxOf(chart.bar('wide'))?.textContent).toBe('Draft');

    chart.harness.setDisplay({ renderBar: () => element('other') });
    chart.draw();
    expect(boxOf(chart.bar('wide'))?.textContent).toBe('other');

    chart.harness.setDisplay({ renderBar: undefined });
    chart.draw();
    expect(isBuiltIn(chart.bar('wide'))).toBe(true);
  });
});

describe('the life of a bar’s node (FR-BAR-5)', () => {
  it('FR-BAR-5: a DisposableNode is disposed after its successor is made, and with its bar', () => {
    const log: string[] = [];
    let made = 0;
    const chart = chartOf({
      renderBar: ({ id }) => {
        if (id !== 'wide') return null;
        const name = String(++made);
        log.push(`make ${name}`);
        return { node: element(name), dispose: () => log.push(`dispose ${name}`) };
      },
    });
    chart.core.select(['wide']);
    chart.draw();
    expect(log).toEqual(['make 1', 'make 2', 'dispose 1']);
    chart.core.setTasks(TASKS.slice(1));
    chart.draw();
    expect(log).toEqual(['make 1', 'make 2', 'dispose 1', 'dispose 2']);
  });

  it('FR-BAR-5: destroying the chart disposes every node', () => {
    const dispose = vi.fn();
    const chart = chartOf({ renderBar: () => ({ node: element(), dispose }) });
    chart.destroy();
    expect(dispose).toHaveBeenCalledTimes(3);
  });

  it('FR-BAR-5: a node given again is not taken out of the document', () => {
    const node = element();
    const chart = chartOf({ renderBar: ({ id }) => (id === 'wide' ? node : null) });
    const box = boxOf(chart.bar('wide'))!;
    const observer = new MutationObserver(() => undefined);
    observer.observe(box, { childList: true });
    chart.core.select(['wide']);
    chart.draw();
    expect(observer.takeRecords()).toEqual([]);
    expect(box.firstChild).toBe(node);
  });
});

describe('the label of a bar with content (FR-BAR-5)', () => {
  it('FR-BAR-5, FR-BAR-1: a label inside gives way, one beside the bar is drawn', () => {
    const chart = chartOf({ renderBar: () => element() });
    expect(chart.bar('wide').querySelector('.gantt__bar-label')).toBeNull();
    expect(chart.bar('narrow').querySelector('.gantt__bar-label')?.textContent).toBe(
      'A name longer than its bar',
    );
  });

  it('FR-BAR-5, FR-BAR-1: `barLabel` decides where it goes', () => {
    const none = chartOf({ barLabel: 'none', renderBar: () => element() });
    expect(none.harness.root.querySelector('.gantt__bar-label')).toBeNull();
    const outside = chartOf({ barLabel: 'outside', renderBar: () => element() });
    expect(outside.bar('wide').querySelector('.gantt__bar-label')?.textContent).toBe('Design');
  });
});

describe('a node that says it is empty (FR-BAR-5, for the React package)', () => {
  it('FR-BAR-5: the chart draws its own bar at once, and the node again when it has something', () => {
    let say: ((empty: boolean) => void) | undefined;
    const node = element('host');
    const dispose = vi.fn();
    const content = {
      node,
      dispose,
      [Symbol.for('ganttlane.content-empty')]: (listener: (empty: boolean) => void) => {
        say = listener;
        return false;
      },
    };
    const chart = chartOf({ renderBar: ({ id }) => (id === 'wide' ? content : null) });
    const bar = chart.bar('wide');
    expect(boxOf(bar)?.firstChild).toBe(node);

    say?.(true);
    expect(isBuiltIn(bar)).toBe(true);
    expect(bar.querySelector('.gantt__bar-label')?.textContent).toBe('Design');
    expect(dispose).not.toHaveBeenCalled();

    say?.(false);
    expect(boxOf(bar)?.firstChild).toBe(node);
    expect(bar.querySelector('.gantt__bar-track')).toBeNull();
    expect(bar.querySelector('.gantt__bar-progress')).toBeNull();
    expect(bar.querySelector('.gantt__bar-label')).toBeNull();
  });
});
