import type {
  DateTimeMs,
  GanttSnapshot,
  HeaderContext,
  HeaderRowSpec,
  InteractionFeedback,
  TaskId,
  TimeRange,
  ViewMode,
} from '@ganttlane/core';
import { gridLines, headerRows, toDate } from '@ganttlane/core';

import { throwCollected } from '../../dom-utils/errors';
import type {
  CustomContent,
  DrawnSpan,
  GanttClassNames,
  Reconciler,
  StartEdge,
} from '../../shared';
import {
  covers,
  createHtml,
  createReconciler,
  customContentOf,
  partClass,
  px,
  same,
  setAttr,
  setAttrs,
  spanOf,
  startEdgeOf,
  visibleTime,
} from '../../shared';
import type {
  HeaderCellRenderer,
  LayerContext,
  LayerSlots,
  RendererLayer,
  ResolvedDisplay,
} from '../types';
import { createMarkerLabels } from './markers';

/** One header cell to draw: a core `HeaderCell` clipped to the content, plus its major flag. */
interface CellItem {
  /** The unit of the row the cell belongs to. */
  readonly unit: HeaderRowSpec['unit'];
  readonly start: DateTimeMs;
  readonly end: DateTimeMs;
  /** Left edge in content px, clipped to `0`. */
  readonly x: number;
  /** Width in px, clipped to the content. */
  readonly width: number;
  readonly label: string;
  /** Whether the cell begins on a major grid line. */
  readonly major: boolean;
}

/** The answer of `display.renderHeaderCell` for a cell, with what it was asked about (the cache key). */
interface CustomCell {
  readonly renderer: HeaderCellRenderer;
  readonly item: CellItem;
  /** The node it gave; `undefined` for a text. */
  readonly content: CustomContent | undefined;
  /** The text it gave, `undefined` for the chart's own label. */
  readonly text: string | undefined;
}

/** The nodes of a drawn cell. */
interface CellView {
  readonly cell: HTMLDivElement;
  readonly label: HTMLSpanElement;
  readonly text: Text;
  /** What `display.renderHeaderCell` gave for the cell; `undefined` without the option. */
  custom: CustomCell | undefined;
  /** What is in the label: {@link CellView.text}, or the node of the content. */
  shown: Node;
  /** The inline-start offset (`left`, or `right` when the chart runs right to left) and `width` last written, in px (`NaN` before the first write). */
  left: number;
  width: number;
  /** The property that offset was written to. */
  edge: StartEdge;
}

/** One header row to draw. */
interface RowItem {
  readonly index: number;
  readonly spec: HeaderRowSpec;
  readonly height: number;
}

/** A drawn header row: its element, its cells and which of them carry the moving flags. */
interface RowView {
  readonly row: HTMLDivElement;
  readonly cells: Reconciler<CellItem, DateTimeMs, CellView>;
  /** The `height` last written, in px (`NaN` before the first write). */
  height: number;
  /** The cells drawn last, in order. */
  items: readonly CellItem[];
  /** The cells whose labels have `data-sticky`: the ones under the two edges of the view. */
  sticky: readonly CellView[];
  /** The cell that has `data-current`. */
  current: CellView | undefined;
}

/** What the drawn cells were computed from (everything but the scroll position and the clock). */
interface CellInputs {
  readonly viewMode: ViewMode;
  readonly header: HeaderContext;
  readonly heights: readonly number[];
  readonly contentWidth: number;
  readonly render: HeaderCellRenderer | undefined;
}

/** What the labels of the markers were placed from. */
interface LabelInputs {
  readonly markers: ResolvedDisplay['markers'];
  readonly header: HeaderContext;
  readonly contentWidth: number;
  /** The header row heights, the same array while their values are. */
  readonly rows: readonly number[];
}

/** What the sticky and current flags were last set for. */
interface FlagInputs {
  readonly scrollLeft: number;
  readonly width: number;
  readonly now: DateTimeMs | undefined;
}

/**
 * A cell wider than this many px has its label held at the right edge of the viewport too. The
 * middle of a narrower one is soon in view, and a row of days would change at every day scrolled.
 */
const WIDE = 100;

const NO_MAJORS: ReadonlySet<number> = new Set<number>();

/**
 * The header layer: the sticky rows of cells above the body, drawn into `div.gantt__header`.
 *
 * ```
 * div.gantt__header
 *   div.gantt__header-row[data-unit][data-row]
 *     div.gantt__header-cell[data-unit][data-major?][data-current?]
 *       span.gantt__header-label[data-sticky?]
 *   div.gantt__header-range?          the hovered or dragged bar's range, in the last row only
 *   div.gantt__today-marker?          today
 *   div.gantt__marker-flags?          the labels of `display.markers`
 *     div.gantt__marker-flag[data-marker][data-lane][data-side] > span.gantt__marker-label
 * ```
 *
 * The rows come from the view mode's `headers` through core's `headerRows`, one row per header
 * row of the view mode, top first, each cell as wide as its real interval on the time scale,
 * so a month over day columns is one cell. Labels are formatted by core (locale and adapter of
 * the snapshot). Only the cells of the virtualization window (`snapshot.window`: the visible
 * time plus overscan) exist, clipped to the content: nothing is drawn beyond the scrollable
 * width, which would extend the scroller.
 *
 * **Flags.** `data-current` is the cell that contains `snapshot.now` (with `display.today`; the
 * core's `now` option, the clock reading the renderer refreshes once a minute), `data-major`
 * a cell that begins on a major grid line of the view mode (the lines the grid layer draws),
 * and `data-sticky` is on the labels of the cells under the two edges of the viewport, one or two
 * per row (at the right edge only a cell wider than 100 px). They are meant to stay in view (`position: sticky; left: 0; right: 0`): the one at the
 * left edge when its cell begins before it, and the one at the right edge when the theme centres
 * labels and the middle of its cell is past that edge.
 *
 * **Content of the application** (`display.renderHeaderCell`) goes into the label's element in place
 * of the text, so it is held in view as the text is. The function is asked when a cell is made and
 * when its unit, dates or label change (a redraw that keeps the cell asks nothing); a
 * `DisposableNode` is disposed when its cell goes or is asked for again (the new content is made
 * first), and when the chart is destroyed. What it throws is thrown once the header is drawn.
 *
 * **Geometry.** HTML elements get their geometry through the CSSOM (`style.setProperty`: no
 * style attribute text, so a strict `style-src` is fine), in px, and only when it changed:
 *
 * | Element | Properties written |
 * |---|---|
 * | `.gantt__header-row` | `height` (its header row height) |
 * | `.gantt__header-cell` | `left`, `width` |
 * | `.gantt__header-range` | `left`, `width`, `top` (where the last header row begins) |
 * | `.gantt__today-marker` | `left` |
 *
 * `left` is relative to the left edge of the header (= of the content), so cells, the range
 * and the marker are meant to be `position: absolute`; rows are in the flow. A label sticks to
 * the left edge of the viewport only if nothing between it and the scroller clips with
 * `overflow: hidden` (or `auto`, `scroll`): use `overflow: clip` on the cells and rows.
 *
 * **Work per update.** The cells are redrawn only when the view mode, the scale, the locale,
 * the row heights or the content width changed, or when the viewport has come within half an
 * overscan of the edge of what is drawn; a scroll inside it touches no node except `data-sticky`
 * when an edge of the viewport crosses a cell boundary. Cells are reconciled by their start date, so a
 * redraw keeps the nodes of the cells that stay. No layout is read.
 *
 * @returns A new layer, one per chart instance.
 */
export function createHeaderLayer(): RendererLayer<LayerSlots['header']> {
  let instance: HeaderInstance | undefined;
  return {
    mount(context): void {
      instance = createInstance(context);
    },
    update(snapshot): void {
      instance?.update(snapshot);
    },
    destroy(): void {
      instance?.destroy();
      instance = undefined;
    },
  };
}

interface HeaderInstance {
  update(snapshot: GanttSnapshot): void;
  destroy(): void;
}

function createInstance(context: LayerContext<LayerSlots['header']>): HeaderInstance {
  const { root, document } = context;

  const rows = createReconciler<RowItem, number, RowView>(root, {
    key: (item) => item.index,
    create: ({ index }) => {
      const row = createHtml(document, 'div', {
        class: partClass(context.display.classNames, 'headerRow'),
      });
      const cells = createReconciler<CellItem, DateTimeMs, CellView>(row, {
        key: (cell) => cell.start,
        create: (cell) => createCell(document, cell, context.display.classNames),
        update: (view, cell) => {
          updateCell(view, cell, edge);
          fillCell(view, cell, index, context.display.renderHeaderCell, errors);
        },
        node: (view) => view.cell,
        remove: (view) => {
          view.custom?.content?.dispose?.();
          view.custom = undefined;
        },
      });
      return { row, cells, height: Number.NaN, items: [], sticky: [], current: undefined };
    },
    update: (view, item) => {
      setAttrs(view.row, { 'data-unit': item.spec.unit, 'data-row': item.index });
      if (view.height !== item.height) {
        setLength(view.row, 'height', item.height);
        view.height = item.height;
      }
    },
    node: (view) => view.row,
    remove: (view) => {
      view.cells.clear();
    },
  });

  /** What `display.renderHeaderCell` threw, thrown by the layer once the header is drawn. */
  const errors: unknown[] = [];
  /** The property that holds an offset from the inline-start edge now. */
  let edge: StartEdge = 'left';
  let range: HTMLDivElement | undefined;
  let marker: HTMLDivElement | undefined;
  // What the range and the marker were last given, in px.
  let rangeLeft = Number.NaN;
  let rangeWidth = Number.NaN;
  let rangeTop = Number.NaN;
  let markerLeft = Number.NaN;
  let inputs: CellInputs | undefined;
  let span: DrawnSpan | undefined;
  let flags: FlagInputs | undefined;
  const labels = createMarkerLabels(document, root, () => context.display.classNames);
  let labelInputs: LabelInputs | undefined;

  const removeRange = (): void => {
    range?.remove();
    range = undefined;
  };
  const removeMarker = (): void => {
    marker?.remove();
    marker = undefined;
  };

  const drawCells = (snapshot: GanttSnapshot): void => {
    const { viewMode, header, contentWidth } = snapshot;
    const heights = snapshot.layoutOptions.headerRowHeights;
    rows.sync(
      viewMode.headers.map((spec, index) => ({ index, spec, height: heights[index] ?? 0 })),
    );
    const time = visibleTime(snapshot);
    if (time === undefined) {
      for (const view of rows.views.values()) {
        view.items = [];
        view.cells.sync([]);
      }
      return;
    }
    const majors = majorStarts(viewMode, time, header);
    headerRows(viewMode, time, header).forEach((cells, index) => {
      const view = rows.views.get(index);
      const unit = viewMode.headers[index]?.unit;
      if (view === undefined || unit === undefined) return;
      const items: CellItem[] = [];
      for (const cell of cells) {
        const x = Math.max(cell.x, 0);
        const width = Math.min(cell.x + cell.width, contentWidth) - x;
        if (width <= 0) continue;
        items.push({
          unit,
          start: cell.start,
          end: cell.end,
          x,
          width,
          label: cell.label,
          major: majors.has(cell.start),
        });
      }
      view.items = items;
      view.cells.sync(items);
    });
  };

  /** Moves `data-sticky` and `data-current` to the cells that have them now. */
  const drawFlags = ({ scrollLeft, width, now }: FlagInputs): void => {
    for (const view of rows.views.values()) {
      const { items, cells } = view;
      const sticky: CellView[] = [];
      const first = cellAt(items, scrollLeft);
      const last = cellAt(items, scrollLeft + width - 1);
      for (const item of [first, last !== undefined && last.width > WIDE ? last : undefined]) {
        const cell = item === undefined ? undefined : cells.views.get(item.start);
        if (cell !== undefined && !sticky.includes(cell)) sticky.push(cell);
      }
      for (const cell of view.sticky) {
        if (!sticky.includes(cell)) setAttr(cell.label, 'data-sticky', false);
      }
      for (const cell of sticky) {
        if (!view.sticky.includes(cell)) setAttr(cell.label, 'data-sticky', true);
      }
      view.sticky = sticky;
      const currentItem = now === undefined ? undefined : currentOf(items, now);
      const current = currentItem === undefined ? undefined : cells.views.get(currentItem.start);
      if (current !== view.current) {
        if (view.current) setAttr(view.current.cell, 'data-current', false);
        if (current) setAttr(current.cell, 'data-current', true);
        view.current = current;
      }
    }
  };

  const drawMarker = (snapshot: GanttSnapshot, now: DateTimeMs | undefined): void => {
    const x = now === undefined ? undefined : snapshot.header.scale.dateToX(now);
    if (x === undefined || x < 0 || x > snapshot.contentWidth) {
      removeMarker();
      return;
    }
    if (marker === undefined) {
      marker = createHtml(document, 'div', {
        class: partClass(context.display.classNames, 'todayMarker'),
      });
      markerLeft = Number.NaN;
      root.append(marker);
    }
    if (markerLeft !== x) {
      setStart(marker, edge, x);
      markerLeft = x;
    }
  };

  const drawRange = (snapshot: GanttSnapshot, display: ResolvedDisplay): void => {
    const id = display.headerRangeHighlight ? highlightedTask(snapshot.feedback) : undefined;
    const bar = id === undefined ? undefined : snapshot.layout.getBarRect(id);
    if (bar === undefined) {
      removeRange();
      return;
    }
    if (range === undefined) {
      range = createHtml(document, 'div', { class: partClass(display.classNames, 'headerRange') });
      rangeLeft = Number.NaN;
      rangeWidth = Number.NaN;
      rangeTop = Number.NaN;
      root.append(range);
    }
    if (rangeLeft !== bar.x) {
      setStart(range, edge, bar.x);
      rangeLeft = bar.x;
    }
    if (rangeWidth !== bar.width) {
      setLength(range, 'width', bar.width);
      rangeWidth = bar.width;
    }
    // Only the row of the finest unit: over a month or a year the range would say nothing.
    const heights = snapshot.layoutOptions.headerRowHeights;
    const top = heights.slice(0, -1).reduce((sum, height) => sum + height, 0);
    if (rangeTop !== top) {
      setLength(range, 'top', top);
      rangeTop = top;
    }
  };

  return {
    update(snapshot): void {
      const { display } = context;
      const now = display.today ? snapshot.now : undefined;
      const wantedEdge = startEdgeOf(snapshot.timeline.scale.direction);
      if (wantedEdge !== edge) {
        // The other side now: what was written to the old one goes, and is written again.
        for (const element of [marker, range]) element?.style.removeProperty(edge);
        edge = wantedEdge;
        markerLeft = rangeLeft = Number.NaN;
      }
      const wanted: CellInputs = {
        viewMode: snapshot.viewMode,
        header: snapshot.header,
        heights: snapshot.layoutOptions.headerRowHeights,
        contentWidth: snapshot.contentWidth,
        render: display.renderHeaderCell,
      };
      const redraw = inputs === undefined || !same(inputs, wanted) || !covers(span, snapshot);
      if (redraw) {
        drawCells(snapshot);
        inputs = wanted;
        span = spanOf(snapshot);
      }
      const wantedFlags: FlagInputs = {
        scrollLeft: snapshot.timeline.scrollLeft,
        width: snapshot.timeline.viewportWidth,
        now,
      };
      if (redraw || flags === undefined || !same(flags, wantedFlags)) {
        drawFlags(wantedFlags);
        flags = wantedFlags;
      }
      drawMarker(snapshot, now);
      drawRange(snapshot, display);
      const wantedLabels: LabelInputs = {
        markers: display.markers,
        header: snapshot.header,
        contentWidth: snapshot.contentWidth,
        rows: snapshot.layoutOptions.headerRowHeights,
      };
      if (labelInputs === undefined || !same(labelInputs, wantedLabels)) {
        const { markers, header, contentWidth, rows: heights } = wantedLabels;
        labels.sync(markers, header, contentWidth, heights);
        labelInputs = wantedLabels;
      }
      throwCollected(errors.splice(0), 'Several header cells failed to render');
    },
    destroy(): void {
      rows.clear();
      removeRange();
      removeMarker();
      labels.clear();
      labelInputs = undefined;
      inputs = undefined;
      span = undefined;
      flags = undefined;
    },
  };
}

/** Builds a cell's nodes: structure only, `updateCell` writes the rest. */
function createCell(document: Document, item: CellItem, names: GanttClassNames): CellView {
  const text = document.createTextNode(item.label);
  const label = createHtml(document, 'span', { class: partClass(names, 'headerLabel') }, text);
  const cell = createHtml(document, 'div', { class: partClass(names, 'headerCell') }, label);
  return {
    cell,
    label,
    text,
    custom: undefined,
    shown: text,
    left: Number.NaN,
    width: Number.NaN,
    edge: 'left',
  };
}

function updateCell(view: CellView, item: CellItem, edge: StartEdge): void {
  setAttrs(view.cell, { 'data-unit': item.unit, 'data-major': item.major });
  if (view.left !== item.x || view.edge !== edge) {
    if (view.edge !== edge) view.cell.style.removeProperty(view.edge);
    setStart(view.cell, edge, item.x);
    view.left = item.x;
    view.edge = edge;
  }
  if (view.width !== item.width) {
    setLength(view.cell, 'width', item.width);
    view.width = item.width;
  }
}

/**
 * Fills the label of a cell: with what `display.renderHeaderCell` gives for it, asked when what the
 * cell shows changed, or with the chart's own text.
 */
function fillCell(
  view: CellView,
  item: CellItem,
  row: number,
  renderer: HeaderCellRenderer | undefined,
  errors: unknown[],
): void {
  const old = view.custom;
  const last = old?.item;
  if (renderer === undefined) {
    view.custom = undefined;
  } else if (
    old?.renderer !== renderer ||
    last?.unit !== item.unit ||
    last.end !== item.end ||
    last.label !== item.label
  ) {
    const { unit, start, end, label } = item;
    let answer: unknown;
    try {
      answer = renderer({ row, unit, start: toDate(start), end: toDate(end), label });
    } catch (error) {
      errors.push(error);
    }
    const content = customContentOf(answer, () => {
      showCell(view, item.label);
    });
    const text = typeof answer === 'string' ? answer : undefined;
    view.custom = { renderer, item, content, text };
  }
  showCell(view, item.label);
  // The new content is in place before the old one is let go, so the two may share a node.
  if (old !== view.custom) old?.content?.dispose?.();
}

/** Puts the content of a cell, or its text, in its label. */
function showCell(view: CellView, label: string): void {
  const { content, text = label } = view.custom ?? {};
  const wanted = content === undefined || content.empty ? view.text : content.node;
  if (wanted === view.text && view.text.data !== text) view.text.data = text;
  if (wanted !== view.shown) {
    view.label.replaceChildren(wanted);
    view.shown = wanted;
  }
}

/** Writes an offset from the inline-start edge of the content (see {@link startEdgeOf}). */
function setStart(element: HTMLElement, edge: StartEdge, value: number): void {
  setLength(element, edge, value);
}

/** Writes one length in px through the CSSOM (`style.setProperty`: no style attribute text). */
function setLength(
  element: HTMLElement,
  property: 'left' | 'right' | 'top' | 'width' | 'height',
  value: number,
): void {
  element.style.setProperty(property, px(value));
}

/**
 * Starts of the major grid lines in `time`, for `data-major`; none when the view mode has no
 * major line. Minor lines are not needed, hence the infinite spacing.
 */
function majorStarts(
  viewMode: ViewMode,
  time: TimeRange,
  header: HeaderContext,
): ReadonlySet<number> {
  if (viewMode.majorLine === undefined || viewMode.majorLine === false) return NO_MAJORS;
  const starts = new Set<number>();
  for (const line of gridLines(viewMode, time, header, { minMinorSpacingPx: Infinity })) {
    if (line.kind === 'major') starts.add(line.t);
  }
  return starts;
}

/** The cell at an `x` of the content: the last one that starts at or before it. */
function cellAt(items: readonly CellItem[], x: number): CellItem | undefined {
  let found = items[0];
  for (const item of items) {
    if (item.x > x) break;
    found = item;
  }
  return found;
}

/** The cell that contains `now`. */
function currentOf(items: readonly CellItem[], now: DateTimeMs): CellItem | undefined {
  return items.find((item) => item.start <= now && now < item.end);
}

/** The task whose bar range the header highlights: the dragged one, else the hovered one. */
function highlightedTask(feedback: InteractionFeedback): TaskId | undefined {
  if (feedback.phase === 'dragging' && feedback.gesture !== 'link-create') return feedback.id;
  return feedback.hover.kind === 'task' ? feedback.hover.id : undefined;
}
