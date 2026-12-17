import type { ContextMenuContext, Task, TaskId } from '@ganttlane/dom';
import type { ReactElement } from 'react';
import { act, createRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Gantt } from './Gantt';
import {
  cleanUpDocument,
  createManualFrames,
  type ListenerTracker,
  type ManualFrames,
  renderInto,
  stubScrollerSize,
  trackListeners,
} from './testing';
import type { GanttHandle, GanttProps } from './types';

const TASKS: readonly Task[] = [
  { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-06' },
  { id: 'b', name: 'B', start: '2026-03-09', end: '2026-03-13' },
];

let tracker: ListenerTracker;
let frames: ManualFrames;

beforeEach(() => {
  frames = createManualFrames();
  tracker = trackListeners();
  stubScrollerSize(800, 400);
});

afterEach(() => {
  tracker.restore();
  vi.restoreAllMocks();
  cleanUpDocument();
});

interface Handle {
  current: GanttHandle | null;
}

const menu = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('.gantt__popover[data-kind="context"]');
const items = (): HTMLElement[] => [
  ...(menu()?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []),
];

async function rightClick(id: string): Promise<boolean> {
  const track = document.querySelector(`.gantt__bar[data-task-id="${id}"] .gantt__bar-track`)!;
  const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  await act(async () => {
    track.dispatchEvent(event);
    await Promise.resolve();
  });
  return event.defaultPrevented;
}

async function draw(): Promise<void> {
  await act(async () => {
    frames.step();
    await Promise.resolve();
  });
}

const key = async (name: string): Promise<void> => {
  await act(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
    await Promise.resolve();
  });
};

function chart(props: Partial<GanttProps> = {}, handle: Handle = createRef()): ReactElement {
  return (
    <Gantt
      ref={handle}
      defaultTasks={TASKS}
      now={() => '2026-03-04'}
      renderer={{ frames }}
      {...props}
    />
  );
}

/** A menu of the application: `ReactNode` with its own buttons. */
const renderMenu = (context: ContextMenuContext): ReactElement => (
  <div>
    <strong>{context.task.name}</strong>
    <button type="button" role="menuitem">
      Open
    </button>
    <button type="button" role="menuitem">
      {`Selected: ${context.selection.join(',')}`}
    </button>
  </div>
);

describe('renderContextMenu (FR-REACT-4, FR-TIP-7)', () => {
  it('FR-REACT-4: draws the ReactNode in the menu, with the context of the task', async () => {
    const view = await renderInto(chart({ renderContextMenu: renderMenu }));
    await draw();

    expect(await rightClick('b')).toBe(true);

    expect(menu()?.getAttribute('role')).toBe('menu');
    expect(menu()?.querySelector('strong')?.textContent).toBe('B');
    expect(items().map((item) => item.textContent)).toEqual(['Open', 'Selected: b']);
    expect(document.activeElement).toBe(items()[0]);
    await key('ArrowDown');
    expect(document.activeElement).toBe(items()[1]);
    await view.unmount();
  });

  it('FR-REACT-4: a menu that draws nothing for a task leaves it to the browser', async () => {
    const view = await renderInto(chart({ renderContextMenu: () => null }));
    await draw();

    expect(await rightClick('b')).toBe(false);

    expect(menu()).toBeNull();
    await view.unmount();
  });

  it('FR-REACT-4: rendering the parent again keeps the open menu and what was focused', async () => {
    let again!: () => void;
    function App(): ReactElement {
      const [renders, setRenders] = useState(0);
      again = () => {
        setRenders((n) => n + 1);
      };
      // A new function on every render, as applications write it.
      return chart({
        className: `renders-${String(renders)}`,
        renderContextMenu: (context) => renderMenu(context),
      });
    }
    const view = await renderInto(<App />);
    await draw();
    await rightClick('b');
    await draw();
    await key('ArrowDown');
    const shown = menu();
    const item = document.activeElement;

    await act(async () => {
      again();
      await Promise.resolve();
    });
    await draw();

    expect(menu()).toBe(shown);
    expect(document.activeElement).toBe(item);
    await view.unmount();
  });

  it('FR-REACT-4: with `selectedKeys` controlled, the selection the menu makes is reported', async () => {
    const changes: (readonly TaskId[])[] = [];
    function App(): ReactElement {
      const [selected, setSelected] = useState<readonly TaskId[]>(['a']);
      return chart({
        renderContextMenu: renderMenu,
        selection: { onClick: true },
        selectedKeys: selected,
        onSelectionChange: (keys) => {
          changes.push(keys);
          setSelected(keys);
        },
      });
    }
    const view = await renderInto(<App />);
    await draw();

    await rightClick('b');
    await draw();

    expect(changes).toEqual([['b']]);
    expect(menu()?.querySelector('strong')?.textContent).toBe('B');
    await view.unmount();
  });

  it('FR-REACT-5: under StrictMode there is one menu, and nothing is left behind', async () => {
    const view = await renderInto(chart({ renderContextMenu: renderMenu }), { strict: true });
    await draw();

    await rightClick('a');
    await draw();

    expect(document.querySelectorAll('[data-slot="contextMenu"]')).toHaveLength(1);
    await key('Escape');
    expect(menu()).toBeNull();
    expect(document.querySelectorAll('[data-slot="contextMenu"]')).toHaveLength(0);
    await view.unmount();
    expect(tracker.alive()).toEqual([]);
  });

  it('FR-TIP-7: `api.hide()` of own buttons closes the menu and gives the focus back', async () => {
    const handle: Handle = createRef();
    const view = await renderInto(
      chart(
        {
          keyboard: { barFocus: true },
          renderContextMenu: ({ api }) => (
            <button type="button" role="menuitem" onClick={() => api.hide()}>
              Done
            </button>
          ),
        },
        handle,
      ),
    );
    await draw();
    const bar = document.querySelector<SVGElement>('.gantt__bar[data-task-id="b"]')!;
    await act(async () => {
      handle.current!.focusBar('b');
      await Promise.resolve();
    });
    await act(async () => {
      bar.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }),
      );
      await Promise.resolve();
    });
    expect(document.activeElement).toBe(items()[0]);

    await act(async () => {
      items()[0]!.click();
      await Promise.resolve();
    });

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(bar);
    await view.unmount();
  });

  it('FR-TIP-7: a controlled `selectedKeys` that does not follow keeps the menu open', async () => {
    const handle: Handle = createRef();
    const view = await renderInto(
      chart(
        { selectedKeys: [], selection: { onClick: true }, renderContextMenu: renderMenu },
        handle,
      ),
    );
    await draw();

    await rightClick('b');
    await draw();

    expect(menu()).not.toBeNull();
    // The chart went back to what the prop says, and the menu's context says so.
    expect(items()[1]?.textContent).toBe('Selected: ');
    await view.unmount();
  });

  it('FR-TIP-7: the `contextMenu` option of the chart is a prop too', async () => {
    const chosen = vi.fn();
    const view = await renderInto(
      chart({
        contextMenu: { render: () => ({ actions: [{ label: 'Open', onSelect: chosen }] }) },
      }),
    );
    await draw();
    await rightClick('a');

    await act(async () => {
      items()[0]!.click();
      await Promise.resolve();
    });

    expect(chosen).toHaveBeenCalledTimes(1);
    await view.unmount();
  });
});
