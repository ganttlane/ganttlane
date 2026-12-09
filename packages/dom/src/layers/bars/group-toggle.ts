import type { BarGeometry, LabelBox, ResolvedHandles } from '@ganttlane/core';

/** Width in px of the toggle's hit area, which is as tall as the bar. */
export const TOGGLE_WIDTH = 22;

/** Room in px between a toggle held at the edge of the view and that edge. */
const EDGE_GAP = 3;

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
  /** It stands in the bar, past the resize zone; else just before the bar. */
  readonly inside: boolean;
  /** The start of the bar is scrolled out of view and the toggle is held at the edge instead. */
  readonly pinned: boolean;
}

/** The resize zone of a bar as the interaction hit-tests it: at most a third of the bar. */
const zoneOf = (bar: BarGeometry, handles: ResolvedHandles): number =>
  Math.min(handles.resize, bar.width / 3);

/**
 * Whether the toggle stands in the bar: a bar (not a milestone) that is wide enough for its two
 * resize zones, the toggle and {@link BODY} px to drag by.
 */
function fitsIn(bar: BarGeometry, handles: ResolvedHandles): boolean {
  return bar.kind === 'bar' && bar.width >= 2 * handles.resize + TOGGLE_WIDTH + BODY;
}

/**
 * Where the toggle stands while nothing is scrolled: past the start resize zone inside the bar, or
 * where a bar too narrow for it leaves room, clear of the link handle before the bar.
 *
 * @param bar - The bar's geometry.
 * @param handles - `snapshot.handles`: the sizes the pointer hit-tests with.
 * @returns The left edge of the hit area, and whether it is inside the bar.
 */
export function toggleHome(
  bar: BarGeometry,
  handles: ResolvedHandles,
): { readonly x: number; readonly inside: boolean } {
  return fitsIn(bar, handles)
    ? { x: bar.x + zoneOf(bar, handles), inside: true }
    : { x: bar.x - handles.linkOffset - handles.link - TOGGLE_WIDTH, inside: false };
}

/**
 * Whether the toggle of a bar moves with the view: it is inside its bar, and the start of the bar
 * is scrolled out far enough to take its home from the edge of the view.
 *
 * @param bar - The bar's geometry.
 * @param handles - `snapshot.handles`.
 * @param left - The inline-start edge of the view, in content px (`timeline.scrollLeft`).
 * @returns Whether the toggle depends on `left`.
 */
export function toggleFollows(bar: BarGeometry, handles: ResolvedHandles, left: number): boolean {
  const home = toggleHome(bar, handles);
  return home.inside && left + EDGE_GAP > home.x;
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
 * @returns The toggle.
 */
export function toggleOf(
  bar: BarGeometry,
  handles: ResolvedHandles,
  left: number,
  open: boolean,
): GroupToggle {
  const home = toggleHome(bar, handles);
  if (!home.inside) return { open, x: home.x, inside: false, pinned: false };
  const last = bar.x + bar.width - TOGGLE_WIDTH - EDGE_GAP;
  const x = Math.min(Math.max(home.x, left + EDGE_GAP), last);
  return { open, x, inside: true, pinned: x > home.x };
}

/**
 * The part of a bar that a label inside it has to itself: what is left of the bar past a toggle
 * that stands in it. The bar itself for a bar without such a toggle.
 *
 * @param bar - The bar's geometry.
 * @param toggle - Its toggle, if it has one.
 * @param handles - `snapshot.handles`.
 * @returns The box the label is centred in.
 */
export function labelRoomOf(
  bar: BarGeometry,
  toggle: GroupToggle | undefined,
  handles: ResolvedHandles,
): LabelBox {
  if (toggle?.inside !== true) return bar;
  const taken = zoneOf(bar, handles) + TOGGLE_WIDTH;
  return { x: bar.x + taken, y: bar.y, width: bar.width - taken, height: bar.height };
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
  return Math.max(left + EDGE_GAP + TOGGLE_WIDTH - room.x, 0);
}
