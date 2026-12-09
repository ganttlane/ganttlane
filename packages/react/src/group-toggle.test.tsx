import type { Task } from '@ganttlane/dom';
import type { ReactElement } from 'react';
import { act, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Gantt } from './Gantt';
import type { ManualFrames } from './testing';
import { cleanUpDocument, createManualFrames, renderInto, stubScrollerSize } from './testing';
import type { ExpandedKeys } from './types';

// 2026-03-02 is a Monday; the day mode draws 40 px per day.
const TASKS: readonly Task[] = [
  { id: 'p', name: 'Phase', start: '2026-03-02', end: '2026-03-13' },
  { id: 'c', name: 'Child', parentId: 'p', start: '2026-03-02', end: '2026-03-04' },
  { id: 'x', name: 'Other', start: '2026-03-09', end: '2026-03-13' },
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

const bar = (container: HTMLElement, id: string): SVGElement | null =>
  container.querySelector<SVGElement>(`.gantt__bar[data-task-id="${id}"]`);
const press = (target: Element, key: string): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
};

/** An owner that holds the open parents, and follows the chart or refuses what it asks. */
function Owner({
  follow,
  onChange,
}: {
  follow: boolean;
  onChange: (keys: ExpandedKeys) => void;
}): ReactElement {
  const [keys, setKeys] = useState<ExpandedKeys>(['p']);
  return (
    <Gantt
      tasks={TASKS}
      now={NOW}
      renderer={{ frames }}
      keyboard={{ barFocus: true }}
      expandedKeys={keys}
      onExpandedChange={(next) => {
        onChange(next);
        if (follow) setKeys(next);
      }}
    />
  );
}

describe('<Gantt> display.groupToggle (FR-ROW-8, FR-REACT-1)', () => {
  it('FR-ROW-8: a group has a toggle by default, and the prop turns it off and on', async () => {
    const props = { defaultTasks: TASKS, now: NOW, renderer: { frames } };
    const view = await renderInto(<Gantt {...props} keyboard={{ barFocus: true }} />);
    expect(bar(view.container, 'p')?.querySelector('.gantt__toggle')).not.toBeNull();
    expect(bar(view.container, 'x')?.querySelector('.gantt__toggle')).toBeNull();
    expect(bar(view.container, 'p')?.getAttribute('aria-expanded')).toBe('true');

    await view.render(
      <Gantt {...props} keyboard={{ barFocus: true }} display={{ groupToggle: false }} />,
    );
    frames.step();
    expect(view.container.querySelector('.gantt__toggle')).toBeNull();
    expect(bar(view.container, 'p')?.hasAttribute('aria-expanded')).toBe(false);

    await view.render(<Gantt {...props} keyboard={{ barFocus: true }} display={{}} />);
    frames.step();
    expect(view.container.querySelector('.gantt__toggle')).not.toBeNull();
    await view.unmount();
  });

  it('FR-ROW-8: a key on the bar of an uncontrolled group shuts it and opens it again', async () => {
    const onExpandedChange = vi.fn();
    const view = await renderInto(
      <Gantt
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        keyboard={{ barFocus: true }}
        onExpandedChange={onExpandedChange}
      />,
    );
    const group = bar(view.container, 'p')!;
    group.focus();
    expect(press(group, '-').defaultPrevented).toBe(true);
    frames.step();
    expect(bar(view.container, 'c')).toBeNull();
    expect(bar(view.container, 'p')?.getAttribute('aria-expanded')).toBe('false');
    press(bar(view.container, 'p')!, '+');
    frames.step();
    expect(bar(view.container, 'c')).not.toBeNull();
    expect(onExpandedChange).toHaveBeenCalledTimes(2);
    await view.unmount();
  });

  it('FR-ROW-8, FR-REACT-1: with expandedKeys the owner decides: a refusal leaves the chart open, an answer shuts it', async () => {
    const refusing = vi.fn();
    const first = await renderInto(<Owner follow={false} onChange={refusing} />);
    const group = bar(first.container, 'p')!;
    group.focus();
    press(group, '-');
    frames.step();
    expect(refusing).toHaveBeenCalledTimes(1);
    expect(refusing).toHaveBeenLastCalledWith([]);
    expect(bar(first.container, 'c')).not.toBeNull();
    expect(bar(first.container, 'p')?.getAttribute('aria-expanded')).toBe('true');
    await first.unmount();

    const following = vi.fn();
    const second = await renderInto(<Owner follow onChange={following} />);
    const again = bar(second.container, 'p')!;
    again.focus();
    press(again, '-');
    frames.step();
    expect(following).toHaveBeenCalledTimes(1);
    expect(bar(second.container, 'c')).toBeNull();
    expect(bar(second.container, 'p')?.getAttribute('aria-expanded')).toBe('false');
    await second.unmount();
  });

  it('FR-ROW-8, FR-BAR-5: a React label on a group keeps its place beside the toggle', async () => {
    const view = await renderInto(
      <Gantt
        defaultTasks={TASKS}
        now={NOW}
        renderer={{ frames }}
        scroll={{ initial: 'start', behavior: 'instant' }}
        display={{ barLabel: 'inside' }}
        renderBarLabel={({ name }) => <b className="mine">{name}</b>}
      />,
    );
    frames.step();
    const group = bar(view.container, 'p')!;
    const toggle = group.querySelector('.gantt__toggle');
    const label = group.querySelector('.gantt__bar-label');
    expect(toggle).not.toBeNull();
    expect(label?.querySelector('.mine')?.textContent).toBe('Phase');
    // The toggle is after the label, so it is above it, and the label starts past the toggle.
    expect(label?.compareDocumentPosition(toggle!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const box = Number(label?.getAttribute('x'));
    const hit = Number(toggle?.querySelector('rect')?.getAttribute('x'));
    expect(box).toBeGreaterThanOrEqual(hit + 22);
    await view.unmount();
  });
});
