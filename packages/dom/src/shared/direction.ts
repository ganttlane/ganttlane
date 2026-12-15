/**
 * The side an offset is measured from. The chart's `x` is the distance from its inline-start edge:
 * the left edge of a chart that runs left to right, the right edge of one that runs
 * right to left. An HTML element that is placed by such an offset is given it on this side.
 */
export type StartEdge = 'left' | 'right';

/**
 * The side of an element that an offset from the chart's inline-start edge goes to.
 *
 * @param direction - The chart's writing direction.
 * @returns `'left'` for `'ltr'`, `'right'` for `'rtl'`.
 */
export function startEdgeOf(direction: 'ltr' | 'rtl'): StartEdge {
  return direction === 'rtl' ? 'right' : 'left';
}
