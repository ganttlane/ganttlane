/**
 * Holds something drawn in the chart at the inline-start edge of the view by a scroll-driven
 * animation.
 *
 * The browser may draw a scroll a frame before the page hears of it, so what a script moves after
 * a `scroll` event trails the content and seems to shake. An animation whose timeline is the
 * scroller is moved with the scroll itself. It is made by script, so that it works without our
 * stylesheet.
 */

/** A part that the browser holds: from `start` (px of scroll) it moves with the view by `reach`. */
export interface EdgeHold {
  readonly start: number;
  readonly reach: number;
  /** Ends the hold: the part is drawn where its attributes say again. */
  stop(): void;
}

/** Starts a hold. */
export type HoldAtEdge = (element: SVGElement, start: number, reach: number) => EdgeHold;

/**
 * Makes the function that holds parts at the edge of a scroller.
 *
 * @param scroller - The scroll container, `div.gantt__scroller`.
 * @returns The function, or `undefined` where the browser has no scroll-driven animations: the
 *   caller moves the part itself then.
 */
export function createHoldAtEdge(scroller: HTMLElement): HoldAtEdge | undefined {
  // Not in every browser we support, whatever the types of the DOM say.
  const Timeline = (
    scroller.ownerDocument.defaultView as { ScrollTimeline?: typeof ScrollTimeline } | null
  )?.ScrollTimeline;
  if (Timeline === undefined) return undefined;
  const timeline = new Timeline({ source: scroller, axis: 'x' });
  return (element, start, reach) => {
    const animation = element.animate(
      { transform: ['translateX(0)', `translateX(${String(reach)}px)`] },
      {
        timeline,
        rangeStart: `${String(start)}px`,
        rangeEnd: `${String(start + reach)}px`,
        fill: 'both',
      },
    );
    // Chromium moves a part of a drawing off the main thread only when it has a layer.
    element.style.willChange = 'transform';
    return {
      start,
      reach,
      stop() {
        animation.cancel();
        element.style.willChange = '';
      },
    };
  };
}
