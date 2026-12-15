import type { GanttSnapshot, Row, RowMetrics, TaskId, TaskModel } from '@ganttlane/core';

import {
  createReconciler,
  createSvg,
  type GanttClassNames,
  partClass,
  setAttrs,
} from '../../shared';
import type { RowStripesOption } from '../types';

/** One row background to draw. */
interface RowItem {
  readonly metrics: RowMetrics;
  readonly stripe: boolean;
  readonly task: TaskModel | undefined;
  readonly hovered: boolean;
  readonly focused: boolean;
}

/** The row backgrounds of the visible rows (`g.gantt__rows`). */
export interface RowsSection {
  /**
   * Draws the rows of the snapshot's window.
   *
   * @param snapshot - The snapshot.
   * @param stripes - Which zebra stripes to mark.
   */
  sync(snapshot: GanttSnapshot, stripes: RowStripesOption): void;
  /** Removes every row. */
  clear(): void;
}

/**
 * Creates the row backgrounds' section: `rect.gantt__row[data-row][data-task-id][data-stripe?]
 * [data-invalid?][data-placeholder?][data-hovered?][data-focused?]` per row of the window, keyed by
 * task id, with the task's `rowClassName` added to the class, and one `rect.gantt__row-hover` over
 * the row that is lit or focused: a tint of its own, so that what the row shows (a stripe, a
 * placeholder) stays under it.
 *
 * @param document - Document that owns the nodes.
 * @param container - The group the rects go into; the section owns it.
 * @param tint - The rect of the tint, somewhere above the group.
 * @param classNames - `display.classNames` now.
 * @returns The section.
 */
export function createRowsSection(
  document: Document,
  container: SVGGElement,
  tint: SVGRectElement,
  classNames: () => GanttClassNames,
): RowsSection {
  let width = 0;
  const rows = createReconciler<RowItem, TaskId, SVGRectElement>(container, {
    key: (item) => item.metrics.id,
    create: () => createSvg(document, 'rect'),
    update: (rect, { metrics, stripe, task, hovered, focused }) => {
      setAttrs(rect, {
        class: partClass(classNames(), 'row', task?.task.rowClassName),
        'data-row': metrics.index,
        'data-task-id': String(metrics.id),
        'data-stripe': stripe,
        'data-invalid': task !== undefined && !task.valid,
        'data-placeholder': task?.type === 'placeholder',
        'data-hovered': hovered,
        'data-focused': focused,
        x: 0,
        y: metrics.y,
        width,
        height: metrics.height,
      });
    },
    node: (rect) => rect,
  });

  return {
    sync(snapshot, stripes): void {
      const { rows: metrics } = snapshot.layout.rows;
      const { rows: derived, model } = snapshot.state.derived;
      const first = Math.max(snapshot.window.firstRow, 0);
      const last = Math.min(snapshot.window.lastRow, metrics.length - 1);
      const items: RowItem[] = [];
      for (let index = first; index <= last; index++) {
        const row = metrics[index];
        if (row === undefined) continue;
        items.push({
          metrics: row,
          stripe: striped(derived[index], stripes),
          task: model.taskById.get(row.id),
          hovered: row.id === snapshot.hoveredRow,
          focused: row.id === snapshot.focusedTask,
        });
      }
      width = snapshot.contentWidth;
      rows.sync(items);
      const lit = snapshot.hoveredRow ?? snapshot.focusedTask;
      const row = lit === undefined ? undefined : snapshot.layout.rows.rowOf(lit);
      setAttrs(tint, {
        display: row === undefined ? 'none' : undefined,
        y: row?.y,
        width,
        height: row?.height,
      });
    },
    clear(): void {
      rows.clear();
    },
  };
}

/** Whether a row is on the odd stripe of the zebra. */
function striped(row: Row | undefined, mode: RowStripesOption): boolean {
  if (row === undefined) return false;
  if (mode === 'row') return row.rowStripe === 1;
  return mode === 'group' && row.groupStripe === 1;
}
