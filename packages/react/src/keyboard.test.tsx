import { act, createRef, type ReactElement, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Gantt } from './Gantt';
import { type Link, patchTasks, type Task } from './index';
import type { ManualFrames } from './testing';
import { cleanUpDocument, createManualFrames, renderInto, stubScrollerSize } from './testing';
import type { GanttHandle } from './types';

// 2026-03-02 is a Monday; the day mode draws 40 px per day.
const TASKS = [
  { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06', progress: 10 },
  { id: 'b', name: 'Bravo', start: '2026-03-09', end: '2026-03-13' },
];
const NOW = (): string => '2026-03-04';

let frames: ManualFrames;

beforeEach(() => {
  frames = createManualFrames();
  vi.useFakeTimers();
  stubScrollerSize(800, 400);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanUpDocument();
});

describe('<Gantt keyboard>: editing and announcements (FR-A11Y-1, FR-A11Y-2, FR-EDIT-9)', () => {
  it('FR-A11Y-1: a bar that takes the focus is named with its dates, progress and length', async () => {
    const view = await renderInto(
      <Gantt
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        keyboard={{ barFocus: true }}
        calendar={{ weekends: [0, 6] }}
      />,
    );
    const bar = view.container.querySelector('.gantt__bar[data-task-id="a"]');
    expect(bar?.getAttribute('aria-label')).toBe(
      'Alpha, Mar 2, 2026 – Mar 6, 2026, 10% done · 5 working days',
    );
    await view.unmount();
  });

  it('FR-A11Y-2: the live region follows the keyboard prop, and a field left out goes back to its default', async () => {
    const props = { defaultTasks: TASKS, now: NOW, renderer: { frames } };
    const view = await renderInto(<Gantt {...props} keyboard={{ barFocus: true, edit: true }} />);
    expect(view.container.querySelectorAll('.gantt__live')).toHaveLength(1);
    expect(view.container.querySelector('.gantt__live')?.getAttribute('role')).toBe('status');

    await view.render(<Gantt {...props} keyboard={{ barFocus: true }} />);
    frames.step();
    expect(view.container.querySelector('.gantt__live')).toBeNull();

    await view.render(<Gantt {...props} keyboard={{ barFocus: true, announce: true }} />);
    frames.step();
    expect(view.container.querySelectorAll('.gantt__live')).toHaveLength(1);

    await view.render(<Gantt {...props} />);
    frames.step();
    expect(view.container.querySelector('.gantt__live')).toBeNull();
    expect(view.container.querySelector('.gantt__bar')?.hasAttribute('tabindex')).toBe(true);
    await view.unmount();
  });

  it('FR-EDIT-9: the arrow keys edit the focused bar and the chart reports the move', async () => {
    const changes: string[] = [];
    const view = await renderInto(
      <Gantt
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        keyboard={{ barFocus: true, edit: true }}
        onTasksChange={(changeSet) => changes.push(changeSet.reason)}
      />,
    );
    const bar = view.container.querySelector<SVGElement>('.gantt__bar[data-task-id="a"]');
    bar?.focus();
    bar?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );
    for (let turn = 0; turn < 10; turn++) await Promise.resolve();
    frames.step();
    expect(changes).toEqual(['move']);
    expect(view.container.querySelector('.gantt__live')?.textContent).toMatch(
      /^Alpha, Mar 3, 2026/,
    );
    await view.unmount();
  });

  it('FR-EDIT-9: the handle moves a task one step, with the reason of the gesture', async () => {
    const changes: string[] = [];
    const ref = createRef<GanttHandle>();
    const view = await renderInto(
      <Gantt
        ref={ref}
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        onTasksChange={(changeSet) => changes.push(changeSet.reason)}
      />,
    );
    const result = await ref.current?.nudge('a', 'resize-end', 1);
    expect(result).toMatchObject({ status: 'committed' });
    expect(ref.current?.getTask('a')?.end).toEqual(new Date(2026, 2, 7));
    expect(await ref.current?.nudge('ghost', 'move', 1)).toEqual({
      status: 'refused',
      reason: 'unknown-task',
    });
    expect(changes).toEqual(['resize-end']);
    await view.unmount();
  });
});

describe('<Gantt keyboard.undo> (FR-TX-5)', () => {
  it('FR-TX-5: Ctrl + Z on a bar undoes the last change and Ctrl + Y redoes it', async () => {
    const ref = createRef<GanttHandle>();
    const reasons: string[] = [];
    const view = await renderInto(
      <Gantt
        ref={ref}
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        history
        keyboard={{ barFocus: true, undo: true, announce: true }}
        onTasksChange={(changeSet) => reasons.push(changeSet.reason)}
      />,
    );
    await ref.current?.nudge('a', 'move', 1);
    const bar = view.container.querySelector<SVGElement>('.gantt__bar[data-task-id="a"]');
    bar?.focus();
    const key = (name: string): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', {
        key: name,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      view.container.querySelector('.gantt__bar[data-task-id="a"]')?.dispatchEvent(event);
      return event;
    };
    expect(key('z').defaultPrevented).toBe(true);
    expect(ref.current?.getTask('a')?.start).toEqual(new Date(2026, 2, 2));
    expect(key('y').defaultPrevented).toBe(true);
    expect(ref.current?.getTask('a')?.start).toEqual(new Date(2026, 2, 3));
    expect(reasons).toEqual(['move', 'undo', 'redo']);
    expect(view.container.querySelector('.gantt__live')?.textContent).toMatch(/^Redone\. Alpha/);
    await view.unmount();
  });

  it('FR-TX-5: without the prop the key stays with the browser', async () => {
    const ref = createRef<GanttHandle>();
    const view = await renderInto(
      <Gantt
        ref={ref}
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        history
        keyboard={{ barFocus: true }}
      />,
    );
    await ref.current?.nudge('a', 'move', 1);
    const event = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    view.container.querySelector('.gantt__bar[data-task-id="a"]')?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(ref.current?.getTask('a')?.start).toEqual(new Date(2026, 2, 3));
    await view.unmount();
  });
});

describe('<Gantt keyboard>: the parts of a bar (FR-A11Y-1, FR-LINK-4)', () => {
  const press = (key: string): void => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  };
  const settle = async (): Promise<void> => {
    for (let turn = 0; turn < 12; turn++) await Promise.resolve();
    frames.step();
  };

  it('FR-A11Y-1: with controlled data a slider shows what the owner applied', async () => {
    const seen: string[] = [];
    function Owner(): ReactElement {
      const [tasks, setTasks] = useState<readonly Task[]>(TASKS);
      const [links, setLinks] = useState<readonly Link[]>([]);
      const chart = useRef<GanttHandle>(null);
      return (
        <Gantt
          ref={chart}
          tasks={tasks}
          links={links}
          now={NOW}
          renderer={{ frames }}
          keyboard={{ barFocus: true, edit: true }}
          onTasksChange={(changeSet) => {
            seen.push(changeSet.reason);
            const model = chart.current?.core.getSnapshot().state.derived.model;
            if (model) setTasks((current) => patchTasks(current, changeSet, model));
          }}
          onLinksChange={setLinks}
        />
      );
    }
    const view = await renderInto(<Owner />);
    frames.step();
    view.container.querySelector<SVGElement>('.gantt__bar[data-task-id="a"]')?.focus();
    const part = (key: string): SVGElement | null =>
      view.container.querySelector<SVGElement>(`.gantt__part[data-key="${key}"]`);
    await act(async () => {
      press('F2');
      part('end')?.focus();
      press('ArrowRight');
      await settle();
    });
    await act(settle);
    expect(seen).toEqual(['resize-end']);
    expect(part('end')?.getAttribute('aria-valuetext')).toBe('Mar 7, 2026');
    expect(document.activeElement).toBe(part('end'));

    await act(async () => {
      part('new:end')?.focus();
      press('Enter');
      press('ArrowDown');
      press('Enter');
      await settle();
    });
    await act(settle);
    expect(part('link:a:FS:b')).not.toBeNull();
    await view.unmount();
  });

  it('FR-LINK-4: the handle connects with the permissions of the pointer', async () => {
    const created: unknown[] = [];
    const ref = createRef<GanttHandle>();
    const view = await renderInto(
      <Gantt
        ref={ref}
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        onLinkCreate={(link) => created.push(link)}
      />,
    );
    expect(ref.current?.canConnect({ source: 'a', target: 'a' })).toBe('self');
    expect(await ref.current?.connect({ source: 'a', target: 'b' })).toMatchObject({
      status: 'created',
    });
    expect(await ref.current?.connect({ source: 'a', target: 'b' })).toEqual({
      status: 'refused',
      reason: 'duplicate',
    });
    expect(created).toHaveLength(1);
    expect(ref.current?.canConnect({ source: 'b', target: 'a' })).toBe('cycle');
    await view.unmount();
  });

  it('FR-TIP-8: a controlled selection that does not change leaves the link menu open', async () => {
    const view = await renderInto(
      <Gantt
        defaultTasks={TASKS}
        defaultLinks={[{ id: 'ab', source: 'a', target: 'b' }]}
        selectedKeys={['b']}
        now={NOW}
        renderer={{ frames }}
        keyboard={{ barFocus: true }}
      />,
    );
    frames.step();
    view.container.querySelector<SVGElement>('.gantt__bar[data-task-id="a"]')?.focus();
    await act(async () => {
      press('F2');
      press('Enter');
      await settle();
    });
    await act(settle);
    expect(view.container.querySelector('.gantt__popover[data-kind="link"]')).not.toBeNull();
    await view.unmount();
  });

  it('FR-TIP-8: renderTooltip is drawn for the bar with the keyboard focus', async () => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
      return selector === ':focus-visible' ? true : matches.call(this, selector);
    });
    const view = await renderInto(
      <Gantt
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        keyboard={{ barFocus: true }}
        renderTooltip={({ task }) => <em>{`Owner of ${task.name}`}</em>}
      />,
    );
    frames.step();
    await act(async () => {
      view.container.querySelector<SVGElement>('.gantt__bar[data-task-id="a"]')?.focus();
      await settle();
    });
    await act(settle);
    expect(view.container.querySelector('.gantt__popover em')?.textContent).toBe('Owner of Alpha');
    await view.unmount();
  });
});
