import type { GanttCore, ViewMode } from '@ganttlane/core';

import type { ResolvedDisplay } from './display';
import { listen, measureFrame } from './dom-utils';
import { setAttr } from './shared';

/** What the zoom gestures need from a core. Every `GanttCore` has it. */
export type ZoomInputCore = Pick<GanttCore, 'getSnapshot' | 'zoomTo' | 'send'>;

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
 * - **Pinch.** The scale at the start times how far the fingers moved apart. The second finger
 *   ends a drag the first one started. The chart takes the pinch from the browser with
 *   `touch-action` on the scroller (`data-pinch`), so the page does not zoom.
 * - **Limits.** Without `zoom.min` / `zoom.max` a gesture stays within a tenth and ten times the
 *   view mode's scale, and never pulls back a scale that is already outside.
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
  /** A pinch in progress: how far apart the fingers started, and the scale then. */
  let pinch: { readonly gap: number; readonly px: number } | undefined;
  let wheeled = false;
  let touched = false;

  const scale = (): number => core.getSnapshot().timeline.scale.pxPerDay;

  /** Zooms to a scale within the limits of the gestures, keeping what is at `clientX`. */
  const zoom = (wanted: number, clientX: number): number => {
    const { zoom: asked, viewMode } = core.getSnapshot();
    const now = scale();
    // While nothing is asked for, the scale shown is the view mode's own (a zoom level of it).
    if (asked === undefined) home = now;
    else if (mode !== viewMode) home = viewMode.pxPerDay;
    mode = viewMode;
    // `||`: `0` is no limit either (the core refuses it).
    /* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
    const { zoomMin, zoomMax } = display();
    const px = Math.min(
      Math.max(wanted, zoomMin || Math.min(home / 10, now)),
      zoomMax || Math.max(home * 10, now),
    );
    /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */
    const frame = measureFrame(scroller);
    core.zoomTo(px, { anchor: (clientX - frame.left) / frame.scaleX });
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
    target = zoom(from * Math.exp(-delta / 100), event.clientX);
    given = scale();
  };

  const touch = (event: TouchEvent): void => {
    const [a, b, more] = Array.from(event.touches).filter((point) =>
      root.contains(point.target as Node),
    );
    if (!display().zoomPinch || !a || !b || more) {
      pinch = undefined;
      return;
    }
    const gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (pinch === undefined) {
      core.send({ type: 'cancel' });
      pinch = { gap, px: scale() };
    } else if (pinch.gap > 0) {
      zoom((pinch.px * gap) / pinch.gap, (a.clientX + b.clientX) / 2);
    }
  };

  return (): void => {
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
