import type { GanttCoreOptions } from '@ganttlane/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createLayerHarness, createTestCore } from '../../testing';
import type { HeaderCellContext, HeaderCellRenderer } from '../types';
import { createHeaderLayer } from './index';

type Display = Parameters<typeof createLayerHarness>[1];

afterEach(() => {
  document.body.replaceChildren();
});

/** The header over a real core in the day mode (40 px per day), scrolled to 2026-03-04. */
function chartOf(display: Display, options: Partial<GanttCoreOptions> = {}) {
  const core = createTestCore({ now: () => '2026-03-04', ...options });
  core.setViewport({ width: 800, height: 400 });
  const harness = createLayerHarness('header', display);
  const layer = createHeaderLayer();
  layer.mount(harness.context);
  let shown = core.getSnapshot();
  const draw = (): void => {
    const before = shown;
    shown = core.getSnapshot();
    layer.update(shown, before);
  };
  return {
    core,
    harness,
    layer,
    root: harness.root,
    first: () => {
      layer.update(shown, undefined);
    },
    draw,
  };
}

function drawn(display: Display, options?: Partial<GanttCoreOptions>) {
  const chart = chartOf(display, options);
  chart.first();
  return chart;
}

const cells = (root: Element, unit: string): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>(`.gantt__header-cell[data-unit="${unit}"]`),
];
const labelOf = (cell: Element): HTMLElement =>
  cell.querySelector<HTMLElement>('.gantt__header-label')!;
const texts = (root: Element, unit: string): string[] =>
  cells(root, unit).map((cell) => labelOf(cell).textContent);

describe('display.renderHeaderCell (FR-SCALE-4)', () => {
  it('FR-SCALE-4: a string replaces the label, a node goes into it, nothing keeps the built-in one', () => {
    const plain = texts(drawn({}).root, 'day');
    const { root } = drawn({
      renderHeaderCell: ({ unit, label }) => {
        if (unit === 'month') return `» ${label}`;
        if (label !== plain[0]) return undefined;
        const node = document.createElement('i');
        node.textContent = 'node';
        return node;
      },
    });
    expect(texts(root, 'month').every((text) => text.startsWith('» '))).toBe(true);
    const child = labelOf(cells(root, 'day')[0]!).firstElementChild;
    expect([child?.localName, child?.textContent]).toEqual(['i', 'node']);
    expect(texts(root, 'day').slice(1, 5)).toEqual(plain.slice(1, 5));
  });

  it('FR-SCALE-4, NFR-SEC-1: a string is text, never markup, and an empty one is an empty cell', () => {
    const { root } = drawn({
      renderHeaderCell: ({ unit }) => (unit === 'day' ? '<b>x</b>' : ''),
    });
    expect(root.querySelector('b')).toBeNull();
    expect(texts(root, 'day')[0]).toBe('<b>x</b>');
    expect(texts(root, 'month')[0]).toBe('');
  });

  it('FR-SCALE-4: the context says which cell it is', () => {
    const seen: HeaderCellContext[] = [];
    drawn({
      renderHeaderCell: (context) => {
        seen.push(context);
        return undefined;
      },
    });
    const march = seen.find(({ unit, start }) => unit === 'month' && start.getMonth() === 2)!;
    expect(march).toEqual({
      row: 0,
      unit: 'month',
      start: new Date(2026, 2, 1),
      end: new Date(2026, 3, 1),
      label: expect.any(String) as string,
    });
    const day = seen.find(({ row }) => row === 1)!;
    expect(day.unit).toBe('day');
    expect(day.end.getDate()).not.toBe(day.start.getDate());
  });

  it('FR-SCALE-4, NFR-PERF-2: asked when a cell is made, not while the chart scrolls over it', () => {
    const asked = vi.fn<HeaderCellRenderer>(({ label }) => `${label}.`);
    const chart = drawn({ renderHeaderCell: asked });
    const { core } = chart;
    const { scrollLeft } = core.getSnapshot().timeline;
    asked.mockClear();
    core.scroll({ left: scrollLeft + 5, top: 0 });
    chart.draw();
    expect(asked).not.toHaveBeenCalled();

    core.scroll({ left: scrollLeft + 2000, top: 0 });
    chart.draw();
    const keys = asked.mock.calls.map(
      ([{ row, start }]) => `${String(row)}:${start.toISOString()}`,
    );
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('FR-SCALE-4: a new function asks again, taking it away gives the labels back', () => {
    const plain = texts(drawn({}).root, 'day');
    const chart = drawn({ renderHeaderCell: () => 'a' });
    chart.harness.setDisplay({ renderHeaderCell: () => document.createElement('i') });
    chart.draw();
    expect(labelOf(cells(chart.root, 'day')[0]!).firstElementChild?.localName).toBe('i');
    chart.harness.setDisplay({ renderHeaderCell: undefined });
    chart.draw();
    expect(texts(chart.root, 'day')).toEqual(plain);
  });

  it('FR-SCALE-4: what throws is reported once, with the built-in label in its place', () => {
    const failure = new Error('no cell');
    const plain = texts(drawn({}).root, 'month');
    const chart = chartOf({
      renderHeaderCell: ({ unit, start }) => {
        if (unit === 'month' && start.getMonth() === 2) throw failure;
        return undefined;
      },
    });
    expect(() => {
      chart.first();
    }).toThrow(failure);
    expect(texts(chart.root, 'month')).toEqual(plain);
    chart.core.scroll({ left: chart.core.getSnapshot().timeline.scrollLeft + 1, top: 0 });
    expect(() => {
      chart.draw();
    }).not.toThrow();
  });

  it('FR-SCALE-4: a DisposableNode is disposed when its cell goes and with the chart', () => {
    let live = 0;
    const chart = drawn({
      renderHeaderCell: () => {
        live++;
        return {
          node: document.createElement('i'),
          dispose: () => {
            live--;
          },
        };
      },
    });
    const count = (): number => chart.root.querySelectorAll('.gantt__header-cell').length;
    expect(live).toBe(count());
    chart.core.setViewMode('month');
    chart.draw();
    expect(live).toBe(count());
    chart.layer.destroy();
    expect(live).toBe(0);
  });

  it('FR-SCALE-4: the attributes of a cell are those of the chart', () => {
    const states = (root: Element): (string | undefined)[][] =>
      [...root.querySelectorAll<HTMLElement>('.gantt__header-cell')].map((cell) => [
        cell.dataset.unit,
        labelOf(cell).dataset.sticky,
        cell.dataset.current,
        cell.dataset.major,
      ]);
    const plain = states(drawn({}).root);
    expect(plain.some(([, sticky]) => sticky !== undefined)).toBe(true);
    expect(states(drawn({ renderHeaderCell: () => document.createElement('i') }).root)).toEqual(
      plain,
    );
  });

  it('FR-SCALE-4: a node that says it is empty gives the built-in label, at once (for React)', () => {
    let say: ((empty: boolean) => void) | undefined;
    const node = document.createElement('i');
    const content = {
      node,
      dispose: () => undefined,
      [Symbol.for('ganttlane.content-empty')]: (listener: (empty: boolean) => void) => {
        say = listener;
        return false;
      },
    };
    const { root } = drawn({
      renderHeaderCell: ({ unit, start }) =>
        unit === 'month' && start.getMonth() === 2 ? content : undefined,
    });
    const label = node.parentElement!;
    say?.(true);
    expect(label.textContent).toContain('March');
    say?.(false);
    expect(label.firstChild).toBe(node);
    expect(root.contains(node)).toBe(true);
  });
});
