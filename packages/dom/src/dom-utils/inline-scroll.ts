/**
 * The inline axis of a scroll container, in the chart's own (logical) numbers.
 *
 * A chart measures time from its inline-start edge: `x = 0` is the left edge of a left-to-right
 * chart and the right edge of a right-to-left one, and later dates have larger `x` in both. A
 * browser counts `scrollLeft` from the left in a left-to-right container, and from the right,
 * downwards from `0` (so `0` or less), in a right-to-left one. These functions turn one into the
 * other, so that nothing else has to know which way the chart runs.
 *
 * A container is right to left when it says so with `dir="rtl"` (the renderer writes it on the
 * scroller and the pin).
 */

/** Whether a scroll container runs right to left. */
export const isInlineRtl = (scroller: Element): boolean => scroller.getAttribute('dir') === 'rtl';

/**
 * Where a scroll container is on the inline axis: the distance in px from its inline-start
 * edge, `0` and up.
 *
 * @param scroller - The scroll container.
 * @returns `scrollLeft` of a left-to-right container, `-scrollLeft` of a right-to-left one.
 */
export function inlineScrollOf(scroller: HTMLElement): number {
  return isInlineRtl(scroller) ? -scroller.scrollLeft : scroller.scrollLeft;
}

/**
 * Moves a scroll container to a place on the inline axis, at once (`behavior: 'instant'`
 * unless another is given).
 *
 * @param scroller - The scroll container.
 * @param left - The distance from the inline-start edge ({@link inlineScrollOf}).
 * @param options - `top` and `behavior` as for `scrollTo`.
 */
export function scrollInlineTo(
  scroller: Element,
  left: number | undefined,
  options: { readonly top?: number | undefined; readonly behavior?: ScrollBehavior } = {},
): void {
  const { top, behavior = 'instant' } = options;
  const to = left === undefined ? undefined : isInlineRtl(scroller) ? -left : left;
  // A member that is `undefined` is a member that is left out (WebIDL), which the type of
  // `ScrollToOptions` (`exactOptionalPropertyTypes`) does not say.
  scroller.scrollTo({ left: to, top, behavior } as ScrollToOptions);
}

/**
 * What an arrow key means along the time axis. A key points the way it is drawn, so in a chart
 * that runs right to left the left arrow goes toward later dates: this turns the key into the
 * one a left-to-right chart would have, `ArrowRight` for "later". Any other key is returned as it
 * is.
 *
 * @param key - `KeyboardEvent.key`.
 * @param direction - The chart's writing direction.
 * @returns The key to read as if the chart ran left to right.
 */
export function inlineKey(key: string, direction: 'ltr' | 'rtl'): string {
  if (direction !== 'rtl') return key;
  return key === 'ArrowLeft' ? 'ArrowRight' : key === 'ArrowRight' ? 'ArrowLeft' : key;
}
