import type { BarGeometry, GanttCore, GanttSnapshot } from '@ganttlane/core';

import { type Dispose, listen } from './dom-utils';
import { createHtml, type GanttClassNames, partClass, px, setAttr, setCssVar } from './shared';

/** What the button needs from a core. Every `GanttCore` has it. */
export type BackToTasksCore = Pick<GanttCore, 'getSnapshot' | 'scrollToTask'>;

/** Options of {@link mountBackToTasks}. */
export interface BackToTasksOptions {
  readonly core: BackToTasksCore;
  /** `div.gantt`, which the button is added to. */
  readonly root: HTMLElement;
  /** `div.gantt__scroller`: what takes the focus of a button that goes away. */
  readonly scroller: HTMLElement;
  /** Owns the listeners. */
  readonly signal: AbortSignal;
  /** `display.backToTasks` now. */
  readonly enabled: () => boolean;
  /** `strings.backToTasks` now. */
  readonly label: () => string;
  /** `display.classNames` now. */
  readonly classNames: () => GanttClassNames;
}

/** The button of one renderer, see {@link mountBackToTasks}. */
export interface BackToTasks {
  /** Call it after every draw. */
  readonly sync: () => void;
  readonly dispose: Dispose;
}

/** Which side of the view the nearest tasks are on: before it in time, or after. */
export type TasksSide = 'start' | 'end';

/** How long nothing must be in view before the button shows, ms: a scroll passing a gap is shorter. */
export const BACK_DELAY_MS = 200;
/** The longest a scroll the button started may take before the button may come back. */
const TRAVEL_MS = 1500;
/** A side is kept until the other is nearer by more than this, px. */
const SIDE_SLACK = 24;

/** The nearest bar of the rows in view on each side, when none of them is in view. */
export interface OutOfView {
  readonly side: TasksSide;
  readonly bar: BarGeometry;
}

/**
 * Looks whether the rows in view have bars, none of which is in view sideways. Only the rows the
 * viewport shows are read (`layout.barAt`), so it costs the same for ten tasks and ten thousand,
 * and everything comes from one snapshot, so a range that grew or was trimmed under a scroll
 * cannot disagree with the offset.
 *
 * @param snapshot - The chart now.
 * @param side - The side shown now, kept while it is about as near as the other.
 * @returns The nearest bar and its side, or `undefined` when a bar is in view or the rows in
 * view have none.
 */
export function tasksOutOfView(snapshot: GanttSnapshot, side?: TasksSide): OutOfView | undefined {
  const { layout, timeline, scrollTop, viewportHeight } = snapshot;
  const { rows, headerHeight, rowHeight } = layout.rows;
  const left = timeline.scrollLeft;
  const right = left + timeline.viewportWidth;
  const height = viewportHeight - headerHeight;
  if (height <= 0 || right <= left || rowHeight <= 0) return undefined;
  // A row counts when its middle is in view: a sliver of one is not looked at.
  const first = Math.max(Math.ceil(scrollTop / rowHeight - 0.5), 0);
  const last = Math.min(Math.floor((scrollTop + height) / rowHeight - 0.5), rows.length - 1);
  let before: BarGeometry | undefined;
  let after: BarGeometry | undefined;
  for (let index = first; index <= last; index += 1) {
    const bar = layout.barAt(index);
    if (bar === undefined) continue;
    if (bar.x + bar.width <= left) {
      if (before === undefined || bar.x + bar.width > before.x + before.width) before = bar;
    } else if (bar.x >= right) {
      if (after === undefined || bar.x < after.x) after = bar;
    } else return undefined;
  }
  const toStart = before === undefined ? Infinity : left - (before.x + before.width);
  const toEnd = after === undefined ? Infinity : after.x - right;
  const slack = side === 'start' ? SIDE_SLACK : side === 'end' ? -SIDE_SLACK : 0;
  if (before !== undefined && toStart <= toEnd + slack) return { side: 'start', bar: before };
  return after === undefined ? undefined : { side: 'end', bar: after };
}

/**
 * The button over the chart that leads back to the tasks (`display.backToTasks`). It is shown,
 * after {@link BACK_DELAY_MS}, while no bar of the rows in view is in the visible range, at the
 * side the nearest of them is on; it goes at once when one comes into view. A click scrolls that
 * bar to the middle of the view (to its start when it is wider), vertically nothing moves. It is a
 * `<button>` after the scroller in the tab order.
 *
 * @param options - See {@link BackToTasksOptions}.
 * @returns What the renderer calls.
 */
export function mountBackToTasks(options: BackToTasksOptions): BackToTasks {
  const { core, root, scroller, signal, enabled, label, classNames } = options;
  const { ownerDocument: document } = root;
  let button: HTMLButtonElement | undefined;
  let text: HTMLSpanElement | undefined;
  let arrow: HTMLSpanElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let side: TasksSide | undefined;
  /** When the button was pressed: it stays away while the chart is on its way. */
  let travelling: number | undefined;

  const stop = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };

  const hide = (): void => {
    stop();
    side = undefined;
    if (button === undefined || button.hidden) return;
    const held = (root.getRootNode() as Partial<DocumentOrShadowRoot>).activeElement === button;
    button.hidden = true;
    // A hidden element drops the focus: the chart takes it, so the keyboard keeps its place.
    if (held) scroller.focus({ preventScroll: true });
  };

  /** Where the button sits: the middle of the rows in view, at the side the tasks are on. */
  const place = (snapshot: GanttSnapshot, at: TasksSide): void => {
    if (button === undefined || arrow === undefined || text === undefined) return;
    const { headerHeight, bodyHeight } = snapshot.layout.rows;
    const { scrollTop, viewportHeight, timeline } = snapshot;
    const visible = Math.max(Math.min(viewportHeight - headerHeight, bodyHeight - scrollTop), 0);
    // With an automatic height the page scrolls the chart, and `scrollTop` is how far.
    const passed = root.dataset.height === 'auto' ? scrollTop : 0;
    setCssVar(button, '--gantt-back-button-y', px(headerHeight + passed + visible / 2));
    setCssVar(button, '--gantt-back-button-x', px(at === 'start' ? 0 : timeline.viewportWidth));
    setAttr(button, 'data-side', at);
    // Written only when it changes: this runs on every draw while the button is shown.
    // The arrow points where the tasks are, on the screen: the start side is the right one in a
    // chart that runs right to left.
    const toLeft = (at === 'start') === (timeline.scale.direction === 'ltr');
    const glyph = toLeft ? '←' : '→';
    if (arrow.textContent !== glyph) arrow.textContent = glyph;
    if (text.textContent !== label()) text.textContent = label();
  };

  const create = (): HTMLButtonElement => {
    arrow = createHtml(document, 'span', {
      class: partClass(classNames(), 'backArrow'),
      'aria-hidden': 'true',
    });
    text = createHtml(document, 'span', {});
    button = createHtml(
      document,
      'button',
      { type: 'button', class: partClass(classNames(), 'back') },
      arrow,
      text,
    );
    button.hidden = true;
    // Before the popover layer: a tooltip or a menu goes over it.
    root.insertBefore(button, root.querySelector(':scope > .gantt__layer'));
    listen(
      button,
      'click',
      () => {
        const found = tasksOutOfView(core.getSnapshot());
        if (found === undefined) return;
        travelling = Date.now();
        hide();
        const reduced = document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)');
        const { viewportWidth } = core.getSnapshot().timeline;
        core.scrollToTask(found.bar.id, {
          align: found.bar.width < viewportWidth ? 'center' : 'start',
          alignY: false,
          expand: false,
          behavior: reduced?.matches === true ? 'instant' : undefined,
        });
      },
      { signal },
    );
    return button;
  };

  function sync(): void {
    // A draw under way when the application destroyed the chart still ends here.
    if (signal.aborted) return;
    if (!enabled()) {
      hide();
      return;
    }
    const snapshot = core.getSnapshot();
    const found = tasksOutOfView(snapshot, side);
    if (found === undefined) {
      travelling = undefined;
      hide();
      return;
    }
    if (travelling !== undefined) {
      const rest = travelling + TRAVEL_MS - Date.now();
      if (rest > 0) {
        // A scroll that was interrupted may draw nothing more: look again when it should be over.
        timer ??= setTimeout(() => {
          timer = undefined;
          travelling = undefined;
          sync();
        }, rest);
        return;
      }
      travelling = undefined;
    }
    side = found.side;
    const shown = button ?? create();
    if (!shown.hidden) place(snapshot, side);
    else {
      timer ??= setTimeout(() => {
        timer = undefined;
        const now = core.getSnapshot();
        const still = enabled() ? tasksOutOfView(now, side) : undefined;
        if (still === undefined) return;
        side = still.side;
        place(now, side);
        shown.hidden = false;
      }, BACK_DELAY_MS);
    }
  }

  return {
    sync,
    dispose: stop,
  };
}
