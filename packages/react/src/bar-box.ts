import type { GanttSnapshot } from '@ganttlane/dom';

import { scrollerWidthOf } from './containers';
import type { GanttInstance } from './types';

/**
 * Where a bar is drawn, in px from the top left corner of the chart, which fills its container:
 * the header is above `top: headerHeight`, and the scroll of the chart is taken off (with
 * `layout.height: 'auto'` the page scrolls it, and the bar does not move in its container), so a panel placed at
 * `left` / `top` in the container's coordinates follows the bar while the chart scrolls and
 * while the bar is dragged. It is outside `0 … width` / `0 … height` of the container when the bar
 * is scrolled out of view.
 */
export interface GanttBarBox {
  /**
   * Distance from the container's **left** edge, as CSS `left` wants it; negative when the bar is
   * scrolled off to the left. In a chart that runs right to left this is the bar's left side on the
   * screen, which is its end, with the scrollbar that stands at the left there counted. Same as
   * `inlineStart` for a chart that runs left to right.
   */
  readonly left: number;
  /**
   * Distance from the container's inline-start edge (its left edge, or its right edge in a chart
   * that runs right to left) to the bar's start; negative when the bar is scrolled off before it.
   * Use it with `inset-inline-start`, which puts an overlay at the same place for either direction.
   */
  readonly inlineStart: number;
  /** Distance from the container's top edge, the header included. */
  readonly top: number;
  /** The bar's width, `0` for a zero-length task; a milestone's diamond is `height` wide. */
  readonly width: number;
  /** The bar's height. */
  readonly height: number;
}

/** A box in the chart's body: `x` from the inline-start edge of the content, `y` from the first row. */
interface BodyRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Where a box of the chart's body is drawn, as {@link GanttBarBox} says it.
 *
 * @param rect - The box in the body.
 * @param snapshot - The chart's state.
 * @param auto - `layout.height` is `'auto'`.
 * @param width - The width a distance from the left edge is counted with, see {@link DrawnSelection}.
 */
export function boxOf<TData>(
  rect: BodyRect,
  snapshot: GanttSnapshot<TData>,
  auto: boolean,
  width: number,
): GanttBarBox {
  const inlineStart = rect.x - snapshot.timeline.scrollLeft;
  return {
    left:
      snapshot.timeline.scale.direction === 'rtl' ? width - inlineStart - rect.width : inlineStart,
    inlineStart,
    // With `layout.height: 'auto'` the page scrolls the chart, whose box moves with it, and the
    // snapshot's `scrollTop` is the page's offset: the bar does not move in its element.
    top: rect.y - (auto ? 0 : snapshot.scrollTop) + snapshot.layout.rows.headerHeight,
    width: rect.width,
    height: rect.height,
  };
}

/** Whether two boxes are the same place. */
export function sameBox(a: GanttBarBox | undefined, b: GanttBarBox | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return (
    a.left === b.left &&
    a.inlineStart === b.inlineStart &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height
  );
}

/**
 * The last value one `useGanttBar` or `useGanttLink` made, and the snapshot and id it was made for:
 * what `useSyncExternalStore` needs to be handed the same object while nothing a component can see
 * has changed. Like `Selection` of `useGanttState`, the bookkeeping is kept out of the component.
 */
export class DrawnSelection<TData, TId, TValue> {
  private snapshot: GanttSnapshot<TData> | undefined;
  private id: TId | undefined;
  private auto = false;
  /** The viewport's width that `outer` was measured for. */
  private inner = -1;
  private outer = 0;
  private value: TValue | undefined;

  /**
   * @param make - The value for an id; `undefined` for none.
   * @param same - Whether two values tell the same.
   */
  constructor(
    private readonly make: (
      gantt: GanttInstance<TData>,
      snapshot: GanttSnapshot<TData>,
      id: TId,
      auto: boolean,
      width: number,
    ) => TValue | undefined,
    private readonly same: (a: TValue, b: TValue) => boolean,
  ) {}

  read(
    gantt: GanttInstance<TData>,
    snapshot: GanttSnapshot<TData>,
    id: TId | undefined,
  ): TValue | undefined {
    const auto = gantt.getAppearance().height === 'auto';
    if (this.snapshot === snapshot && this.id === id && this.auto === auto) return this.value;
    const next =
      id === undefined
        ? undefined
        : this.make(gantt, snapshot, id, auto, this.width(gantt, snapshot));
    const last = this.value;
    const same =
      next === last || (next !== undefined && last !== undefined && this.same(next, last));
    if (!same) this.value = next;
    this.snapshot = snapshot;
    this.id = id;
    this.auto = auto;
    return this.value;
  }

  /**
   * The width a distance from the left edge is counted with in a chart that runs right to left. It
   * is measured again only when the viewport's width changed, which a scrollbar that comes or
   * goes changes too: a chart that scrolls reads no layout.
   */
  private width(gantt: GanttInstance<TData>, snapshot: GanttSnapshot<TData>): number {
    const { scale, viewportWidth } = snapshot.timeline;
    if (scale.direction === 'rtl' && this.inner !== viewportWidth) {
      this.inner = viewportWidth;
      this.outer = scrollerWidthOf(gantt);
    }
    return Math.max(this.outer, viewportWidth);
  }
}
