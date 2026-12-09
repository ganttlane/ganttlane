import { createGanttCore, type GanttCore, type Task } from '@ganttlane/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createLayerHarness } from '../../testing';
import { createBarsLayer } from './index';

type Display = Parameters<typeof createLayerHarness>[1];

/** A `ResizeObserver` that reports when the test says so, as a browser does after layout. */
class FakeObserver {
  static readonly all: FakeObserver[] = [];
  readonly observed = new Set<Element>();
  private readonly fresh = new Set<Element>();

  constructor(readonly callback: ResizeObserverCallback) {
    FakeObserver.all.push(this);
  }

  observe(target: Element): void {
    this.observed.add(target);
    this.fresh.add(target);
  }

  unobserve(target: Element): void {
    this.observed.delete(target);
    this.fresh.delete(target);
  }

  disconnect(): void {
    this.observed.clear();
    this.fresh.clear();
  }

  /** Reports the elements observed since the last report and those named as changed in size. */
  report(...changed: Element[]): number {
    const targets = new Set([...this.fresh, ...changed.filter((el) => this.observed.has(el))]);
    this.fresh.clear();
    if (targets.size > 0) {
      const entries = [...targets].map((target) => ({ target }) as ResizeObserverEntry);
      this.callback(entries, this);
    }
    return targets.size;
  }
}

/** What `offsetWidth` answers: a wrapper that is measured is as wide as its content says. */
let reads: number[] = [];
let rule = true;
let broken = false;

const view = document.defaultView as unknown as { ResizeObserver: unknown };
const original = view.ResizeObserver;

beforeEach(() => {
  reads = [];
  rule = true;
  broken = false;
  FakeObserver.all.length = 0;
  view.ResizeObserver = FakeObserver;
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    reads.push(document.querySelectorAll('[data-measure]').length);
    if (broken) throw new Error('layout');
    // Without the rule for `data-measure` the wrapper is as wide as its box.
    if (!rule) return Number(this.parentElement?.getAttribute('width'));
    return Number(
      this.getAttribute('data-w') ?? this.querySelector('[data-w]')?.getAttribute('data-w') ?? 0,
    );
  });
});

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
  view.ResizeObserver = original;
  vi.restoreAllMocks();
});

/** Five days: 190 px of bar in the Day view, so 180 px of room inside. */
const TASKS: readonly Task[] = [
  { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-06' },
  { id: 'build', name: 'Build', start: '2026-03-09', end: '2026-03-13' },
];

function chartOf(display: Display, tasks: readonly Task[] = TASKS) {
  const core: GanttCore = createGanttCore({ tasks, now: () => '2026-03-04' });
  core.setViewport({ width: 800, height: 400 });
  const harness = createLayerHarness('bars', display);
  const layer = createBarsLayer();
  layer.mount(harness.context);
  const draw = (): void => {
    layer.update(core.getSnapshot(), undefined);
  };
  draw();
  cleanups.push(() => {
    layer.destroy();
    core.destroy();
  });
  const label = (id: string): Element | null =>
    harness.root.querySelector(`[data-task-id="${id}"] .gantt__bar-label`);
  const bar = (id: string): number =>
    Number(
      harness.root.querySelector(`[data-task-id="${id}"] .gantt__bar-track`)?.getAttribute('width'),
    );
  return { core, harness, layer, draw, label, bar };
}

const observer = (): FakeObserver => {
  expect(FakeObserver.all).toHaveLength(1);
  return FakeObserver.all[0]!;
};

/** A node that says how wide it is. */
function wide(width: number, text = 'x'): HTMLElement {
  const node = document.createElement('span');
  node.setAttribute('data-w', String(width));
  node.textContent = text;
  return node;
}

const placement = (element: Element | null): string | null | undefined =>
  element?.getAttribute('data-placement');

describe('custom labels are placed by their real width (FR-BAR-1, FR-BAR-5)', () => {
  it('moves a node that does not fit beside its bar, and sizes the box to it', () => {
    const chart = chartOf({ renderBarLabel: ({ id }) => wide(id === 'design' ? 400 : 20) });
    // By its text ("x") it fits.
    expect(placement(chart.label('design'))).toBe('inside');

    observer().report();

    expect(placement(chart.label('design'))).toBe('outside');
    expect(chart.label('design')?.getAttribute('width')).toBe('410');
    expect(placement(chart.label('build'))).toBe('inside');
    expect(chart.label('build')?.getAttribute('width')).toBe(String(chart.bar('build') - 10));
  });

  it('moves a node whose text does not fit inside, when it is narrow itself', () => {
    const chart = chartOf({ renderBarLabel: () => wide(12, 'a very long text '.repeat(8)) });
    expect(placement(chart.label('design'))).toBe('outside');

    observer().report();

    expect(placement(chart.label('design'))).toBe('inside');
  });

  it('reads all labels of a report at once, and observes the moved ones again a frame later', () => {
    const chart = chartOf({ renderBarLabel: () => wide(400) });

    observer().report();

    // Every wrapper was marked before the first read, and none stays marked.
    expect(reads).toEqual([2, 2]);
    expect(document.querySelectorAll('[data-measure]')).toHaveLength(0);
    // Not while the report is handled: the writes could resize what is observed.
    expect(observer().observed.size).toBe(0);
    chart.harness.scheduler.flush();
    expect(observer().observed.size).toBe(2);

    const before = chart.harness.root.cloneNode(true);
    observer().report();
    expect(chart.harness.root.isEqualNode(before)).toBe(true);
    // The second reading agrees, so nothing is observed anew: it does not go round.
    expect(observer().report()).toBe(0);
    expect(chart.harness.scheduler.pending).toBe(false);
  });

  it('reads nothing when the same labels are drawn again', () => {
    const chart = chartOf({ renderBarLabel: () => wide(20), stickyBarLabels: true });
    observer().report();
    reads = [];

    chart.core.scroll({ left: 40, top: 0 });
    chart.draw();
    chart.core.zoomTo(60);
    chart.draw();

    expect(observer().report()).toBe(0);
    expect(reads).toEqual([]);
  });

  it('places by the width read, whatever the zoom, without reading again', () => {
    const chart = chartOf({ renderBarLabel: () => wide(150) });
    observer().report();
    expect(placement(chart.label('design'))).toBe('inside');

    chart.core.zoomTo(19);
    chart.draw();
    expect(placement(chart.label('design'))).toBe('outside');
    chart.core.zoomTo(38);
    chart.draw();
    expect(placement(chart.label('design'))).toBe('inside');
  });

  it('keeps the width read for the next content of the bar until that is read', () => {
    let width = 400;
    const chart = chartOf({ renderBarLabel: () => wide(width) });
    observer().report();
    chart.harness.scheduler.flush();
    observer().report();

    width = 20;
    void chart.core.updateTask('design', { progress: 50 });
    chart.draw();
    // Not back inside for a moment by the estimate of its text.
    expect(placement(chart.label('design'))).toBe('outside');

    observer().report();
    expect(placement(chart.label('design'))).toBe('inside');
  });

  it('waits for a node that is rendered later, and follows what it renders', () => {
    const hosts = new Map<string, HTMLElement>();
    const chart = chartOf({
      renderBarLabel: ({ id }) => {
        const node = document.createElement('div');
        hosts.set(String(id), node);
        return { node, dispose: () => undefined };
      },
    });
    observer().report();
    // Nothing to read yet: it stays where a label of no width goes, and stays observed.
    expect(placement(chart.label('design'))).toBe('inside');

    const host = hosts.get('design')!;
    const wrapper = chart.label('design')!.firstElementChild!;
    expect(wrapper.firstElementChild).toBe(host);
    host.append(wide(300));
    observer().report(host);
    expect(placement(chart.label('design'))).toBe('outside');
    expect(chart.label('design')?.getAttribute('width')).toBe('310');
    // The node is not taken out and put back: it would lose the focus in it.
    expect(chart.label('design')?.firstElementChild?.firstElementChild).toBe(host);

    chart.harness.scheduler.flush();
    host.replaceChildren(wide(30));
    observer().report(host);
    expect(placement(chart.label('design'))).toBe('inside');
  });

  it('reads bare text once for a content, not each time its bar resizes', () => {
    const chart = chartOf({ renderBarLabel: () => document.createTextNode('plain text') }, [
      TASKS[0]!,
    ]);
    // Its wrapper is as wide as the bar, so it would report at every zoom step.
    const wrapper = chart.label('design')!.firstElementChild!;
    wrapper.setAttribute('data-w', '300');

    observer().report();
    chart.harness.scheduler.flush();

    expect(placement(chart.label('design'))).toBe('outside');
    expect(observer().observed.size).toBe(0);
    reads = [];
    chart.core.zoomTo(30);
    chart.draw();
    expect(observer().report(wrapper)).toBe(0);
    expect(reads).toEqual([]);
  });

  it('does not read again for new content that is drawn in the same elements', () => {
    // As a framework's host does: it is drawn again at every change of progress, and what is in
    // it reports its own size.
    const host = document.createElement('div');
    host.append(wide(300));
    const chart = chartOf({ renderBarLabel: () => ({ node: host, dispose: () => undefined }) }, [
      TASKS[0]!,
    ]);
    observer().report();
    chart.harness.scheduler.flush();
    // The observation that follows the move reports, and agrees.
    observer().report();
    reads = [];

    void chart.core.updateTask('design', { progress: 50 });
    chart.draw();

    expect(placement(chart.label('design'))).toBe('outside');
    expect(observer().observed.has(host)).toBe(true);
    expect(observer().report()).toBe(0);
    expect(reads).toEqual([]);
    // It is still watched: a change of its size is read.
    host.replaceChildren(wide(20));
    observer().report(host);
    expect(placement(chart.label('design'))).toBe('inside');
  });

  it('puts a label back where it was when reading it throws', () => {
    const chart = chartOf({ renderBarLabel: () => wide(400) });
    const before = chart.harness.root.cloneNode(true);
    broken = true;

    expect(() => observer().report()).toThrow('layout');

    // Not left in the box of a measurement: 1 px wide, inside, marked.
    expect(chart.harness.root.isEqualNode(before)).toBe(true);
    expect(document.querySelectorAll('[data-measure]')).toHaveLength(0);
  });

  it('ignores a report that arrives for a label that went inside meanwhile', () => {
    const chart = chartOf({ renderBarLabel: () => wide(400) });
    const target = chart.label('design')!.firstElementChild!.firstElementChild!;
    chart.harness.setDisplay({ barLabel: 'inside' });
    chart.draw();
    reads = [];

    // The browser had queued it before the label was drawn again.
    const late = { target } as ResizeObserverEntry;
    observer().callback([late], observer());

    expect(placement(chart.label('design'))).toBe('inside');
    expect(reads).toEqual([]);
  });

  it('reads the width an outside label has, for its box', () => {
    const chart = chartOf({ barLabel: 'outside', renderBarLabel: () => wide(250) });
    observer().report();
    expect(chart.label('design')?.getAttribute('width')).toBe('260');
  });

  it('observes nothing where the width decides nothing', () => {
    chartOf({ barLabel: 'inside', renderBarLabel: () => wide(400) });
    chartOf({ renderBarLabel: () => 'a string' });
    chartOf(undefined);
    expect(FakeObserver.all).toHaveLength(0);
  });

  it('does not go round under a stylesheet without the rule for data-measure', () => {
    rule = false;
    const chart = chartOf({ barLabel: 'outside', renderBarLabel: () => wide(250) });
    const before = chart.harness.root.cloneNode(true);

    observer().report();

    expect(chart.harness.root.isEqualNode(before)).toBe(true);
    expect(chart.harness.scheduler.pending).toBe(false);
    expect(observer().report()).toBe(0);
  });

  it('stops observing a label that is gone: hidden, scrolled out, destroyed', () => {
    const chart = chartOf({ renderBarLabel: () => wide(20) });
    expect(observer().observed.size).toBe(2);

    chart.harness.setDisplay({ barLabel: 'none' });
    chart.draw();
    expect(observer().observed.size).toBe(0);

    chart.harness.setDisplay({ barLabel: 'auto' });
    chart.draw();
    expect(observer().observed.size).toBe(2);
    chart.core.setTasks([TASKS[0]!]);
    chart.draw();
    expect(observer().observed.size).toBe(1);

    chart.layer.destroy();
    expect(observer().observed.size).toBe(0);
  });

  it('places by the estimate in a window without a ResizeObserver', () => {
    view.ResizeObserver = undefined;
    const chart = chartOf({ renderBarLabel: () => wide(400) });
    expect(placement(chart.label('design'))).toBe('inside');
    expect(reads).toEqual([]);
  });
});

describe('a node that turns out to be a text (FR-BAR-5)', () => {
  /** As `@ganttlane/react` does: a host, and a way to say what is rendered in it. */
  function textHost(initial?: string) {
    const host = document.createElement('div');
    const dispose = vi.fn();
    let now = initial;
    let listener: ((text: string | undefined) => void) | undefined;
    return {
      host,
      dispose,
      say(text: string | undefined): void {
        now = text;
        listener?.(text);
      },
      content: () => ({
        node: host,
        dispose,
        [Symbol.for('ganttlane.label-text')]: (next: (text: string | undefined) => void) => {
          listener = next;
          return now;
        },
      }),
    };
  }

  const one: readonly Task[] = [TASKS[0]!];

  it('is drawn and placed as text, and as a node again once it is markup', () => {
    const source = textHost();
    const chart = chartOf({ renderBarLabel: source.content }, one);
    expect(chart.label('design')?.tagName).toBe('foreignObject');

    source.say('short');
    expect(chart.label('design')?.tagName).toBe('text');
    expect(chart.label('design')?.textContent).toBe('short');
    expect(placement(chart.label('design'))).toBe('inside');
    expect(observer().observed.size).toBe(0);

    source.say('long text that does not fit into five days of a bar at all');
    expect(placement(chart.label('design'))).toBe('outside');

    source.say(undefined);
    expect(chart.label('design')?.tagName).toBe('foreignObject');
    expect(chart.label('design')?.firstElementChild?.firstElementChild).toBe(source.host);
    expect(observer().observed.size).toBe(1);
    // The host was kept all along.
    expect(source.dispose).not.toHaveBeenCalled();
  });

  it('is a text at once where it is known already, with nothing to read', () => {
    const source = textHost('known');
    const chart = chartOf({ renderBarLabel: source.content }, one);
    expect(chart.label('design')?.tagName).toBe('text');
    expect(FakeObserver.all).toHaveLength(0);

    void chart.core.updateTask('design', { progress: 10 });
    chart.draw();
    expect(chart.label('design')?.textContent).toBe('known');
  });

  it('keeps the node for a text that is blank', () => {
    const source = textHost('  ');
    const chart = chartOf({ renderBarLabel: source.content }, one);
    expect(chart.label('design')?.tagName).toBe('foreignObject');
    source.say('');
    expect(chart.label('design')?.tagName).toBe('foreignObject');
  });

  it('is disposed with its label, and says nothing to a bar that is gone', () => {
    const source = textHost('name');
    const chart = chartOf({ renderBarLabel: source.content }, one);

    chart.harness.setDisplay({ barLabel: 'none' });
    chart.draw();
    expect(source.dispose).toHaveBeenCalledTimes(1);

    source.say('later');
    expect(chart.label('design')).toBeNull();
  });
});
