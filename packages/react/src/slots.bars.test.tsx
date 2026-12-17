import type { PointerInput, Task, TaskId } from '@ganttlane/dom';
import type { ReactElement } from 'react';
import { act, createContext, createRef, useContext, useEffect, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Gantt } from './Gantt';
import type { ManualFrames } from './testing';
import { cleanUpDocument, createManualFrames, renderInto, stubScrollerSize } from './testing';
import type { GanttHandle, GanttProps } from './types';

/** The slots of a whole bar and of a header cell; what all slots share is in `slots.test.tsx`. */

// 2026-03-02 is a Monday; the day mode draws 40 px per day, and the chart is 800 px wide.
const TASKS: readonly Task[] = [
  { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-06', progress: 10 },
  { id: 'b', name: 'B', start: '2026-03-09', end: '2026-03-13' },
];
const NOW = (): string => '2026-03-04';

interface Handle {
  current: GanttHandle | null;
}

let frames: ManualFrames;
/** The probes mounted now, and every mount there was. */
let live: string[];
let mounts: string[];

beforeEach(() => {
  frames = createManualFrames();
  stubScrollerSize(800, 400);
  live = [];
  mounts = [];
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  cleanUpDocument();
});

const Theme = createContext('light');

/** Content with a state of its own, which must survive what the chart does. */
function Probe({ label, text = '' }: { label: string; text?: string }): ReactElement {
  const theme = useContext(Theme);
  const [clicks, setClicks] = useState(0);
  useEffect(() => {
    live.push(label);
    mounts.push(label);
    return () => {
      live.splice(live.indexOf(label), 1);
    };
  }, [label]);
  return (
    <button type="button" data-probe={label} onClick={() => setClicks((count) => count + 1)}>
      {text}|{theme}|{clicks}
    </button>
  );
}

function chart(extra: Partial<GanttProps> = {}, handle: Handle = createRef()): ReactElement {
  return <Gantt ref={handle} defaultTasks={TASKS} now={NOW} renderer={{ frames }} {...extra} />;
}

const barOf = (id: string): Element => document.querySelector(`.gantt__bar[data-task-id="${id}"]`)!;
const probe = (label: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-probe="${label}"]`);
const hosts = (kind: string): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(`[data-slot="${kind}"]`),
];
const builtIn = (id: string): boolean => barOf(id).querySelector('.gantt__bar-track') !== null;
const labels = (unit: string): string[] =>
  [...document.querySelectorAll(`.gantt__header-cell[data-unit="${unit}"]`)].map(
    (cell) => cell.textContent,
  );

async function frame(run?: () => void): Promise<void> {
  await act(async () => {
    run?.();
    frames.step();
    await Promise.resolve();
  });
}
const click = (node: Element): Promise<void> =>
  frame(() => {
    (node as HTMLElement).click();
  });

const press = (handle: Handle, id: TaskId, part: 'resize-end' | 'body'): PointerInput => {
  const { x, y, width, height } = handle.current!.getBarRect(id)!;
  return {
    type: 'down',
    pointerId: 1,
    x: x + (part === 'body' ? width / 2 : width),
    y: y + height / 2,
    time: 0,
    target: { kind: 'task', id, part },
  };
};

describe('renderBar (FR-REACT-4, FR-BAR-5)', () => {
  it('FR-REACT-4: draws the ReactNode in the box of every bar, in the tree of the application', async () => {
    const view = await renderInto(
      <Theme.Provider value="dark">
        {chart({ renderBar: ({ id, name }) => <Probe label={String(id)} text={name} /> })}
      </Theme.Provider>,
    );
    expect(probe('a')?.textContent).toBe('A|dark|0');
    expect(probe('a')?.closest('.gantt__bar-box')?.closest('.gantt__bar')).toBe(barOf('a'));
    expect(builtIn('a')).toBe(false);
    expect(hosts('bar')).toHaveLength(2);
    await view.unmount();
    expect(live).toEqual([]);
  });

  it('FR-REACT-4: the state survives a drag, a resize, the selection and a new function of the parent', async () => {
    const handle: Handle = createRef();
    const bar =
      (word: string): GanttProps['renderBar'] =>
      ({ isDragging, isSelected }) => (
        <Probe
          label="bar"
          text={`${word} ${isDragging ? 'drag' : 'still'} ${String(isSelected)}`}
        />
      );
    const view = await renderInto(chart({ renderBar: bar('one') }, handle));
    await click(probe('bar')!);
    const node = probe('bar');
    const down = press(handle, 'a', 'resize-end');
    await frame(() => {
      handle.current!.core.send(down);
      handle.current!.core.send({ ...down, type: 'move', x: down.x + 80 });
    });
    expect(probe('bar')?.textContent).toBe('one drag false|light|1');
    await frame(() => {
      handle.current!.core.send({ ...down, type: 'up', x: down.x + 80 });
    });
    await frame(() => {
      handle.current!.core.select(['a']);
    });
    await view.render(chart({ renderBar: bar('two') }, handle));
    expect(probe('bar')?.textContent).toBe('two still true|light|1');
    expect(probe('bar')).toBe(node);
    expect(mounts).toEqual(['bar', 'bar']);
    await view.unmount();
  });

  it('FR-REACT-4: null, and a component that renders nothing, give the chart’s own bar with its label', async () => {
    const Nothing = (): null => null;
    const view = await renderInto(
      chart({ renderBar: ({ id }) => (id === 'a' ? null : <Nothing />) }),
    );
    for (const id of ['a', 'b']) {
      expect(builtIn(id), id).toBe(true);
      expect(barOf(id).querySelector('.gantt__bar-content'), id).toBeNull();
      expect(barOf(id).querySelector('.gantt__bar-label')?.textContent, id).toBe(id.toUpperCase());
    }
    await view.unmount();
  });

  it('FR-REACT-4: a bar goes from the chart’s to yours and back as the function decides, its state kept by hooks in it', async () => {
    const handle: Handle = createRef();
    const view = await renderInto(
      chart({ renderBar: ({ isSelected }) => (isSelected ? <Probe label="on" /> : null) }, handle),
    );
    expect(builtIn('a')).toBe(true);
    await frame(() => {
      handle.current!.core.select(['a']);
    });
    expect(builtIn('a')).toBe(false);
    expect(probe('on')).not.toBeNull();
    expect(builtIn('b')).toBe(true);
    await frame(() => {
      handle.current!.core.select([]);
    });
    expect(builtIn('a')).toBe(true);
    expect(live).toEqual([]);
    await view.unmount();
  });

  it('FR-REACT-4, NFR-PERF-2: a bar that enters or leaves the window does not render the others', async () => {
    const tasks: Task[] = Array.from({ length: 60 }, (_, i) => ({
      id: `t${String(i)}`,
      name: `T${String(i)}`,
      start: '2026-03-02',
      end: '2026-03-06',
    }));
    const handle: Handle = createRef();
    const calls: string[] = [];
    const view = await renderInto(
      chart(
        {
          defaultTasks: tasks,
          renderBar: ({ id }) => {
            calls.push(String(id));
            return <i>{String(id)}</i>;
          },
        },
        handle,
      ),
    );
    const before = new Set(calls);
    calls.length = 0;
    await frame(() => {
      handle.current!.core.scroll({ left: 600, top: 600 });
    });
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.filter((id) => before.has(id))).toEqual([]);
    await view.unmount();
  });

  it('FR-REACT-4: wins over display.renderBar, and gives it back', async () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const own = vi.fn(() => document.createElement('b'));
    const display = { renderBar: own };
    const view = await renderInto(chart({ display, renderBar: () => <Probe label="slot" /> }));
    expect(own).not.toHaveBeenCalled();
    expect(warnings.mock.calls.flat().join(' ')).toContain('renderBar');
    await view.render(chart({ display }));
    await frame();
    expect(hosts('bar')).toEqual([]);
    expect(own).toHaveBeenCalled();
    await view.unmount();
  });
});

describe('renderHeaderCell (FR-REACT-4, FR-SCALE-4)', () => {
  it('FR-REACT-4, FR-SCALE-4: draws the ReactNode in the label of a cell, null keeps the built-in label', async () => {
    const plain = await renderInto(chart());
    const built = labels('day');
    await plain.unmount();
    const view = await renderInto(
      chart({
        renderHeaderCell: ({ unit, label }) =>
          unit === 'month' ? <Probe label={`cell ${label}`} text={label} /> : null,
      }),
    );
    expect(labels('month')[0]).toMatch(/\|light\|0$/);
    expect(
      document.querySelector('.gantt__header-label > [data-slot="headerCell"]'),
    ).not.toBeNull();
    expect(labels('day')).toEqual(built);
    await view.unmount();
    expect(live).toEqual([]);
  });

  it('FR-REACT-4: the state of a cell survives a scroll, and a cell that leaves is unmounted', async () => {
    const handle: Handle = createRef();
    const view = await renderInto(
      chart(
        {
          renderHeaderCell: ({ row, start }) => (
            <Probe label={`${String(row)} ${start.toDateString()}`} />
          ),
        },
        handle,
      ),
    );
    const name = '1 Wed Mar 04 2026';
    await click(probe(name)!);
    const { scrollLeft } = handle.current!.core.getSnapshot().timeline;
    const before = mounts.length;
    await frame(() => {
      handle.current!.core.scroll({ left: scrollLeft + 10, top: 0 });
    });
    expect(probe(name)?.textContent).toBe('|light|1');
    expect(mounts).toHaveLength(before);
    await frame(() => {
      handle.current!.core.scroll({ left: scrollLeft + 4000, top: 0 });
    });
    expect(probe(name)).toBeNull();
    expect(live.sort()).toEqual(
      [...document.querySelectorAll<HTMLElement>('[data-probe]')]
        .map((n) => n.dataset.probe)
        .sort(),
    );
    await view.unmount();
  });
});

describe('a bar or a header cell that throws (FR-REACT-4, FR-EVT-1)', () => {
  it('FR-REACT-4, FR-EVT-1: the error goes to onError and the chart draws its own in place', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onError = vi.fn();
    const failure = new Error('no bar');
    const view = await renderInto(
      chart({
        onError,
        renderBar: ({ id }) => {
          if (id === 'a') throw failure;
          return <Probe label="b" />;
        },
        renderHeaderCell: ({ unit }) => {
          if (unit === 'month') throw failure;
          return <i>day</i>;
        },
      }),
    );
    expect(builtIn('a')).toBe(true);
    expect(barOf('a').querySelector('.gantt__bar-label')?.textContent).toBe('A');
    expect(probe('b')).not.toBeNull();
    expect(labels('month').every((label) => label !== '')).toBe(true);
    expect(labels('day')[0]).toBe('day');
    expect(onError).toHaveBeenCalled();
    expect(
      onError.mock.calls.every(([payload]) => (payload as { error: unknown }).error === failure),
    ).toBe(true);
    await view.unmount();
  });
});

describe('on a server (FR-REACT-6)', () => {
  it('FR-REACT-4: neither function is called', () => {
    const render = vi.fn(() => null);
    renderToString(chart({ renderBar: render, renderHeaderCell: render }));
    expect(render).not.toHaveBeenCalled();
  });
});
