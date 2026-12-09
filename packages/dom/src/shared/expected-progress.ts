import {
  alignFloor,
  type DateTimeMs,
  dateToProgress,
  type GanttSnapshot,
  progressToDate,
  type TaskModel,
  type TaskPatch,
} from '@ganttlane/core';

/** Where a task should be by now (`display.expectedProgress`). */
export interface ExpectedProgress {
  /** The share of the task's time that has passed, in percent, `0` … `100`. */
  readonly progress: number;
  /** The date that share ends at, as the done part ends at `progressDate`. */
  readonly date: DateTimeMs;
  /** The span it was measured on. */
  readonly start: DateTimeMs;
  readonly endExclusive: DateTimeMs;
}

/**
 * The expected progress of a task: the share of its time that has passed by `now`, counted as the
 * done part is, in working or calendar time (`durationMode`) and in whole steps of
 * `scheduling.granularity`, so a task that is exactly on schedule has both end at one place.
 * A milestone and a row without dates have none.
 *
 * @param snapshot - For the calendar, the data step and "now".
 * @param model - The task.
 * @param patch - The task's dates in a draft, while it is edited.
 * @returns The expected progress, or `undefined`.
 */
export function expectedProgressOf(
  snapshot: GanttSnapshot,
  model: TaskModel,
  patch: TaskPatch | undefined,
): ExpectedProgress | undefined {
  const span = patch ?? model.span;
  if (span === undefined || model.type === 'milestone') return undefined;
  const { calendar, granularity } = snapshot.state.derived.model.options;
  const { start, endExclusive } = span;
  const input = { start, endExclusive, mode: model.durationMode, calendar };
  const progress = dateToProgress({ ...input, date: alignFloor(snapshot.now, granularity) });
  const date = progressToDate({ ...input, progress, granularity });
  return { progress, date, start, endExclusive };
}
