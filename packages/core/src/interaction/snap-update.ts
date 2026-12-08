/**
 * A programmatic change that asked to snap: the values the same drags would have landed on.
 */

import { dateToProgress, progressToDate } from '../progress';
import type { TaskPatch } from '../schedule';
import type { DateTimeMs, Granularity } from '../time';
import { type DatedTask, type DateGesture, snapEdit, type SnappedTask } from './edit';
import type { InteractionContext } from './types';

/** The dates an update puts on a task; an edge left out is not touched. */
export interface UpdateDates {
  readonly start?: DateTimeMs | undefined;
  readonly endExclusive?: DateTimeMs | undefined;
}

/** The edge dragged to `to`; one asked to stay stays, even off the snap grid. */
function dragEdge(
  gesture: DateGesture,
  task: SnappedTask,
  from: DateTimeMs,
  to: DateTimeMs,
  context: InteractionContext,
): DateTimeMs {
  return to === from ? from : (snapEdit(gesture, task, from, to, context, false) as DateTimeMs);
}

/**
 * Snaps an update's dates. `start` alone, or both edges shifted by the same amount, is a move;
 * `end` alone is an end-edge drag; edges that change by different amounts are two edge drags.
 * A move or an end-edge drag that lands where the task is gives no date: the command for it could
 * still roll an edge that already is on a non-working day.
 */
export function snapDates(
  task: DatedTask,
  { start, endExclusive }: UpdateDates,
  context: InteractionContext,
): UpdateDates {
  const { span } = task;
  if (start === undefined) {
    const to = endExclusive ?? span.endExclusive;
    const end = dragEdge('resize-end', task, span.endExclusive, to, context);
    return end === span.endExclusive ? {} : { endExclusive: end };
  }
  const shift = start - span.start;
  // A milestone and a `fixedDuration` task only move.
  const rigid = task.type === 'milestone' || task.task.fixedDuration === true;
  if (endExclusive === undefined || rigid || shift === endExclusive - span.endExclusive) {
    const moved = dragEdge('move', task, span.start, start, context);
    return moved === span.start ? {} : { start: moved };
  }
  let edges = span;
  const pull = (isEnd: boolean): void => {
    const edge = isEnd ? 'endExclusive' : 'start';
    const at = dragEdge(
      isEnd ? 'resize-end' : 'resize-start',
      { ...task, span: edges },
      span[edge],
      isEnd ? endExclusive : start,
      context,
    );
    edges = { ...edges, [edge]: at };
  };
  // The leading edge first, so that the other one is not held back by where this one was.
  pull(shift > 0);
  pull(shift <= 0);
  return edges;
}

/**
 * Snaps an update's progress like the handle dragged to it along `on`, the dates and progress the
 * update gives the task. `0`, `100`, values out of range and the progress of a zero-length task
 * stay as asked.
 */
export function snapProgress(
  task: DatedTask,
  on: TaskPatch,
  progress: number,
  context: InteractionContext,
): number {
  const { start, endExclusive } = on;
  if (progress <= 0 || progress >= 100 || endExclusive <= start) return progress;
  const { calendar, granularity } = context.model.options;
  const span = { start, endExclusive, mode: task.durationMode, calendar };
  /** The date of a percentage, rounded down to `step`. */
  const dateOf = (percent: number, step: Granularity): DateTimeMs =>
    progressToDate({ ...span, progress: percent, granularity: step });
  const handle = dateOf(on.progress, granularity);
  // A drag back onto the handle keeps the task's own progress, because the pointer cannot say
  // more. A value from code can: it snaps to the handle's date like to any other.
  const drawn = { ...task, span: on, progress: dateToProgress({ ...span, date: handle }) };
  // Not rounded to the data step: the snap rounds it.
  const to = dateOf(progress, { ms: 1 } as Granularity);
  return snapEdit('progress', drawn, handle, to, context, false);
}
