import {
  type BarGeometry,
  barsInWindow,
  type GanttSnapshot,
  type TaskId,
  type TimeScale,
} from '@ganttlane/core';

import { throwCollected } from '../../dom-utils/errors';
import {
  createReconciler,
  type ExpectedProgress,
  expectedProgressOf,
  type Reconciler,
} from '../../shared';
import type { LayerContext, LayerSlots, RendererLayer } from '../types';
import {
  BAR_FLAGS,
  type BarEnv,
  type BarItem,
  type BarView,
  createBarView,
  type HandleName,
  labelMeasured,
  meteredBox,
  releaseBarView,
  restyleParts,
  updateBarView,
} from './bar-view';
import { createHoldAtEdge } from './edge-hold';
import { HOLD_AHEAD, labelRoomOf, stickShift, toggleFollows, toggleOf } from './group-toggle';
import { estimateTextWidth } from './label';
import { createLabelMeter, type LabelMeter } from './label-meter';

/** Options of {@link createBarsLayer}. */
export interface BarsLayerOptions {
  /**
   * Width in px of a label text, for `auto` placement. The default estimates from character
   * widths (`estimateTextWidth`) because `update` must not read layout; give a
   * measuring function (a canvas `measureText` with a cache, say) for an unusual font. A custom
   * node of `renderBarLabel` is read from the document, once it is drawn.
   */
  readonly measureText?: ((text: string) => number) | undefined;
  /** Font size in px the default estimate assumes; default 12, the default theme's size. */
  readonly fontSize?: number | undefined;
}

/** Everything the last sync was made from: a repeat of it draws nothing. */
interface Seen {
  readonly bars: readonly BarGeometry[];
  readonly model: GanttSnapshot['state']['derived']['model'];
  readonly rows: GanttSnapshot['state']['derived']['rows'];
  readonly conflicts: GanttSnapshot['state']['derived']['conflicts'];
  readonly draft: GanttSnapshot['state']['draft'];
  readonly selection: GanttSnapshot['selection'];
  readonly feedback: GanttSnapshot['feedback'];
  readonly focused: TaskId | undefined;
  readonly epoch: number;
  /** The inline-start edge of the view and "now", only where an option draws from them. */
  readonly left: number | undefined;
  /** The same edge, while the toggle of a group in the window follows it. */
  readonly pin: number | undefined;
  readonly now: number | undefined;
}

/**
 * The handle to show as the one in use: the one being pressed or dragged, wherever the pointer has
 * gone with it, else the one under the pointer.
 */
function activeHandle(
  feedback: GanttSnapshot['feedback'],
): { readonly id: TaskId; readonly part: HandleName } | undefined {
  const { gesture, id, hover, link } = feedback;
  if (gesture === 'move') return undefined;
  if (gesture !== undefined && gesture !== 'link-create' && id !== undefined) {
    return { id, part: gesture };
  }
  if (link !== undefined) return { id: link.source, part: `link-${link.side}` };
  if (hover.kind !== 'task') return undefined;
  const { part } = hover;
  return part === 'body' || part === 'label' || part === 'toggle'
    ? undefined
    : { id: hover.id, part };
}

/** How wide the expected part of a bar is drawn, as the done part is (`barGeometry`). */
function expectedWidthOf(bar: BarGeometry, expected: ExpectedProgress, scale: TimeScale): number {
  const { start, endExclusive, date } = expected;
  const width = bar.widened
    ? Math.round((bar.width * (date - start)) / (endExclusive - start))
    : Math.round(scale.dateToX(date)) - bar.x;
  return Math.min(Math.max(width, 0), bar.width);
}

/** Whether two lists hold the same objects in the same order. */
function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

/**
 * The bars layer: one view per bar of `snapshot.window`
 * (`barsInWindow`), keyed by task id, drawn into `g.gantt__bars`.
 *
 * - **Markup.** `g.gantt__bar[data-task-id][data-type]` with the task's `className`, `color`
 *   as `--gantt-bar-color` (and `progressColor` as `--gantt-bar-progress-color`) set through
 *   the CSSOM, and the state flags `data-selected`, `data-hovered`, `data-dragging`,
 *   `data-resizing`, `data-locked`, `data-readonly`, `data-movable`, `data-invalid`,
 *   `data-conflict` (each present or absent; `data-movable` is the task's `move` permission, so
 *   a bar that may only be resized or linked lacks it). With `keyboard.barFocus` also `tabindex`
 *   (`0` on the one tab stop: the focused bar, else the last one that was if it is still drawn,
 *   else the first drawn), `role="button"`, `aria-label`, and `aria-pressed` where a click selects,
 *   and the focused bar is drawn wherever it is, because the browser would lose the focus with its
 *   node. Children: `rect.gantt__bar-track`, `rect.gantt__bar-expected` (with
 *   `display.expectedProgress`, once some of the task's time has passed) and
 *   `rect.gantt__bar-progress`, or
 *   `polygon.gantt__bar-milestone`; the label `.gantt__bar-label[data-placement]` (a `text`, or
 *   a `foreignObject` for a custom node); and, only where the task's permissions allow the
 *   gesture, `rect.gantt__handle[data-handle="resize-start|resize-end|progress"]` (the zone the
 *   pointer finds, transparent), `rect.gantt__grip[data-grip="resize-start|resize-end|progress"]`
 *   (its mark, which takes no pointer) and `rect.gantt__link-handle[data-side="start|end"]`.
 * - **Label placement** is core's `placeLabel`, by the label's width: a text is estimated (see
 *   {@link BarsLayerOptions.measureText}); a custom node is read from the document after it is
 *   drawn, and again when what is in it changes size (a `ResizeObserver`, so a framework that
 *   renders later is waited for), with `data-measure` on its wrapper for the time of the read.
 *   Not with `barLabel: 'inside'`, where the width decides nothing.
 * - **Geometry** is core's, as it is: the layout already has the draft over the model, so a
 *   dragged bar is drawn at its preview position.
 * - **Handles** follow the snapshot: which of them a bar gets comes from `snapshot.editing` (the
 *   `editing` option) and the task's own permissions, and their sizes, which the core's hit test
 *   uses too, from `snapshot.handles` (`interaction.handles`, which `createGantt` fills from the
 *   handle tokens of the theme): a handle's `x`, `y`, `width` and `height` are `barHandles`'s boxes,
 *   and nothing in the sheet can change them; the corners (`rx`) are the sheet's. An outside label starts beyond the link handle
 *   (`linkOffset + link` of those sizes, then the label padding) on every bar, also on one that
 *   has no handle (a read-only chart, `linkable: false`): the gap belongs to the chart.
 * - **Expected progress** (`display.expectedProgress`) is the share of the task's time that has
 *   passed by `snapshot.now`, in whole data steps (`expectedProgressOf`): drawn under the done
 *   part, so what shows past it is late, and said after the progress in the name of a bar. It is
 *   on the dates of the draft while a task is dragged. A milestone has none.
 * - **Sticky labels** (`display.stickyBarLabels`): a label inside a bar whose start is scrolled
 *   out of view gets `data-stuck`, `--gantt-bar-label-shift` (how far) and
 *   `--gantt-bar-label-room`, and the stylesheet holds it at the edge by its own width, until the
 *   end of the bar takes it away. A label outside its bar, one wider than its bar, a milestone's
 *   and a custom one that is not one element scroll with the chart. It follows
 *   `snapshot.timeline.scrollLeft`, so no layout is read.
 * - **Content of the application** (`display.renderBar`): in place of the track, the expected and
 *   the done part, or the diamond, `rect.gantt__bar-hit` (what the pointer finds, transparent) and
 *   `foreignObject.gantt__bar-content > div.gantt__bar-box`, with the border over them. The box is
 *   sized here, so the renderer is asked again for a new task, progress, selection or drag and not
 *   for a new width.
 * - **Labels with a lifetime.** A document fragment from `renderBarLabel` can be shown once (its
 *   children move into the label), and a `DisposableNode` is disposed when its label is hidden,
 *   when the label's inputs change (the new content is made first), when the bar leaves the
 *   window and when the chart is destroyed; either way the renderer is asked again when the
 *   label comes back.
 * - **Cost.** A view keeps its nodes and writes only the attributes that changed. A bar whose
 *   inputs are as before is not touched (a scroll that leaves the same bars in the window
 *   touches nothing, but for the labels `stickyBarLabels` holds); a bar that enters the window
 *   gets new nodes, and those of a bar that left are dropped (nodes are not pooled: a pool was
 *   measured at under 0.1 ms per frame and removed to make room for the disposal contract).
 *   `update` reads no layout. The widths of custom labels are read outside it, all that changed
 *   at once, and not again while the same labels are scrolled or zoomed.
 *
 * @param options - See {@link BarsLayerOptions}.
 * @returns A new layer, one per chart instance.
 */
export function createBarsLayer(options: BarsLayerOptions = {}): RendererLayer<LayerSlots['bars']> {
  const fontSize = options.fontSize;
  const measure = options.measureText ?? ((text: string) => estimateTextWidth(text, fontSize));
  let context: LayerContext<LayerSlots['bars']> | undefined;
  let env: BarEnv | undefined;
  let views: Reconciler<BarItem, TaskId, BarView> | undefined;
  let meter: LabelMeter<BarView> | undefined;
  let seen: Seen | undefined;
  let selectedTasks: readonly TaskId[] | undefined;
  let selected: ReadonlySet<TaskId> = new Set();
  let tabStop: TaskId | undefined;

  return {
    mount(next): void {
      context = next;
      const labels = createLabelMeter<BarView>(
        next.document.defaultView,
        meteredBox,
        (view, width) => labelMeasured(view, shared, width),
        (task) => {
          next.scheduler.schedule(task);
        },
      );
      meter = labels;
      const shared: BarEnv = {
        meter: labels,
        document: next.document,
        display: next.display,
        get classNames() {
          return next.display.classNames;
        },
        editing: undefined,
        handles: undefined,
        labelOptions: {},
        measure,
        hold: createHoldAtEdge(next.scroller),
        getTask: (id) => next.getTask(id),
        strings: next.strings,
        locale: 'en',
        rtl: false,
        epoch: 0,
        errors: [],
      };
      env = shared;
      views = createReconciler<BarItem, TaskId, BarView>(next.root, {
        key: (item) => item.bar.id,
        create: () => createBarView(shared.document),
        update: (view, item) => {
          updateBarView(view, item, shared);
        },
        node: (view) => view.node,
        remove: (view) => {
          releaseBarView(view, shared);
        },
      });
    },

    update(snapshot): void {
      if (context === undefined || env === undefined || views === undefined) return;
      const { display } = context;
      const { editing, handles } = snapshot;
      const { strings } = context;
      const { locale } = snapshot.header;
      const rtl = snapshot.timeline.scale.direction === 'rtl';
      if (
        env.display !== display ||
        env.editing !== editing ||
        env.handles !== handles ||
        env.strings !== strings ||
        env.locale !== locale ||
        env.rtl !== rtl
      ) {
        if (env.handles !== handles) {
          env.labelOptions = { handleReach: handles.linkOffset + handles.link };
        }
        if (env.display.classNames !== display.classNames) {
          for (const view of views.views.values()) {
            restyleParts(view, env.display.classNames, display.classNames);
          }
        }
        env.display = display;
        env.editing = editing;
        env.handles = handles;
        env.strings = strings;
        env.locale = locale;
        env.rtl = rtl;
        env.epoch++;
      }

      const { derived, draft } = snapshot.state;
      const { selection, feedback } = snapshot;
      const { barFocus, expectedProgress } = display;
      const left = display.stickyBarLabels ? snapshot.timeline.scrollLeft : undefined;
      const rows = derived.rows;
      const { scrollLeft } = snapshot.timeline;
      const now = expectedProgress ? snapshot.now : undefined;
      const focused = barFocus ? snapshot.focusedTask : undefined;
      let bars = barsInWindow(snapshot.window, snapshot.layout);
      const pinned = focused === undefined ? undefined : snapshot.layout.getBarRect(focused);
      // In row order, which keeps its node where it is: a node that moves loses the focus.
      if (pinned !== undefined && !bars.includes(pinned)) {
        bars = [...bars, pinned].sort((a, b) => a.rowIndex - b.rowIndex);
      }
      // A toggle in a bar whose start is scrolled out is held at the edge of the view, so a scroll
      // moves it; while no toggle of the window is, a scroll leaves them all where they are.
      const ahead = env.hold ? HOLD_AHEAD : 0;
      const pin =
        display.groupToggle &&
        bars.some(
          (bar) =>
            rows[bar.rowIndex]?.hasChildren === true &&
            toggleFollows(bar, handles, scrollLeft, ahead),
        )
          ? scrollLeft
          : undefined;
      const last = seen;
      if (
        last?.epoch === env.epoch &&
        last.model === derived.model &&
        last.rows === rows &&
        last.conflicts === derived.conflicts &&
        last.draft === draft &&
        last.selection === selection &&
        last.feedback === feedback &&
        last.focused === focused &&
        last.left === left &&
        last.pin === pin &&
        last.now === now &&
        sameList(last.bars, bars)
      ) {
        return;
      }
      // Until the sync is done, a failure must not make the next update a no-op.
      seen = undefined;
      env.errors.length = 0;

      if (selection.tasks !== selectedTasks) {
        selectedTasks = selection.tasks;
        selected = new Set(selection.tasks);
      }
      const hovered = feedback.hover.kind === 'task' ? feedback.hover.id : undefined;
      // The bar being edited: moved or its progress dragged (`dragging`), or an edge (`resizing`).
      const gesture = feedback.phase === 'dragging' ? feedback.gesture : undefined;
      const resizing = gesture === 'resize-start' || gesture === 'resize-end';
      const active =
        resizing || gesture === 'move' || gesture === 'progress' ? feedback.id : undefined;
      const handle = activeHandle(feedback);
      tabStop = focused ?? tabStop;
      if (!bars.some((bar) => bar.id === tabStop)) tabStop = bars[0]?.id;
      const items: BarItem[] = [];
      for (const bar of bars) {
        const model = derived.model.taskById.get(bar.id);
        if (model === undefined) continue;
        let flags = 0;
        if (selected.has(bar.id)) flags |= BAR_FLAGS.selected;
        if (hovered === bar.id) flags |= BAR_FLAGS.hovered;
        if (active === bar.id) flags |= resizing ? BAR_FLAGS.resizing : BAR_FLAGS.dragging;
        if (derived.conflicts.has(bar.id)) flags |= BAR_FLAGS.conflict;
        if (barFocus && tabStop === bar.id) flags |= BAR_FLAGS.tabStop;
        const patch = draft?.patches.get(bar.id);
        const expected = expectedProgress ? expectedProgressOf(snapshot, model, patch) : undefined;
        const row = rows[bar.rowIndex];
        const toggle =
          display.groupToggle && row?.id === bar.id && row.hasChildren
            ? toggleOf(bar, handles, scrollLeft, row.isExpanded, ahead)
            : undefined;
        items.push({
          group: row?.id === bar.id && row.hasChildren,
          toggle,
          bar,
          model,
          progress: patch?.progress ?? model.progress,
          flags,
          active: handle?.id === bar.id ? handle.part : undefined,
          expected: expected && Math.round(expected.progress),
          expectedWidth: expected ? expectedWidthOf(bar, expected, snapshot.layout.scale) : 0,
          // The part of the bar that is scrolled out at the start edge of the view.
          hidden:
            left !== undefined && bar.kind === 'bar' && left > bar.x && left < bar.x + bar.width
              ? toggle?.inside === true
                ? stickShift(labelRoomOf(bar, toggle), left)
                : left - bar.x
              : 0,
        });
      }
      views.sync(items);
      seen = {
        bars,
        model: derived.model,
        rows,
        conflicts: derived.conflicts,
        draft,
        selection,
        feedback,
        focused,
        epoch: env.epoch,
        left,
        pin,
        now,
      };
      throwCollected(env.errors.splice(0), 'Several bars or bar labels failed to render');
    },

    destroy(): void {
      try {
        views?.clear();
      } finally {
        meter?.destroy();
        meter = undefined;
        views = undefined;
        env = undefined;
        context = undefined;
        seen = undefined;
      }
    },
  };
}
