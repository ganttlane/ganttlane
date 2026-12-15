/**
 * The keyboard's edit: an edge or the progress moved by one snap step, with the rules of the same
 * drag.
 */

import type { TaskId } from '../model';
import { effectiveSnapRule } from '../scale';
import type { ChangeSet } from '../schedule';
import type { DateTimeMs } from '../time';
import { type DatedTask, editChangeSet, snapEdit } from './edit';
import { refusalOf } from './machine';
import type { InteractionContext, RefusalReason } from './types';

/** What a nudge changes: the whole task, one of its edges, or its progress. */
export type NudgeGesture = 'move' | 'resize-start' | 'resize-end' | 'progress';

/**
 * The change set of a nudge, `undefined` when nothing would change (a resize at its minimum
 * length), or why the nudge is not allowed.
 */
export type NudgeOutcome =
  { readonly refused: RefusalReason } | { readonly changeSet: ChangeSet | undefined };

/**
 * Moves an edge to the next snap boundary in `direction`, what dragging it a step would do: the
 * same snapping, skipped non-working days, minimum length and propagation, the same permissions.
 * A position half a step beyond the edge snaps to the boundary next to it, from a boundary and
 * from between two. Progress goes on past a non-working stretch, over which the percentage does
 * not change, to the first date that changes it.
 *
 * @param gesture - Which edge moves; `'move'` moves both, `'progress'` the progress.
 * @param id - The task.
 * @param direction - `-1` earlier or less, `1` later or more.
 * @param context - What a gesture reads.
 * @param toLimit - Progress only: all the way, to 0 or 100.
 * @returns The change set, or the refusal.
 */
export function nudge(
  gesture: NudgeGesture,
  id: TaskId,
  direction: -1 | 1,
  context: InteractionContext,
  toLimit = false,
): NudgeOutcome {
  // Not one of the four, or not one step: nothing to do (a link would be a gesture). The types say
  // it cannot happen; a caller without them can.
  const known = ['move', 'resize-start', 'resize-end', 'progress'].includes(gesture);
  if (!known || direction ** 2 !== 1) return { changeSet: undefined };
  const refused = refusalOf(context, gesture, id);
  if (refused !== undefined) return { refused };
  const task = context.model.taskById.get(id) as DatedTask;
  const value =
    gesture === 'progress' && toLimit
      ? direction > 0
        ? 100
        : 0
      : stepped(gesture, task, direction, context);
  const current =
    gesture === 'progress'
      ? task.progress
      : gesture === 'resize-end'
        ? task.span.endExclusive
        : task.span.start;
  return {
    changeSet: value === current ? undefined : editChangeSet(gesture, task, value, context),
  };
}

/** The value one snap step away: a date, or the percentage for `'progress'`. */
function stepped(
  gesture: NudgeGesture,
  task: DatedTask,
  direction: -1 | 1,
  context: InteractionContext,
): number {
  const { span } = task;
  const origin =
    gesture === 'resize-end'
      ? span.endExclusive
      : gesture === 'progress'
        ? span.progressDate
        : span.start;
  const { snap, adapter } = context;
  const interaction = gesture === 'move' || gesture === 'progress' ? gesture : 'resize';
  const step = effectiveSnapRule(snap[interaction], { ...snap, precision: task.precision });
  const length =
    step.kind === 'fixed'
      ? step.ms
      : direction * (adapter.add(origin, direction * step.count, step.unit) - origin);
  let raw = (origin + direction * (length / 2 + 1)) as DateTimeMs;
  let value = snapEdit(gesture, task, origin, raw, context, false);
  // Progress across a non-working stretch is the same on every date in it: step on until the
  // percentage changes or the edge of the bar is passed.
  while (
    gesture === 'progress' &&
    value === task.progress &&
    length > 0 &&
    raw > span.start &&
    raw < span.endExclusive
  ) {
    raw = (raw + direction * length) as DateTimeMs;
    value = snapEdit(gesture, task, origin, raw, context, false);
  }
  return value;
}
