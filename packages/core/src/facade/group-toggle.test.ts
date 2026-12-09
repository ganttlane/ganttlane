import { deepFreeze } from '@ganttlane/fixtures';
import { describe, expect, it } from 'vitest';

import type { HitTarget, PointerInput } from '../interaction';
import type { Task, TaskId } from '../model';
import { createGanttCore, type GanttCore, type GanttCoreOptions } from './index';

// Six rows of 48 px (the default): a group of three under a header of 75 px.
const TASKS: readonly Task[] = deepFreeze([
  { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-06' },
  { id: 'phase', name: 'Phase', start: '2026-03-16', end: '2026-03-27' },
  { id: 'one', name: 'One', parentId: 'phase', start: '2026-03-16', end: '2026-03-18' },
  { id: 'two', name: 'Two', parentId: 'phase', start: '2026-03-19', end: '2026-03-20' },
  { id: 'three', name: 'Three', parentId: 'phase', start: '2026-03-23', end: '2026-03-27' },
  { id: 'late', name: 'Late', start: '2026-09-01', end: '2026-09-04' },
]);

function chart(options: Partial<GanttCoreOptions> = {}, height = 200): GanttCore {
  const gantt = createGanttCore({
    tasks: TASKS,
    calendar: { weekends: [] },
    now: () => '2026-03-04',
    scroll: { initial: 'start', behavior: 'instant' },
    ...options,
  });
  gantt.setViewport({ width: 400, height });
  return gantt;
}

let clock = 0;
function pointer(type: PointerInput['type'], at: { x: number; y: number }, target?: HitTarget) {
  clock += 10;
  return { type, pointerId: 1, x: at.x, y: at.y, time: clock, event: { type }, target };
}

/** A point on the bar of a task, in the content coordinates `send` takes. */
function on(gantt: GanttCore, id: TaskId): { x: number; y: number } {
  const bar = gantt.getBarRect(id);
  if (bar === undefined) throw new Error(`no bar for ${String(id)}`);
  return { x: bar.x + 12, y: bar.y + bar.height / 2 };
}

/** What a renderer sends over the toggle it drew on the bar of `id`. */
function pressToggle(gantt: GanttCore, id: TaskId): void {
  const target: HitTarget = { kind: 'task', id, part: 'toggle' };
  const at = gantt.getBarRect(id) === undefined ? { x: 1, y: 1 } : on(gantt, id);
  gantt.send(pointer('down', at, target));
  gantt.send(pointer('up', at, target));
}

describe('createGanttCore: the toggle of a group on its bar (FR-ROW-8)', () => {
  it('FR-ROW-8, FR-ROW-2: a click on the toggle shuts the group and opens it again', () => {
    const gantt = chart();
    const keys: unknown[] = [];
    gantt.on('expandedChange', (expandedKeys) => keys.push(expandedKeys));
    pressToggle(gantt, 'phase');
    expect(gantt.getRows().map((row) => row.id)).toEqual(['design', 'phase', 'late']);
    expect(keys).toHaveLength(1);
    pressToggle(gantt, 'phase');
    expect(gantt.getRows().map((row) => row.id)).toEqual([
      'design',
      'phase',
      'one',
      'two',
      'three',
      'late',
    ]);
    expect(keys).toHaveLength(2);
  });

  it('FR-ROW-8: it is no click on the task: no taskClick, no double click, nothing selected', () => {
    const gantt = chart({ selection: { onClick: true } });
    gantt.select(['design']);
    const heard: unknown[] = [];
    gantt.on('taskClick', (record) => heard.push(['click', record.id]));
    gantt.on('taskDoubleClick', (record) => heard.push(['double', record.id]));
    gantt.on('selectionChange', (selected) => heard.push(['selection', selected]));
    pressToggle(gantt, 'phase');
    pressToggle(gantt, 'phase');
    expect(heard).toEqual([]);
    expect(gantt.getSnapshot().selection.tasks).toEqual(['design']);
  });

  it('FR-ROW-8: a click on the body of the same bar is still a click on the task', () => {
    const gantt = chart({ selection: { onClick: true } });
    const heard: unknown[] = [];
    gantt.on('taskClick', (record) => heard.push(record.id));
    pressToggle(gantt, 'phase');
    const bar = gantt.getBarRect('phase')!;
    const middle = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 };
    gantt.send(pointer('down', middle));
    gantt.send(pointer('up', middle));
    expect(heard).toEqual(['phase']);
    expect(gantt.getSnapshot().selection.tasks).toEqual(['phase']);
  });

  it('FR-ROW-8: the link that is selected stays selected', () => {
    const gantt = chart({
      links: [{ source: 'design', target: 'phase', type: 'FS' }],
    });
    const linkId = 'design:FS:phase';
    expect(gantt.getLink(linkId)).toBeDefined();
    gantt.send(pointer('down', { x: 1, y: 1 }, { kind: 'link', id: linkId }));
    gantt.send(pointer('up', { x: 1, y: 1 }, { kind: 'link', id: linkId }));
    expect(gantt.getSnapshot().selection.link).toBe(linkId);
    pressToggle(gantt, 'phase');
    expect(gantt.getSnapshot().selection.link).toBe(linkId);
  });

  it('FR-ROW-8: a task without children has nothing to toggle', () => {
    const gantt = chart();
    const keys: unknown[] = [];
    gantt.on('expandedChange', (expandedKeys) => keys.push(expandedKeys));
    pressToggle(gantt, 'design');
    pressToggle(gantt, 'one');
    pressToggle(gantt, 'ghost-task');
    expect(keys).toEqual([]);
    expect(gantt.getRows()).toHaveLength(6);
  });

  it('FR-ROW-8: the undo history is untouched', () => {
    const gantt = chart({ history: true });
    expect(gantt.canUndo).toBe(false);
    pressToggle(gantt, 'phase');
    expect(gantt.canUndo).toBe(false);
    // A drag of a bar is the entry to undo.
    const bar = gantt.getBarRect('design')!;
    const middle = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 };
    gantt.send(pointer('down', middle));
    gantt.send(pointer('move', { x: middle.x + 76, y: middle.y }));
    gantt.send(pointer('up', { x: middle.x + 76, y: middle.y }));
    expect(gantt.canUndo).toBe(true);
    const moved = gantt.getTask('design')?.start;
    pressToggle(gantt, 'phase');
    expect(gantt.canUndo).toBe(true);
    // The entry undone is the drag, not a toggle; the group stays open.
    expect(gantt.undo()).toMatchObject({ status: 'undone' });
    expect(gantt.getTask('design')?.start).not.toEqual(moved);
    expect(gantt.getRows().map((row) => row.id)).toContain('one');
  });

  it('FR-ROW-8: it follows hierarchy.expandedKeys and tells the list the same as the API does', () => {
    const gantt = chart({ hierarchy: { expandedKeys: ['phase'] } });
    const keys: unknown[] = [];
    gantt.on('expandedChange', (expandedKeys) => keys.push(expandedKeys));
    pressToggle(gantt, 'phase');
    gantt.toggle('phase');
    expect(keys).toEqual([[], ['phase']]);
  });

  it('FR-ROW-8: a toggle leaves the vertical scroll, the row and the horizontal range as they were', () => {
    const tasks: Task[] = [];
    for (let group = 0; group < 6; group += 1) {
      tasks.push({
        id: `g${String(group)}`,
        name: `Group ${String(group)}`,
        start: '2026-03-02',
        end: '2026-03-20',
      });
      for (let child = 0; child < 5; child += 1) {
        tasks.push({
          id: `g${String(group)}c${String(child)}`,
          name: `Child ${String(child)}`,
          parentId: `g${String(group)}`,
          start: '2026-03-02',
          end: '2026-03-06',
        });
      }
    }
    const gantt = chart({ tasks }, 400);
    gantt.scroll({ left: 0, top: 150 });
    const before = {
      row: gantt.getRowMetrics('g1'),
      top: gantt.getSnapshot().scrollTop,
      range: gantt.getSnapshot().timeline.range,
      width: gantt.getSnapshot().contentWidth,
    };
    pressToggle(gantt, 'g1');
    const after = {
      row: gantt.getRowMetrics('g1'),
      top: gantt.getSnapshot().scrollTop,
      range: gantt.getSnapshot().timeline.range,
      width: gantt.getSnapshot().contentWidth,
    };
    expect(after).toEqual(before);
    expect(gantt.getRows()).toHaveLength(31);
    pressToggle(gantt, 'g1');
    expect(gantt.getRowMetrics('g1')).toEqual(before.row);
    expect(gantt.getRows()).toHaveLength(36);
  });
});
