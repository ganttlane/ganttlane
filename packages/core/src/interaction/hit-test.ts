/**
 * Geometric hit testing over the layout: which bar and which of its parts
 * (body, resize handles, progress handle, link handles) lie under a point, for renderers that do
 * not get the target from their own elements (canvas, custom renderers) and for the machine
 * when an event carries no explicit target.
 */

import type { BarGeometry, Layout, LinkPoint } from '../layout';
import type { TaskId } from '../model';
import { INTERACTION_DEFAULTS } from './defaults';
import type { TaskPermissions } from './permissions';
import type { HandleOptions, HitTarget, ResolvedHandles, TaskPart } from './types';

/** A handle's box in body pixels. */
export interface HandleRect {
  /** Left edge. */
  readonly x: number;
  /** Top edge. */
  readonly y: number;
  /** Width. */
  readonly width: number;
  /** Height. */
  readonly height: number;
}

/** The visible marks of the resize and progress handles of one bar, see {@link BarHandles}. */
export interface BarGrips {
  /** The mark beside the start edge; `undefined` where there is no resize zone. */
  readonly resizeStart: HandleRect | undefined;
  /** The mark beside the end edge; `undefined` where there is no resize zone. */
  readonly resizeEnd: HandleRect | undefined;
  /** The mark across the bottom border at the end of the done part; `undefined` for none. */
  readonly progress: HandleRect | undefined;
}

/** The handles of one bar (see {@link barHandles}). Frozen. */
export interface BarHandles {
  /**
   * The start edge's resize zone, beside the bar; `undefined` for milestones and zero-width or
   * widened bars.
   */
  readonly resizeStart: HandleRect | undefined;
  /**
   * The end edge's resize zone, beside the bar; `undefined` for milestones and zero-width or
   * widened bars.
   */
  readonly resizeEnd: HandleRect | undefined;
  /**
   * The progress handle around the bottom end of the done part; `undefined` for milestones and
   * widened bars.
   */
  readonly progress: HandleRect | undefined;
  /**
   * The marks a renderer draws in the resize and progress zones (narrower than the zones, which
   * are what the pointer finds).
   */
  readonly grips: BarGrips;
  /** The link handle outside the start edge (a square box; a renderer may round it). */
  readonly linkStart: HandleRect;
  /** The link handle outside the end edge. */
  readonly linkEnd: HandleRect;
}

/** Input of {@link hitTest} besides the point. */
export interface HitTestInput {
  /** Rows and bars (`createLayout`). */
  readonly layout: Layout;
  /** Handle sizes; defaults from `INTERACTION_DEFAULTS.handles`. */
  readonly handles?: HandleOptions | undefined;
  /**
   * The permissions of a task (`resolvePermissions`): handles of what is not allowed do not
   * exist (a forbidden resize zone is body, forbidden link handles are empty space). Without it,
   * or when it returns `undefined`, every handle counts.
   */
  readonly permissions?: ((id: TaskId) => TaskPermissions | undefined) | undefined;
}

/**
 * The handle sizes with the defaults of `INTERACTION_DEFAULTS.handles` applied: what
 * {@link barHandles} and {@link hitTest} use for the same options. Pure; the result is frozen.
 *
 * @param options - Handle sizes; omitted ones take their default.
 * @returns Every size.
 */
export function resolveHandles(options: HandleOptions = {}): ResolvedHandles {
  const defaults = INTERACTION_DEFAULTS.handles;
  return Object.freeze({
    resize: options.resize ?? defaults.resize,
    progress: options.progress ?? defaults.progress,
    link: options.link ?? defaults.link,
    linkOffset: options.linkOffset ?? defaults.linkOffset,
    gripWidth: options.gripWidth ?? defaults.gripWidth,
    gripGap: options.gripGap ?? defaults.gripGap,
    gripLine: options.gripLine ?? defaults.gripLine,
    resizeHeight: options.resizeHeight ?? defaults.resizeHeight,
    progressHeight: options.progressHeight ?? defaults.progressHeight,
    progressOffset: options.progressOffset,
    labelHeight: options.labelHeight ?? defaults.labelHeight,
  });
}

/**
 * Where the handles of a bar lie, in body pixels (the renderer draws them there, the hit test
 * finds them there). Everything is placed per side (the inline start and end of the bar), so a
 * mirrored layout only has to swap the two edges below:
 * - resize zones: `resize` px wide beside each edge, outside the bar, as tall as the bar (or the
 *   mark, when that is taller); the whole bar is body, so a narrow one is dragged by any part of
 *   it;
 * - their marks (`grips`): `gripWidth` wide and `resizeHeight` tall (the bar's height for `0`),
 *   centred on the bar's height, `gripGap` px from the edge;
 * - progress: a zone `2 × progress` wide and `progressHeight` tall around the bottom end of the
 *   done part (`x + progressWidth`), centred on the bottom border and moved down by the offset
 *   (`progressOffset`, or what keeps it off a label of `labelHeight` px that is centred in the
 *   bar); its mark is `gripWidth` wide. It stays in the bar's row (`BarGeometry.clearance`): where
 *   that has less room, the mark is cut at the bottom, and the zone stays 8 px tall;
 * - link handles: squares of side `2 × link` centred `linkOffset` px outside each edge, at
 *   mid-height (a renderer may round them into circles).
 *
 * A widened bar (`BarGeometry.widened`) has link handles only: its edges are not where its dates
 * are.
 *
 * @param bar - The bar (`Layout.barAt`, `getBarRect`).
 * @param options - Handle sizes; defaults from `INTERACTION_DEFAULTS.handles`.
 * @returns The frozen handle boxes.
 */
export function barHandles(bar: BarGeometry, options: HandleOptions = {}): BarHandles {
  const handles = resolveHandles(options);
  const { resize, progress: half, link: radius, linkOffset, gripWidth, gripGap } = handles;
  const { x, y, width, height } = bar;
  const sized = bar.kind === 'bar' && bar.widened !== true;
  const resizable = sized && resize > 0 && width > 0;
  const box = (left: number, top: number, w: number, h: number): HandleRect =>
    Object.freeze({ x: left, y: top, width: w, height: h });
  // A side: where its edge is and which way is out of the bar (the only place that knows).
  const start = { at: x, out: -1 } as const;
  const end = { at: x + width, out: 1 } as const;
  type Edge = typeof start | typeof end;
  const gripHeight = handles.resizeHeight > 0 ? handles.resizeHeight : height;
  /** A box of `size` px wide, `offset` px out of the edge, `tall` px tall, centred on the bar. */
  const beside = (edge: Edge, offset: number, size: number, tall: number): HandleRect =>
    box(
      edge.out > 0 ? edge.at + offset : edge.at - offset - size,
      y + (height - tall) / 2,
      size,
      tall,
    );
  const circle = (edge: Edge): HandleRect =>
    box(edge.at + edge.out * linkOffset - radius, y + height / 2 - radius, 2 * radius, 2 * radius);
  // The progress handle straddles the bottom border; a bar too low for the label's line leaves no
  // room inside, so it is moved down by what it would take from the text, but not out of the row:
  // there it gets shorter instead, down to what is still seen as a handle.
  const { progressHeight } = handles;
  const down =
    handles.progressOffset ??
    (handles.labelHeight > 0
      ? Math.max(progressHeight / 2 - (height - handles.labelHeight) / 2, 0)
      : 0);
  const room = (bar.clearance ?? Infinity) - handles.gripLine / 2;
  const low = Math.min(progressHeight / 2 + down, room);
  const high = Math.min(down - progressHeight / 2, low - Math.min(progressHeight, LEAST_MARK));
  const bottom = y + height;
  /** The progress handle's box: `size` px wide around the end of the done part. */
  const knob = (size: number, top: number): HandleRect =>
    box(x + bar.progressWidth - size / 2, bottom + top, size, low - top);
  return Object.freeze({
    resizeStart: resizable ? beside(start, 0, resize, Math.max(height, gripHeight)) : undefined,
    resizeEnd: resizable ? beside(end, 0, resize, Math.max(height, gripHeight)) : undefined,
    progress: sized
      ? knob(2 * half, Math.min(high, low - Math.min(progressHeight, LEAST_ZONE)))
      : undefined,
    grips: Object.freeze({
      resizeStart: resizable ? beside(start, gripGap, gripWidth, gripHeight) : undefined,
      resizeEnd: resizable ? beside(end, gripGap, gripWidth, gripHeight) : undefined,
      progress: sized ? knob(gripWidth, high) : undefined,
    }),
    linkStart: circle(start),
    linkEnd: circle(end),
  });
}

/**
 * What lies under a point: the row under `point.y` (`RowLayout.rowAt`), then its
 * bar's parts in this order: link handles, the progress handle, the resize zones (beside the bar),
 * the bar itself, else empty space in that row. Handles are only found within the row of the
 * point. Links are not hit-tested here: renderers report them as explicit targets.
 *
 * @param point - Body pixels (see `PointerInput`).
 * @param input - The layout, handle sizes and permissions.
 * @returns The target; `{ kind: 'empty' }` outside the rows.
 *
 * @example
 * ```ts
 * hitTest({ x: 412, y: 60 }, { layout }); // { kind: 'task', id: 'design', part: 'resize-end' }
 * ```
 */
export function hitTest(point: LinkPoint, input: HitTestInput): HitTarget {
  const { layout } = input;
  const { x, y } = point;
  const row = layout.rows.rowAt(y);
  if (row === undefined) return EMPTY;
  const bar = layout.barAt(row.index);
  const empty: HitTarget = { kind: 'empty', rowId: row.id };
  if (bar === undefined) return empty;
  const allowed = input.permissions?.(bar.id);
  const handles = barHandles(bar, input.handles);
  const on = (part: TaskPart): HitTarget => ({ kind: 'task', id: bar.id, part });
  const inside = (rect: HandleRect | undefined): rect is HandleRect =>
    rect !== undefined &&
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height;

  if (allowed?.link ?? true) {
    if (inside(handles.linkStart)) return on('link-start');
    if (inside(handles.linkEnd)) return on('link-end');
  }
  if ((allowed?.progress ?? true) && inside(handles.progress)) return on('progress');
  if (allowed?.resize ?? true) {
    if (inside(handles.resizeStart)) return on('resize-start');
    if (inside(handles.resizeEnd)) return on('resize-end');
  }
  return inside(bar) ? on('body') : empty;
}

/** The least height of a progress mark cut short by its row, and of the zone around it, in px. */
const LEAST_MARK = 6;
const LEAST_ZONE = 8;

const EMPTY: HitTarget = /* @__PURE__ */ Object.freeze({ kind: 'empty' });
