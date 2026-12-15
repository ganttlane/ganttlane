/**
 * Defaults of the interaction layer (`InteractionOptions`).
 */

/**
 * Default values of `InteractionOptions`:
 * - `dragThreshold` 3 px (mouse, pen) and `touchDragThreshold` 8 px: how far a press travels
 *   before it becomes a drag; shorter presses are clicks;
 * - `doubleClickTime` 500 ms and `doubleClickDistance` 6 px: the second click of a double click
 *   (the common desktop default); clicks are never delayed or blocked;
 * - `handles`: resize zones 10 px wide beside the edges (outside the bar), a progress handle of
 *   ±7 px, link handles of radius 6 px centred 16 px outside the edges, and marks 3 px wide, 3 px
 *   from the edges, as tall as the bar (`resizeHeight` 0) for the resize handles and 14 px tall
 *   for the progress handle (`barHandles`). `labelHeight` 0: the progress handle is not moved off
 *   a label.
 */
export const INTERACTION_DEFAULTS: {
  readonly dragThreshold: number;
  readonly touchDragThreshold: number;
  readonly doubleClickTime: number;
  readonly doubleClickDistance: number;
  readonly handles: {
    readonly resize: number;
    readonly progress: number;
    readonly link: number;
    readonly linkOffset: number;
    readonly gripWidth: number;
    readonly gripGap: number;
    readonly gripLine: number;
    readonly resizeHeight: number;
    readonly progressHeight: number;
    readonly labelHeight: number;
  };
} = /* @__PURE__ */ Object.freeze({
  dragThreshold: 3,
  touchDragThreshold: 8,
  doubleClickTime: 500,
  doubleClickDistance: 6,
  handles: /* @__PURE__ */ Object.freeze({
    resize: 12,
    progress: 7,
    link: 6,
    linkOffset: 18,
    gripWidth: 3,
    gripGap: 4,
    gripLine: 2,
    resizeHeight: 0,
    progressHeight: 14,
    labelHeight: 0,
  }),
});
