import type { DateTimeMs, GanttCore, ViewMode } from '@ganttlane/core';

import type { ResolvedDisplay } from './display';
import { listen, measureFrame } from './dom-utils';
import { setAttr } from './shared';

/** What the zoom gestures need from a core. Every `GanttCore` has it. */
export type ZoomInputCore = Pick<GanttCore, 'getSnapshot' | 'zoomTo' | 'scrollTo' | 'send'>;

/** Options of {@link mountZoomInput}. */
export interface ZoomInputOptions {
  /** The chart's core. */
  readonly core: ZoomInputCore;
  /** `div.gantt`: where the gestures are heard, the pinned header included. */
  readonly root: HTMLElement;
  /** `div.gantt__scroller`: what the anchor of a zoom is measured in. */
  readonly scroller: HTMLElement;
  /** Owns the listeners (the instance's `AbortController`). */
  readonly signal: AbortSignal;
  /** The options now: `zoomWheel`, `zoomPinch`, `zoomMin`, `zoomMax`. */
  readonly display: () => ResolvedDisplay;
}

/** The most of one wheel event that counts, in px: a notch of a mouse is about 100. */
const WHEEL_STEP = 25;

/**
 * The zoom gestures: Ctrl + wheel (`zoom.wheel`; a pinch on a trackpad comes as that) around the
 * pointer, and a pinch with two fingers (`zoom.pinch`) around the point between them.
 *
 * - **Wheel.** Every `exp(1 / 100)` of scale takes a px of `deltaY`, a notch of a mouse counting
 *   as {@link WHEEL_STEP}. What a tick asks for is added up while it does not reach the next zoom
 *   level, until the direction turns or something else changes the scale.
 * - **Pinch.** The scale at the start times how far the fingers moved apart, and the date that was
 *   between them goes where they are now, so the chart also follows two fingers moving together.
 *   The second finger ends a drag the first one started. The chart takes the pinch from the browser with
 *   `touch-action` on the scroller (`data-pinch`), so the page does not zoom.
 * - **Limits.** Without `zoom.min` / `zoom.max` a gesture stays within a tenth and ten times the
 *   view mode's scale (a chart mounted again while zoomed in counts from the scale it had), and
 *   never pulls back a scale that is already outside.
 *
 * Listeners are added when an option is first on, so a chart without it has none.
 *
 * @param options - See {@link ZoomInputOptions}.
 * @returns What the renderer calls after every draw.
 */
export function mountZoomInput(options: ZoomInputOptions): () => void {
  const { core, root, scroller, signal, display } = options;
  /** The scale of the view mode, which the default limits are around, and that view mode. */
  let home = 0;
  let mode: ViewMode | undefined;
  /** What the wheel has asked for, which way it went, and the scale that gave. */
  let target = 0;
  let inward = false;
  let given = 0;
  /** A pinch in progress: how far apart the fingers started, the scale and the date between them. */
  let pinch: { readonly gap: number; readonly px: number; readonly date: DateTimeMs } | undefined;
  let wheeled = false;
  let touched = false;

  const timeline = () => core.getSnapshot().timeline;
  const scale = (): number => timeline().scale.pxPerDay;

  /** The x of the viewport at a point of the page. */
  const viewX = (clientX: number): number => {
    const frame = measureFrame(scroller);
    return (clientX - frame.left) / frame.scaleX;
  };

  /** Zooms to a scale within the limits of the gestures, keeping what is at `anchor`. */
  const zoom = (wanted: number, anchor: number): number => {
    const now = scale();
    // `||`: `0` is no limit either (the core refuses it).
    /* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
    const { zoomMin, zoomMax } = display();
    const px = Math.min(
      Math.max(wanted, zoomMin || Math.min(home / 10, now)),
      zoomMax || Math.max(home * 10, now),
    );
    /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */
    core.zoomTo(px, { anchor });
    return px;
  };

  const wheel = (event: WheelEvent): void => {
    if (!event.ctrlKey || !display().zoomWheel) return;
    event.preventDefault();
    // A line or a page (`deltaMode`) is more than the step either way.
    const delta = Math.min(
      Math.max(event.deltaY * (event.deltaMode ? 16 : 1), -WHEEL_STEP),
      WHEEL_STEP,
    );
    if (delta === 0) return;
    const from = scale() === given && delta < 0 === inward ? target : scale();
    inward = delta < 0;
    target = zoom(from * Math.exp(-delta / 100), viewX(event.clientX));
    given = scale();
  };

  const touch = (event: TouchEvent): void => {
    // Of a pinch under way, a finger counts even when the element it began on was redrawn away.
    const [a, b, more] = Array.from(event.touches).filter(
      (point) => pinch !== undefined || root.contains(point.target as Node),
    );
    if (!display().zoomPinch || !a || !b || more) {
      pinch = undefined;
      return;
    }
    const gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const x = viewX((a.clientX + b.clientX) / 2);
    // A `touchstart` is a new pair, also after a `touchend` the root never heard.
    if (pinch === undefined || event.type === 'touchstart') {
      core.send({ type: 'cancel' });
      const { scale: shown, scrollLeft } = timeline();
      pinch = { gap, px: shown.pxPerDay, date: shown.xToDate(scrollLeft + x) };
    } else if (pinch.gap > 0) {
      zoom((pinch.px * gap) / pinch.gap, x);
      const left = timeline().scale.dateToX(pinch.date) - x;
      core.scrollTo({ left, behavior: 'instant' });
    }
  };

  return (): void => {
    const { zoom: asked, viewMode } = core.getSnapshot();
    // While nothing is asked for, the scale shown is the view mode's own (a zoom level of it): what
    // the default limits are around. Read at every draw, so a zoom from code does not move them.
    // A chart first drawn already zoomed (mounted again) has not shown that scale, and strict mode
    // may put it far above the view mode's own number: count from what is shown, if that is more.
    if (asked === undefined) home = scale();
    else if (mode !== viewMode) home = Math.max(viewMode.pxPerDay, scale());
    mode = viewMode;
    const { zoomWheel, zoomPinch } = display();
    if (zoomWheel && !wheeled) {
      wheeled = true;
      listen(root, 'wheel', wheel, { signal, passive: false });
    }
    setAttr(scroller, 'data-pinch', zoomPinch);
    if (zoomPinch && !touched) {
      touched = true;
      for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) {
        listen(root, type, touch, { signal, passive: true });
      }
    }
  };
}
