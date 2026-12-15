/**
 * Holds something drawn in the chart at the inline-start edge of the view by a scroll-driven
 * animation.
 *
 * The browser may draw a scroll a frame before the page hears of it, so what a script moves after
 * a `scroll` event trails the content and seems to shake. An animation whose timeline is the
 * scroller is moved with the scroll itself. It is made by script, so that it works without our
 * stylesheet.
 *
 * What is held is an HTML element, in a `foreignObject` where the drawing is SVG: on a screen with
 * more than one device pixel to a CSS pixel, Chromium runs no animation of an SVG element off the
 * main thread, and the part then trails every scroll by a frame.
 */

/** A part that the browser holds: from `start` (px of scroll) it moves with the view by `reach`. */
export interface EdgeHold {
  readonly start: number;
  readonly reach: number;
  /** Ends the hold: the part is drawn where its attributes say again. */
  stop(): void;
}

/** Starts a hold. */
export type HoldAtEdge = (element: HTMLElement, start: number, reach: number) => EdgeHold;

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
    // The browser draws a scrolled content at whole device pixels, so the part moves in whole ones
    // too, from one to the next where the content does: half a pixel before. A smooth move would
    // leave it a pixel off in some frames. After a change of the density a hold made before it
    // may be that pixel off, until it is made again.
    const ratio = scroller.ownerDocument.defaultView?.devicePixelRatio ?? 1;
    const first = Math.ceil(start * ratio);
    const last = Math.floor((start + reach) * ratio);
    const at = (pixel: number): string => `translateX(${String(pixel / ratio - start)}px)`;
    const edge = (pixel: number): string => `${String((pixel - 0.5) / ratio)}px`;
    const animation = element.animate(
      { transform: [at(first), at(last)] },
      {
        timeline,
        rangeStart: edge(first),
        rangeEnd: edge(last),
        easing: `steps(${String(Math.max(last - first, 1))})`,
        fill: 'both',
      },
    );
    // A layer of its own, for the browser to move it without the main thread.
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
