import type { GanttSnapshot, TaskId } from '@ganttlane/core';

import { hitTargetOf, listen, type Rect } from '../../dom-utils';
import { inLabelControl, TAP_SLOP, taskIdIn } from '../../shared';
import type { LayerContext, LayerSlots } from '../types';
import { menuKey } from './menu-keys';

/** How long a finger rests on a bar before its context menu opens, ms. */
export const LONG_PRESS_MS = 500;

/** What asked for the menu, and where. */
export type MenuRequest =
  | { readonly from: 'pointer' | 'touch'; readonly x: number; readonly y: number }
  /** A key on the focused bar: the menu goes by the bar. */
  | { readonly from: 'keyboard'; readonly bar: Rect };

/** What {@link mountContextTriggers} needs from the popover layer. */
export interface ContextTriggerOptions {
  readonly ctx: LayerContext<LayerSlots['popover']>;
  readonly snapshot: () => GanttSnapshot | undefined;
  /** Whether the application gave a menu: without it nothing here does anything. */
  readonly enabled: () => boolean;
  /**
   * Opens the menu of a task.
   *
   * @returns Whether there is a menu now: `false` when the application had nothing for the task.
   */
  readonly open: (id: TaskId, request: MenuRequest) => boolean;
  /** Whether the menu of this task is open. */
  readonly isOpen: (id: TaskId) => boolean;
  /** The menu that is open, if one is. */
  readonly menu: () => Element | undefined;
  /** Closes it and gives the focus back. */
  readonly dismiss: () => void;
}

/** A finger that rests on a bar. */
interface Press {
  readonly pointerId: number;
  readonly id: TaskId;
  readonly x: number;
  readonly y: number;
  readonly timer: ReturnType<typeof setTimeout>;
}

/**
 * The three ways into the context menu of a bar.
 *
 * - **Right click** (and Ctrl + click on macOS): the `contextmenu` event. The browser's menu is
 *   kept from opening only when ours did; over a link, a control in a label, or anything that is
 *   no task it is left alone.
 * - **Long press** (touch): a timer of its own, since a bar that may be moved cancels its
 *   `touchstart` and no `contextmenu` follows, and iOS sends none at all. It ends when the finger
 *   lifts, travels {@link TAP_SLOP} px (a drag or a pan), a second finger comes or anything
 *   scrolls. When the menu opens, the press is cancelled, so the release is no click and no drag
 *   starts.
 * - **Keyboard:** the ContextMenu key and Shift + F10 on a focused bar. Heard as keys, not as the
 *   `contextmenu` a browser may make of them, which macOS has none of.
 *
 * It also hears the keys of the menu itself ({@link menuKey}). Call it once the application has a
 * menu: a chart without one has none of these listeners.
 *
 * @param options - See {@link ContextTriggerOptions}. The listeners end with the layer's signal.
 */
export function mountContextTriggers(options: ContextTriggerOptions): void {
  const { ctx, enabled, open, isOpen, snapshot, menu, dismiss } = options;
  const { root, scroller, document, signal } = ctx;
  const own = { signal };
  let press: Press | undefined;
  /** The pointer whose long press opened the menu, until the finger lifts. */
  let spent: number | undefined;

  const taskId = (raw: string): TaskId | undefined => {
    const drawn = snapshot();
    return drawn && taskIdIn({ getSnapshot: () => drawn })(raw);
  };

  const forget = (): void => {
    if (press !== undefined) clearTimeout(press.timer);
    press = undefined;
  };

  /**
   * The finger has rested long enough, by the timer or by the system's own `contextmenu`.
   *
   * @returns Whether the menu opened.
   */
  const longPress = (): boolean => {
    if (press === undefined) return false;
    const { pointerId, id, x, y } = press;
    forget();
    // `'pressed'`: not a drag, not a link being drawn.
    if (snapshot()?.feedback.phase !== 'pressed') return false;
    if (!open(id, { from: 'touch', x, y })) return false;
    spent = pointerId;
    ctx.send({ type: 'cancel', pointerId });
    return true;
  };

  /** The task under an element of the chart that a menu may be opened on. */
  const taskAt = (element: Element | null): TaskId | undefined => {
    if (!element || snapshot() === undefined || inLabelControl(element)) return undefined;
    const target = hitTargetOf(element, taskId);
    return target?.kind === 'task' ? target.id : undefined;
  };

  /** The element an event is about; a captured pointer's events have the scroller as target. */
  const elementOf = (event: MouseEvent): Element | null => {
    const target = (event.composedPath()[0] ?? event.target) as Element | null;
    if (target !== scroller) return target;
    const root = scroller.getRootNode() as Partial<DocumentOrShadowRoot>;
    return (root.elementFromPoint ?? document.elementFromPoint).call(
      root.elementFromPoint ? root : document,
      event.clientX,
      event.clientY,
    );
  };

  listen(
    scroller,
    'contextmenu',
    (event) => {
      if (!enabled()) return;
      // A finger is still resting: the system saw its long press before the timer did (Android).
      if (press !== undefined) {
        if (longPress()) event.preventDefault();
        return;
      }
      const id = taskAt(elementOf(event));
      if (id === undefined) return;
      // Android sends it for the long press that has just opened the menu.
      if (isOpen(id)) {
        event.preventDefault();
        return;
      }
      // A right button pressed while a bar is dragged ends the drag, and asks for nothing.
      const phase = snapshot()?.feedback.phase;
      if (phase !== 'idle' && phase !== 'pressed') return;
      if (open(id, { from: 'pointer', x: event.clientX, y: event.clientY })) {
        event.preventDefault();
      }
    },
    own,
  );

  listen(
    scroller,
    'keydown',
    (event) => {
      const menuKey =
        event.key === 'ContextMenu' ||
        (event.key === 'F10' &&
          event.shiftKey &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.metaKey);
      if (!menuKey || !enabled()) return;
      const bar = event.target as Element;
      // Keys typed into something drawn in a label are that thing's.
      if (!bar.matches('.gantt__bar') || snapshot()?.feedback.phase !== 'idle') return;
      const id = taskAt(bar);
      if (id === undefined) return;
      if (open(id, { from: 'keyboard', bar: bar.getBoundingClientRect() })) {
        event.preventDefault();
      }
    },
    own,
  );

  listen(
    scroller,
    'pointerdown',
    (event) => {
      forget();
      spent = undefined;
      if (event.pointerType !== 'touch' || !event.isPrimary || !enabled()) return;
      const id = taskAt(event.target as Element);
      if (id === undefined) return;
      const { pointerId, clientX: x, clientY: y } = event;
      press = { pointerId, id, x, y, timer: setTimeout(longPress, LONG_PRESS_MS) };
    },
    own,
  );
  // A second finger is a pinch or a pan with two.
  listen(
    document,
    'pointerdown',
    (event) => {
      if (press !== undefined && event.pointerId !== press.pointerId) forget();
    },
    { signal, capture: true },
  );
  listen(
    scroller,
    'pointermove',
    (event) => {
      if (press?.pointerId !== event.pointerId) return;
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= TAP_SLOP) forget();
    },
    { signal, passive: true },
  );
  for (const type of ['pointerup', 'pointercancel'] as const) {
    listen(
      scroller,
      type,
      (event) => {
        if (press?.pointerId === event.pointerId) forget();
      },
      own,
    );
  }
  listen(document, 'scroll', forget, { signal, capture: true, passive: true });
  // A scroll event does not leave a shadow root: the chart's own is heard on the scroller.
  listen(scroller, 'scroll', forget, { signal, passive: true });
  // After a long press the release is not a click on what lies under the finger, and the browser
  // must not move the focus out of the menu with the mouse events it makes of a tap.
  listen(
    scroller,
    'touchend',
    (event) => {
      if (spent === undefined) return;
      spent = undefined;
      if (event.cancelable) event.preventDefault();
    },
    { signal, passive: false },
  );
  signal.addEventListener('abort', forget);

  listen(
    root,
    'keydown',
    (event) => {
      const shown = menu();
      if (shown !== undefined && menuKey(event, shown) === 'close') dismiss();
    },
    own,
  );
  // Neither our menu nor the browser's on top of it: a right click there, and the event some
  // systems send for the menu key when the menu already has the focus.
  listen(
    root,
    'contextmenu',
    (event) => {
      if (menu() !== undefined) event.preventDefault();
    },
    own,
  );
}
