import type { BarGeometry, LabelBox, ResolvedHandles } from '@ganttlane/core';

/** Width in px of the toggle's hit area, which is as tall as the bar. */
export const TOGGLE_WIDTH = 22;

/**
 * How near the edge of the view, in px, the start of a bar is when the browser takes over the hold
 * of its toggle: more than a fling scrolls in a frame, so that the hold is there before it is
 * needed. Only then, as each such toggle has a layer of its own.
 */
export const HOLD_AHEAD = 300;

/** The least px of a bar's body that stays to drag it by when the toggle stands in the bar. */
const BODY = 24;

/**
 * Where the toggle of a group stands and how it is held, as the bars layer works it out for one
 * bar of a group (`display.groupToggle`).
 */
export interface GroupToggle {
  /** The group is open. */
  readonly open: boolean;
  /** Left edge of the hit area. */
  readonly x: number;
  /** It stands in the bar, at its start; else just before the bar. */
  readonly inside: boolean;
  /** The start of the bar is scrolled out of view and the toggle is held at the edge instead. */
  readonly pinned: boolean;
  /**
   * How far the browser may move it from {@link GroupToggle.home} to hold it at the edge, where it
   * does that (`createHoldAtEdge`) and the edge is near; else `0`.
   */
  readonly reach: number;
  /** Left edge of the hit area while nothing is scrolled. */
  readonly home: number;
}

/**
 * Whether the toggle stands in the bar: a bar (not a milestone) that is wide enough for the
 * toggle and {@link BODY} px to drag by. The resize zones lie beside the bar, not in it.
 */
function fitsIn(bar: BarGeometry): boolean {
  return bar.kind === 'bar' && bar.width >= TOGGLE_WIDTH + BODY;
}

/**
 * Where the toggle stands while nothing is scrolled: at the start of the bar, or where a bar too
 * narrow for it leaves room, clear of the link handle before the bar.
 *
 * @param bar - The bar's geometry.
 * @param handles - `snapshot.handles`: the sizes the pointer hit-tests with.
 * @returns The left edge of the hit area, and whether it is inside the bar.
 */
export function toggleHome(
  bar: BarGeometry,
  handles: ResolvedHandles,
): { readonly x: number; readonly inside: boolean } {
  return fitsIn(bar)
    ? { x: bar.x, inside: true }
    : { x: bar.x - handles.linkOffset - handles.link - TOGGLE_WIDTH, inside: false };
}

/**
 * Whether the toggle of a bar moves with the view: it is inside its bar, and the start of the bar
 * is scrolled out far enough to take its home from the edge of the view.
 *
 * @param bar - The bar's geometry.
 * @param handles - `snapshot.handles`.
 * @param left - The inline-start edge of the view, in content px (`timeline.scrollLeft`).
 * @param ahead - How much earlier to say so: {@link HOLD_AHEAD} where the browser holds it.
 * @returns Whether the toggle depends on `left`.
 */
export function toggleFollows(
  bar: BarGeometry,
  handles: ResolvedHandles,
  left: number,
  ahead = 0,
): boolean {
  const home = toggleHome(bar, handles);
  return home.inside && left + ahead > home.x;
}

/**
 * Works out the toggle of a bar. Inside its bar it is held at the inline-start edge of the view
 * while the start of the bar is scrolled out, until the end of the bar takes it away; a toggle
 * before a narrow bar scrolls with the bar.
 *
 * @param bar - The bar's geometry.
 * @param handles - `snapshot.handles`.
 * @param left - The inline-start edge of the view, in content px.
 * @param open - Whether the group is open.
 * @param ahead - {@link HOLD_AHEAD} where the browser holds it, else `0`.
 * @returns The toggle.
 */
export function toggleOf(
  bar: BarGeometry,
  handles: ResolvedHandles,
  left: number,
  open: boolean,
  ahead = 0,
): GroupToggle {
  const { x: home, inside } = toggleHome(bar, handles);
  if (!inside) return { open, x: home, inside, pinned: false, reach: 0, home };
  const last = bar.x + bar.width - TOGGLE_WIDTH;
  const x = Math.min(Math.max(home, left), last);
  const near = ahead > 0 && left + ahead > home;
  return { open, x, inside, pinned: x > home, reach: near ? last - home : 0, home };
}

/**
 * The part of a bar that a label inside it has to itself: what is left of the bar past a toggle
 * that stands in it. The bar itself for a bar without such a toggle.
 *
 * @param bar - The bar's geometry.
 * @param toggle - Its toggle, if it has one.
 * @returns The box the label is centred in.
 */
export function labelRoomOf(bar: BarGeometry, toggle: GroupToggle | undefined): LabelBox {
  if (toggle?.inside !== true) return bar;
  return {
    x: bar.x + TOGGLE_WIDTH,
    y: bar.y,
    width: bar.width - TOGGLE_WIDTH,
    height: bar.height,
  };
}

/**
 * How far a label inside a toggled bar has to move for `display.stickyBarLabels`: the label
 * stays clear of the toggle that is held at the edge of the view. It is what the stylesheet reads
 * as `--gantt-bar-label-shift`, which for a bar without a toggle is how much of the bar is
 * scrolled out.
 *
 * @param room - The box the label is centred in ({@link labelRoomOf}).
 * @param left - The inline-start edge of the view, in content px.
 * @returns The shift in px, `0` or more.
 */
export function stickShift(room: LabelBox, left: number): number {
  return Math.max(left + TOGGLE_WIDTH - room.x, 0);
}
