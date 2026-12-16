/** Reading an event's target back: what the input and the context menu of a bar share. */
import type { GanttCore, TaskId } from '@ganttlane/core';

import { CONTROLS } from './elements';

/**
 * Reads task ids back from the DOM, where they are text.
 *
 * @param core - The chart's core.
 * @returns From a text, the id: `undefined` when the text is no id, or is two.
 */
export const taskIdIn =
  (core: Pick<GanttCore, 'getSnapshot'>) =>
  (raw: string): TaskId | undefined => {
    const { taskById } = core.getSnapshot().state.derived.model;
    const number = Number(raw);
    const text = taskById.has(raw);
    const numeric = String(number) === raw && taskById.has(number);
    return text === numeric ? undefined : text ? raw : number;
  };

/**
 * What an application draws in its content to be pressed: the controls of a form and a link, and
 * what says by its role or its tab stop that it is one (a `span` with a click handler is none).
 * The stylesheet has the same list, for the controls in the content of a whole bar.
 */
const LABEL_CONTROLS = `${CONTROLS},summary,[tabindex],[role=button],[role=link],[role=checkbox],[role=switch],[role=menuitem],[role=tab],[role=option]`;

/**
 * A control an application drew (a link, a button, an input) in a bar's label, in the content of a
 * whole bar or in a header cell.
 */
export const inLabelControl = (target: EventTarget | null): boolean =>
  !!(target as Partial<Element> | null)
    ?.closest?.(LABEL_CONTROLS)
    ?.closest('.gantt__bar-label,.gantt__bar-content,.gantt__header-label');

/**
 * A touch that moves farther than this (px) before it is released is a swipe, not a tap, on a bar
 * that cannot be moved; the default of the machine's own touch drag threshold.
 */
export const TAP_SLOP = 8;
