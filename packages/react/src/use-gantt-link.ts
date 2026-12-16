import { linkBBox } from '@ganttlane/core';
import type { GanttSnapshot, LinkRecord, TaskRecord } from '@ganttlane/dom';
import { useState, useSyncExternalStore } from 'react';

import { boxOf, DrawnSelection, type GanttBarBox, sameBox } from './bar-box';
import { useChartOr } from './context';
import type { GanttInstance } from './types';

/**
 * What {@link useGanttLink} tells about one link.
 *
 * @typeParam TData - Type of `task.data`.
 */
export interface GanttLink<TData = unknown> {
  /** The link as a record: its ends, type, lag, `editable`, and your `Link` in `model.link`. */
  readonly link: LinkRecord;
  /** The predecessor's record. */
  readonly source: TaskRecord<TData>;
  /** The successor's record. */
  readonly target: TaskRecord<TData>;
  /** The link is selected (`selectLink`, a click on it). */
  readonly isSelected: boolean;
  /** The pointer is over the link. */
  readonly isHovered: boolean;
  /**
   * The box of the line and its arrowhead, draft included, with the fields and the corner of
   * {@link GanttBarBox}. It follows the chart's scroll and a drag of either bar, and is given also
   * while the link is out of view. `undefined` when the link has no line: an end without a bar (a
   * placeholder, a task without dates, a row under a collapsed parent), or a chart that has not
   * been measured yet (on a server, before the first layout).
   */
  readonly box: GanttBarBox | undefined;
}

/** A bar the router can take: it throws a `RangeError` for anything that is not finite. */
const isUsable = (bar: { x: number; y: number; width: number; height: number }): boolean =>
  Number.isFinite(bar.x + bar.y + bar.width + bar.height);

/** Whether two records of a link say the same: the graph is built anew when the data changes. */
function sameRecord(a: LinkRecord, b: LinkRecord): boolean {
  const sameMessages = (
    x: readonly { readonly message: string }[],
    y: readonly { readonly message: string }[],
  ): boolean => x.length === y.length && x.every((issue, i) => issue.message === y[i]?.message);
  return (
    a === b ||
    (a.id === b.id &&
      a.source === b.source &&
      a.target === b.target &&
      a.type === b.type &&
      a.editable === b.editable &&
      a.active === b.active &&
      a.inCycle === b.inCycle &&
      a.lag?.ms === b.lag?.ms &&
      a.lag?.mode === b.lag?.mode &&
      a.lag?.derived === b.lag?.derived &&
      a.model.link === b.model.link &&
      a.model.path === b.model.path &&
      sameMessages(a.issues, b.issues) &&
      sameMessages(a.model.issues, b.model.issues))
  );
}

/** Whether two links tell the same. */
function sameLink<TData>(a: GanttLink<TData>, b: GanttLink<TData>): boolean {
  return (
    sameRecord(a.link, b.link) &&
    a.source === b.source &&
    a.target === b.target &&
    a.isSelected === b.isSelected &&
    a.isHovered === b.isHovered &&
    sameBox(a.box, b.box)
  );
}

function linkOf<TData>(
  gantt: GanttInstance<TData>,
  snapshot: GanttSnapshot<TData>,
  id: string,
  auto: boolean,
  width: number,
): GanttLink<TData> | undefined {
  const link = gantt.getLink(id);
  if (link === undefined) return undefined;
  const source = gantt.getTask(link.source);
  const target = gantt.getTask(link.target);
  if (source === undefined || target === undefined) return undefined;
  const { layout, layoutOptions, feedback, selection, timeline } = snapshot;
  const from = link.active ? layout.getBarRect(link.source) : undefined;
  const to = link.active ? layout.getBarRect(link.target) : undefined;
  // The box the renderer tests against the window: the same router, the same row gap.
  const line =
    from !== undefined && to !== undefined && isUsable(from) && isUsable(to)
      ? linkBBox({
          type: link.type,
          source: from,
          target: to,
          options: { rowGap: Math.max(layoutOptions.rowHeight - layoutOptions.barHeight, 0) },
        })
      : undefined;
  return {
    link,
    source,
    target,
    isSelected: selection.link === id,
    isHovered: feedback.hover.kind === 'link' && feedback.hover.id === id,
    box:
      line !== undefined && timeline.viewportWidth > 0
        ? boxOf(line, snapshot, auto, width)
        : undefined,
  };
}

/**
 * Follows one link: its record, the records of its two tasks, whether it is selected or the pointer
 * is over it, and where its line is drawn. The counterpart of {@link useGanttBar}, for a panel or
 * a label that belongs to one link. It renders again only when one of these changes, and `box`
 * changes while the chart scrolls and a bar of the link is dragged.
 *
 * The chart is the one of the nearest `GanttRoot` or slot, or the one you pass (a `useGantt`
 * instance). `TData` cannot be known from a context: name it, `useGanttLink<MyData>(id)`.
 *
 * @typeParam TData - Type of `task.data`.
 * @param id - The link (`Link.id`, else `` `${source}:${type}:${target}` ``); `undefined` for
 *   none, which gives `undefined`.
 * @param gantt - A chart from `useGantt`, instead of the context.
 * @returns The link's state, or `undefined` without an id or for an id the chart does not have.
 * @throws Without a chart.
 *
 * @example
 * ```tsx
 * function LinkLabel() {
 *   const selected = useGanttState((s) => s.selection.link);
 *   const link = useGanttLink(selected);
 *   if (link?.box === undefined) return null;
 *   const { source, target, box } = link;
 *   return (
 *     <span style={{ position: 'absolute', left: box.left, top: box.top }}>
 *       {source.name} then {target.name}
 *     </span>
 *   );
 * }
 * ```
 */
export function useGanttLink<TData = unknown>(
  id: string | undefined,
  gantt?: GanttInstance<TData>,
): GanttLink<TData> | undefined {
  const chart = useChartOr<GanttInstance<TData>>(gantt, 'useGanttLink');
  const [memo] = useState(() => new DrawnSelection(linkOf<TData>, sameLink<TData>));
  const read = (): GanttLink<TData> | undefined => memo.read(chart, chart.getSnapshot(), id);
  return useSyncExternalStore(chart.subscribe, read, read);
}
