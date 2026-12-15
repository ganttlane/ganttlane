/** The element each chart is drawn into, by its instance: what the instance does not hand out. */
const containers = new WeakMap<object, () => HTMLElement | null>();

/** Remembers where a chart is drawn, for {@link scrollerWidthOf}. The controller calls it once. */
export function rememberContainer(instance: object, container: () => HTMLElement | null): void {
  containers.set(instance, container);
}

/**
 * The width of a chart's scroller on the page, a scrollbar that takes room included, which
 * `snapshot.timeline.viewportWidth` leaves out. In a chart that runs right to left that scrollbar
 * is at the left, so a distance from the left edge has to count it. Reads layout.
 *
 * @param instance - The chart.
 * @returns The width in px; `0` while the chart is not drawn.
 */
export function scrollerWidthOf(instance: object): number {
  const scroller = containers.get(instance)?.()?.querySelector<HTMLElement>('.gantt__scroller');
  return scroller?.offsetWidth ?? 0;
}
