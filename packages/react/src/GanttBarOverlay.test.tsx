import * as React from 'react';
import { act, type ReactElement, type ReactNode, useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import { GanttBarOverlay } from './GanttBarOverlay';
import { GanttChart, GanttRoot } from './GanttRoot';
import { renderInto, stubScrollerSize, trackListeners } from './testing';
import { below, frame, options, root, run, setUpRoot, TASKS } from './testing/root';
import type { GanttInstance } from './types';
import { useGantt } from './use-gantt';
import type { GanttBar } from './use-gantt-bar';

setUpRoot();

/** Every task is in the 600 px of the chart in this view. */
const week = {
  defaultViewMode: 'week',
  scroll: { initial: 'first-task', behavior: 'instant' },
} as const;

/** `<Activity>` is React 19.2+; the package itself needs nothing of it. */
const Activity = (
  React as unknown as {
    Activity?: (props: { mode: 'visible' | 'hidden'; children: ReactNode }) => ReactElement;
  }
).Activity;

const content = (): HTMLElement | null => document.querySelector<HTMLElement>('.panel');
const host = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-gantt-overlay]');
/** The box the overlay is cut by, which also hides it. */
const layer = (): HTMLElement => host()!.firstElementChild as HTMLElement;
const anchor = (): HTMLElement => layer().firstElementChild as HTMLElement;
const shown = (): boolean => content() !== null && layer().style.display !== 'none';

/** A control with state of its own, to see whether it survives. */
function Counter(): ReactElement {
  const [count, setCount] = useState(0);
  return (
    <button
      type="button"
      onClick={() => {
        setCount(count + 1);
      }}
    >
      {count}
    </button>
  );
}

const counter = (): HTMLButtonElement => content()!.querySelector('button')!;

/** Where the bar of task `id` is, in the chart's own corner. */
function boxOf(gantt: GanttInstance, id: string) {
  const rect = gantt.getBarRect(id)!;
  const snapshot = gantt.getSnapshot();
  return {
    x: rect.x - snapshot.timeline.scrollLeft,
    y: rect.y - snapshot.scrollTop + snapshot.layout.rows.headerHeight,
    width: rect.width,
    height: rect.height,
  };
}

const scrollBy = (gantt: GanttInstance, left: number, top = 0): Promise<void> =>
  run(() => {
    const { scrollTop, timeline } = gantt.getSnapshot();
    gantt.scrollTo({
      left: timeline.scrollLeft + left,
      top: scrollTop + top,
      behavior: 'instant',
    });
    root.frames.step();
  });

describe('<GanttBarOverlay>', () => {
  it('FR-REACT-6: it is a div in the chart, outside the scroller and under the popovers', async () => {
    await below(
      <GanttBarOverlay task="a" className="panel" id="p" aria-label="Task" data-x="1">
        Alpha
      </GanttBarOverlay>,
    );
    expect(shown()).toBe(true);
    expect(content()!.textContent).toBe('Alpha');
    expect(content()).toMatchObject({ id: 'p', tagName: 'DIV' });
    expect(content()!.getAttribute('aria-label')).toBe('Task');
    expect(content()!.dataset.x).toBe('1');
    const chart = document.querySelector('.gantt')!;
    expect(host()!.parentElement).toBe(chart);
    expect(content()!.closest('.gantt__scroller')).toBeNull();
    expect(host()!.nextElementSibling?.classList.contains('gantt__layer')).toBe(true);
    // No look of its own: the application's style reaches its div, and nothing else is set on it.
    expect(content()!.style.flexShrink).toBe('0');
    expect(content()!.style.position).toBe('');
    expect(content()!.className).toBe('panel');
    expect(layer().style.pointerEvents).toBe('none');
  });

  it('FR-REACT-6: it is placed below, above and beside the bar, with its offset', async () => {
    const overlay = (placement: 'bottom' | 'top' | 'start' | 'end', offset?: number) => (
      <GanttBarOverlay task="g" className="panel" placement={placement} offset={offset}>
        x
      </GanttBarOverlay>
    );
    const { gantt, again } = await below(overlay('bottom'), week);
    const box = boxOf(gantt(), 'g');
    const at = () => ({
      left: anchor().style.left,
      top: anchor().style.top,
      align: anchor().style.alignItems,
      justify: anchor().style.justifyContent,
    });
    expect(at()).toEqual({
      left: `${box.x}px`,
      top: `${box.y + box.height + 6}px`,
      align: 'flex-start',
      justify: 'flex-start',
    });
    await again(overlay('top', 2));
    expect(at()).toMatchObject({ top: `${box.y - 2}px`, align: 'flex-end' });
    await again(overlay('start'));
    expect(at()).toMatchObject({
      left: `${box.x - 6}px`,
      top: `${box.y + box.height / 2}px`,
      align: 'center',
      justify: 'flex-end',
    });
    await again(overlay('end', 0));
    expect(at()).toMatchObject({ left: `${box.x + box.width}px`, justify: 'flex-start' });
  });

  it('FR-I18N-3: right to left it is placed from the right, at the start of the bar', async () => {
    const { gantt } = await below(
      <GanttBarOverlay task="g" className="panel">
        x
      </GanttBarOverlay>,
      { ...week, direction: 'rtl' },
    );
    const box = boxOf(gantt(), 'g');
    expect(anchor().style.right).toBe(`${box.x}px`);
    expect(anchor().style.left).toBe('');
    expect(host()!.closest('.gantt')!.getAttribute('dir')).toBe('rtl');
  });

  it('FR-REACT-6: a task of undefined, or one the chart does not have, draws nothing', async () => {
    const { again } = await below(
      <GanttBarOverlay task={undefined} className="panel">
        x
      </GanttBarOverlay>,
    );
    expect(content()).toBeNull();
    await again(
      <GanttBarOverlay task="nope" className="panel">
        x
      </GanttBarOverlay>,
    );
    expect(content()).toBeNull();
  });

  it('FR-REACT-6: a function of the bar is called with what the chart shows, and follows the scroll', async () => {
    const seen: (number | undefined)[] = [];
    const { gantt } = await below(
      <GanttBarOverlay task="g" className="panel">
        {(bar) => {
          seen.push(bar.box?.left);
          return bar.task.name;
        }}
      </GanttBarOverlay>,
      week,
    );
    expect(content()!.textContent).toBe('Group');
    const left = seen.at(-1)!;
    const before = anchor().style.left;
    await scrollBy(gantt(), 30);
    expect(seen.at(-1)).toBe(left - 30);
    expect(anchor().style.left).not.toBe(before);
  });

  it('FR-REACT-6: it follows the bar while it is dragged', async () => {
    const { gantt } = await below(
      <GanttBarOverlay task="a" className="panel">
        {(bar) => (bar.isDragging ? 'dragging' : 'still')}
      </GanttBarOverlay>,
    );
    const rect = gantt().getBarRect('a')!;
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const before = Number.parseFloat(anchor().style.left);
    await run(() => {
      gantt().core.send({ type: 'down', pointerId: 1, x, y, time: 0 });
      gantt().core.send({ type: 'move', pointerId: 1, x: x - 90, y, time: 10 });
      root.frames.step();
    });
    expect(content()!.textContent).toBe('dragging');
    expect(Number.parseFloat(anchor().style.left)).toBeLessThan(before);
  });

  it('FR-REACT-6: out of view it is hidden but stays mounted, so what is in it survives', async () => {
    const { gantt } = await below(
      <GanttBarOverlay task="a" className="panel">
        <Counter />
      </GanttBarOverlay>,
    );
    await run(() => {
      counter().click();
    });
    await scrollBy(gantt(), 1000);
    expect(shown()).toBe(false);
    expect(counter().textContent).toBe('1');
    await scrollBy(gantt(), -1000);
    expect(shown()).toBe(true);
    expect(counter().textContent).toBe('1');
  });

  it('FR-REACT-6: under the header it is hidden', async () => {
    stubScrollerSize(600, 90);
    const { gantt } = await below(
      <GanttBarOverlay task="a" className="panel">
        x
      </GanttBarOverlay>,
    );
    expect(shown()).toBe(true);
    // Bar `a` is in the first row: 40 px up, and it is all under the header.
    await scrollBy(gantt(), 0, 40);
    expect(shown()).toBe(false);
  });

  it('FR-REACT-6: a task without a bar is hidden, and shown when it gets one', async () => {
    const { gantt } = await below(
      <GanttBarOverlay task="g1" className="panel">
        x
      </GanttBarOverlay>,
      { ...week, defaultExpandedKeys: [] },
    );
    expect(shown()).toBe(false);
    await run(() => {
      gantt().toggle('g');
      root.frames.step();
    });
    expect(shown()).toBe(true);
  });

  it('FR-REACT-6: what is in it starts anew for another task', async () => {
    const overlay = (task: string) => (
      <GanttBarOverlay task={task} className="panel">
        <Counter />
      </GanttBarOverlay>
    );
    const { again } = await below(overlay('a'));
    await run(() => {
      counter().click();
    });
    await again(overlay('g'));
    expect(counter().textContent).toBe('0');
  });

  it('FR-REACT-6: a press in it selects nothing and keeps the selection', async () => {
    const { gantt } = await below(
      <GanttBarOverlay task="a" className="panel">
        x
      </GanttBarOverlay>,
      { selection: { onClick: true } },
    );
    await run(() => {
      gantt().select(['g']);
    });
    await run(() => {
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'click']) {
        content()!.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0 }));
      }
    });
    expect(gantt().getSnapshot().feedback.phase).toBe('idle');
    expect(gantt().getSnapshot().selection.tasks).toEqual(['g']);
  });

  it('FR-REACT-6: the wheel over it scrolls the chart, but not the zoom gesture, and not what scrolls itself', async () => {
    await below(
      <GanttBarOverlay task="a" className="panel">
        <ul style={{ overflowY: 'auto' }}>
          <li>one</li>
        </ul>
      </GanttBarOverlay>,
    );
    const scroller = document.querySelector<HTMLElement>('.gantt__scroller')!;
    const wheel = (target: Element, init: WheelEventInit): WheelEvent => {
      const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
      // happy-dom leaves the modifiers of a wheel out.
      for (const key of ['shiftKey', 'ctrlKey'] as const) {
        Object.defineProperty(event, key, { value: init[key] === true });
      }
      target.dispatchEvent(event);
      return event;
    };
    const scroll = vi.spyOn(scroller, 'scrollBy');
    wheel(content()!, { deltaX: 5, deltaY: 7 });
    expect(scroll).toHaveBeenLastCalledWith({ left: 5, top: 7, behavior: 'instant' });
    // Lines, as a mouse wheel reports them in Firefox; Shift turns the wheel sideways.
    wheel(content()!, { deltaY: 2, deltaMode: 1, shiftKey: true });
    expect(scroll).toHaveBeenLastCalledWith({ left: 80, top: 0, behavior: 'instant' });
    scroll.mockClear();
    wheel(content()!, { deltaY: 7, ctrlKey: true });
    const list = content()!.querySelector('ul')!;
    Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 100 });
    wheel(list.querySelector('li')!, { deltaY: 7 });
    expect(scroll).not.toHaveBeenCalled();
  });

  it('FR-REACT-6: it attaches to a chart that comes after it, and again to a new element', async () => {
    function App({ chart }: { chart: boolean }): ReactElement {
      return (
        <GanttRoot {...options()}>
          <GanttBarOverlay task="a" className="panel">
            <Counter />
          </GanttBarOverlay>
          {chart ? <GanttChart /> : null}
        </GanttRoot>
      );
    }
    const view = await renderInto(<App chart />);
    await frame();
    expect(shown()).toBe(true);
    await run(() => {
      counter().click();
    });
    const kept = content();
    await view.render(<App chart={false} />);
    expect(content()).toBeNull();
    await view.render(<App chart />);
    await frame();
    expect(content()).toBe(kept);
    expect(counter().textContent).toBe('1');
    expect(document.querySelectorAll('[data-gantt-overlay]')).toHaveLength(1);
  });

  it('FR-REACT-5: under StrictMode there is one, and nothing is left after it', async () => {
    const tracker = trackListeners();
    const { view } = await below(
      <GanttBarOverlay task="a" className="panel">
        x
      </GanttBarOverlay>,
      {},
      true,
    );
    expect(document.querySelectorAll('[data-gantt-overlay]')).toHaveLength(1);
    expect(document.querySelectorAll('.panel')).toHaveLength(1);
    expect(shown()).toBe(true);
    await view.unmount();
    expect(host()).toBeNull();
    expect(tracker.alive().filter((each) => each.type === 'wheel')).toEqual([]);
    tracker.restore();
  });

  it.skipIf(Activity === undefined)(
    'FR-REACT-6: a hidden <Activity> takes it away and gives it back with its state',
    async () => {
      const Hidden = Activity!;
      function App({ mode }: { mode: 'visible' | 'hidden' }): ReactElement {
        return (
          <Hidden mode={mode}>
            <GanttRoot {...options()}>
              <GanttChart />
              <GanttBarOverlay task="a" className="panel">
                <Counter />
              </GanttBarOverlay>
            </GanttRoot>
          </Hidden>
        );
      }
      const view = await renderInto(<App mode="visible" />);
      await frame();
      await run(() => {
        counter().click();
      });
      await view.render(<App mode="hidden" />);
      expect(host()).toBeNull();
      await view.render(<App mode="visible" />);
      await frame();
      expect(shown()).toBe(true);
      expect(counter().textContent).toBe('1');
    },
  );

  it('FR-REACT-5: a server renders nothing of it, and hydration agrees', async () => {
    const ui = (
      <GanttRoot {...options()}>
        <GanttChart />
        <GanttBarOverlay task="a" className="panel">
          x
        </GanttBarOverlay>
      </GanttRoot>
    );
    const html = renderToString(ui);
    expect(html).not.toContain('panel');
    const container = document.createElement('div');
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    container.append(
      ...Array.from(parsed.body.childNodes, (node) => document.importNode(node, true)),
    );
    document.body.append(container);
    const errors = vi.spyOn(console, 'error');
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const hydrated = await act(() => Promise.resolve(hydrateRoot(container, ui)));
    await frame();
    expect(shown()).toBe(true);
    expect(errors).not.toHaveBeenCalled();
    await act(() => {
      hydrated.unmount();
      return Promise.resolve();
    });
  });

  it('FR-REACT-6: it takes a chart from useGantt, and says so without any', async () => {
    function Alone(): ReactElement {
      const mine = useGantt(options({ defaultTasks: [TASKS[0]!] }));
      const { setContainer } = mine;
      return (
        <>
          <div ref={setContainer} />
          <GanttBarOverlay task="a" gantt={mine} className="panel">
            {(bar) => bar.task.name}
          </GanttBarOverlay>
        </>
      );
    }
    await renderInto(<Alone />);
    await frame();
    expect(content()!.textContent).toBe('Alpha');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderToString(<GanttBarOverlay task="a" />)).toThrow(
      /GanttBarOverlay needs a chart/,
    );
  });

  it('FR-REACT-6: TData of the chart types the bar of the function', () => {
    interface Row {
      readonly team: string;
    }
    // Only a type check: the function is never called.
    function Typed(): ReactElement {
      const mine = useGantt<Row>({});
      return (
        <>
          <GanttBarOverlay task="a" gantt={mine}>
            {(bar) => {
              expectTypeOf(bar).toEqualTypeOf<GanttBar<Row>>();
              return null;
            }}
          </GanttBarOverlay>
          <GanttBarOverlay<Row> task={undefined}>
            {(bar) => bar.task.task.data?.team}
          </GanttBarOverlay>
        </>
      );
    }
    expect(Typed).toBeTypeOf('function');
  });
});
