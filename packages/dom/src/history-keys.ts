import type { GanttCore } from '@ganttlane/core';

import type { Announcer } from './announce';
import { listen } from './dom-utils';

/** What the history keys need from a core. Every `GanttCore` has it. */
export type HistoryKeysCore = Pick<GanttCore, 'getSnapshot' | 'undo' | 'redo'>;

/** Options of {@link mountHistoryKeys}. */
export interface HistoryKeysOptions {
  /** The chart's core. */
  readonly core: HistoryKeysCore;
  /** `div.gantt__scroller`, which holds the bars. */
  readonly scroller: HTMLElement;
  /** Owns the listener (the instance's `AbortController`). */
  readonly signal: AbortSignal;
  /** Whether the keys undo now (`keyboard.undo`). */
  readonly enabled: () => boolean;
  /** Says what an undo or a redo did. */
  readonly announcer: Announcer;
}

/**
 * The Latin letter of a key, in lower case; `''` for any other key. It is read as typed, so Dvorak
 * and AZERTY follow their print. Only a single letter of another script (Cyrillic, Greek) falls
 * back to the physical key; a symbol, an accented Latin letter or a named key (`Copy`) is none.
 */
export function letterOf({ key, code }: Pick<KeyboardEvent, 'key' | 'code'>): string {
  return /^[a-z]$/i.test(key)
    ? key.toLowerCase()
    : /^(?!\p{Script=Latin})\p{L}$/u.test(key)
      ? code.slice(3).toLowerCase()
      : '';
}

/**
 * The keys of undo and redo (`keyboard.undo`): Ctrl or Cmd + Z undoes; Ctrl or Cmd + Shift + Z and
 * Ctrl + Y redo (Cmd + Y is the browser's history). A Latin letter is read from `event.key`, so
 * Dvorak and AZERTY follow what is printed; on a layout that types a letter of another script
 * (Cyrillic, Greek) the physical key, `event.code`, decides.
 *
 * - **Where.** Only a key pressed on the scroller itself, on a bar or on one of its parts: an input, a `contenteditable`
 *   or a control of a slot keeps its own undo, and a focus outside the chart never gets here.
 * - **When.** Not during a gesture, and not while a change waits to be applied (a draft), or the
 *   key would cancel or contradict it.
 * - **The key.** Only a step that was taken is `preventDefault`ed: with no history, nothing to
 *   undo, or a step that could not be taken, the key stays with the browser.
 *
 * The listener is added when the option is first on, so a chart without it has none.
 *
 * @param options - See {@link HistoryKeysOptions}.
 * @returns What the renderer calls after every draw.
 */
export function mountHistoryKeys(options: HistoryKeysOptions): () => void {
  const { core, scroller, signal, enabled, announcer } = options;
  let armed = false;
  return (): void => {
    if (armed || !enabled()) return;
    armed = true;
    listen(
      scroller,
      'keydown',
      (event) => {
        const { target } = event;
        if (
          !enabled() ||
          event.altKey ||
          !(event.ctrlKey || event.metaKey) ||
          (target !== scroller &&
            !(target as Partial<Element> | null)?.matches?.('.gantt__bar, .gantt__part'))
        ) {
          return;
        }
        const letter = letterOf(event);
        const redo =
          letter === 'y' ? !event.metaKey && !event.shiftKey : letter === 'z' && event.shiftKey;
        if (!redo && !(letter === 'z' && !event.shiftKey)) return;
        const { feedback, state } = core.getSnapshot();
        if (feedback.phase !== 'idle' || state.draft !== undefined) return;
        const result = redo ? core.redo() : core.undo();
        if (result.status === 'undone' || result.status === 'redone') {
          announcer.reportHistory(result);
          event.preventDefault();
        }
      },
      { signal },
    );
  };
}
