import { deepFreeze } from '@ganttlane/fixtures';
import { describe, expect, it } from 'vitest';

import type { PointerInput } from '../interaction';
import type { Link, Task, TaskId } from '../model';
import { createGanttCore, type GanttCore, type GanttCoreOptions } from './index';

const DAY_PX = 40;

// 2026-03-02 is a Monday. A: Mon..Wed; B: the next Monday and Tuesday.
const TASKS: readonly Task[] = deepFreeze([
  { id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-04' },
  { id: 'b', name: 'B', start: '2026-03-09', end: '2026-03-10' },
]);
const LINKS: readonly Link[] = deepFreeze([{ id: 'a-b', source: 'a', target: 'b' }]);

function chart(options: Partial<GanttCoreOptions> = {}): GanttCore {
  const gantt = createGanttCore({
    tasks: TASKS,
    links: LINKS,
    calendar: { weekends: [0, 6] },
    scheduling: { propagation: 'push-forward' },
    history: true,
    now: () => '2026-03-04',
    scroll: { initial: 'start', autoScroll: false },
    ...options,
  });
  gantt.setViewport({ width: 2000, height: 600 });
  expect(gantt.getIssues().options).toEqual([]);
  return gantt;
}

/** The start and the inclusive end of a task, as ISO dates. */
function span(gantt: GanttCore, id: TaskId): string {
  const task = gantt.getTask(id);
  const iso = (d: Date | undefined): string =>
    d === undefined ? '' : d.toLocaleDateString('en-CA');
  return `${iso(task?.start)}/${iso(task?.end)}`;
}

let clock = 0;

/** A pointer event `dx` px right of the middle of a bar, as `send` takes it. */
function pointer(
  gantt: GanttCore,
  id: TaskId,
  type: PointerInput['type'],
  dx: number,
): PointerInput {
  const bar = gantt.getBarRect(id)!;
  clock += 10;
  return {
    type,
    pointerId: 1,
    x: bar.x + bar.width / 2 + dx,
    y: bar.y + bar.height / 2,
    time: clock,
    event: { type },
    ...(type === 'down' ? { target: { kind: 'task' as const, id, part: 'body' as const } } : {}),
  };
}

describe("createGanttCore with scheduling.propagation 'push-forward' (FR-SCH-1)", () => {
  it('FR-SCH-1: updateTask is held back by the links of the task, its other values are exact', async () => {
    const gantt = chart();
    await gantt.updateTask('b', { start: '2026-02-23' });
    // Not before A ends, with the length it had.
    expect(span(gantt, 'b')).toBe('2026-03-05/2026-03-06');
    // A Saturday the caller asks for stays one.
    await gantt.updateTask('b', { start: '2026-03-14', end: '2026-03-15' });
    expect(span(gantt, 'b')).toBe('2026-03-14/2026-03-15');
  });

  it('FR-SCH-1, FR-SCH-9: the successor an update pushes starts on a working day', async () => {
    const gantt = chart();
    // A ends on Friday the 13th.
    await gantt.updateTask('a', { end: '2026-03-13' });
    expect(span(gantt, 'b')).toBe('2026-03-16/2026-03-17');
  });

  it('FR-SCH-1, FR-TX-5: undo and redo restore the pushed dates, without pulling anything back', async () => {
    const gantt = chart();
    await gantt.updateTask('a', { end: '2026-03-13' });
    expect(gantt.undo()).toMatchObject({ status: 'undone' });
    expect([span(gantt, 'a'), span(gantt, 'b')]).toEqual([
      '2026-03-02/2026-03-04',
      '2026-03-09/2026-03-10',
    ]);
    expect(gantt.redo()).toMatchObject({ status: 'redone' });
    expect(span(gantt, 'b')).toBe('2026-03-16/2026-03-17');
    // Moving A back is an edit of its own: B stays where it is.
    await gantt.updateTask('a', { end: '2026-03-04' });
    expect(span(gantt, 'b')).toBe('2026-03-16/2026-03-17');
  });

  it('FR-SCH-1, FR-EDIT-9: a nudge against a link that holds the task changes nothing', async () => {
    const gantt = chart();
    await gantt.updateTask('b', { start: '2026-03-05', end: '2026-03-06' });
    expect(await gantt.nudge('b', 'move', -1)).toMatchObject({ status: 'unchanged' });
    expect(await gantt.nudge('b', 'resize-start', -1)).toMatchObject({ status: 'unchanged' });
    expect(await gantt.nudge('a', 'resize-end', 1)).toMatchObject({ status: 'committed' });
    expect(span(gantt, 'b')).toBe('2026-03-06/2026-03-07');
  });

  it('FR-SCH-1, FR-EDIT-6: a drag previews what the drop commits', () => {
    const gantt = chart();
    gantt.send(pointer(gantt, 'b', 'down', 0));
    gantt.send(pointer(gantt, 'b', 'move', -14 * DAY_PX));
    // Held at the end of A, however far left the pointer is.
    const preview = gantt.getSnapshot().state.draft?.changeSet.changes;
    expect(preview?.map((change) => change.id)).toEqual(['b']);
    expect(new Date(preview![0]!.after.start).getUTCDate()).toBe(5);
    gantt.send(pointer(gantt, 'b', 'up', -14 * DAY_PX));
    expect(span(gantt, 'b')).toBe('2026-03-05/2026-03-06');
  });

  it('FR-SCH-1: loading data, adding a link and replacing the tasks move nothing', async () => {
    // B before A: the link is broken as the data is loaded.
    const early = TASKS.map((task) =>
      task.id === 'b' ? { ...task, start: '2026-02-23', end: '2026-02-24' } : { ...task },
    );
    const lagged = [{ source: 'a', target: 'b', lag: 0 }];
    const gantt = chart({ tasks: early, links: lagged });
    expect(span(gantt, 'b')).toBe('2026-02-23/2026-02-24');
    gantt.setTasks(early.map((task) => ({ ...task })));
    expect(span(gantt, 'b')).toBe('2026-02-23/2026-02-24');

    const other = chart({ tasks: early, links: [] });
    expect(await other.addLink(lagged[0]!)).toMatchObject({ status: 'created' });
    expect(span(other, 'b')).toBe('2026-02-23/2026-02-24');
  });

  it('FR-SCH-1, FR-EVT-2: what a before-hook answers is committed without another push', async () => {
    const gantt = chart({
      onBeforeTaskChange: ({ changeSet }) => ({
        ...changeSet,
        changes: changeSet.changes.filter((change) => change.cause === 'direct'),
      }),
    });
    await gantt.updateTask('a', { end: '2026-03-13' });
    expect([span(gantt, 'a'), span(gantt, 'b')]).toEqual([
      '2026-03-02/2026-03-13',
      '2026-03-09/2026-03-10',
    ]);
  });

  it('FR-SCH-1: switching the policy applies to the next edit', async () => {
    const gantt = chart({ scheduling: { propagation: 'preserve-lag' } });
    gantt.setOptions({ scheduling: { propagation: 'push-forward' } });
    await gantt.updateTask('a', { start: '2026-03-03' });
    expect(span(gantt, 'b')).toBe('2026-03-09/2026-03-10');
  });
});
