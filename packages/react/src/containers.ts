/** What is kept for one chart: the element it is drawn into, and who is to hear when that changes. */
interface Drawn {
  readonly element: () => HTMLElement | null;
  readonly listeners: Set<() => void>;
}

/** The element each chart is drawn into, by its instance: what the instance does not hand out. */
const charts = new WeakMap<object, Drawn>();

/** Remembers where a chart is drawn. The controller calls it once. */
export function rememberContainer(instance: object, element: () => HTMLElement | null): void {
  charts.set(instance, { element, listeners: new Set() });
}

/**
 * Tells the listeners of {@link watchContainer} that the chart was drawn into an element, removed
 * from it, or drawn again. The controller calls it after each.
 *
 * @param instance - The chart.
 */
export function containerChanged(instance: object): void {
  for (const listener of charts.get(instance)?.listeners ?? []) listener();
}

/**
 * Calls `listener` after every mount and unmount of a chart: a snapshot is not published for them.
 *
 * @param instance - The chart.
 * @param listener - What to call.
 * @returns The function that stops it.
 */
export function watchContainer(instance: object, listener: () => void): () => void {
  const listeners = charts.get(instance)?.listeners;
  listeners?.add(listener);
  return () => {
    listeners?.delete(listener);
  };
}

/** The element the chart is drawn into; `null` while there is none, and for no chart of ours. */
export function containerOf(instance: object): HTMLElement | null {
  return charts.get(instance)?.element() ?? null;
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
  const scroller = containerOf(instance)?.querySelector<HTMLElement>('.gantt__scroller');
  return scroller?.offsetWidth ?? 0;
}
