import {
  type BarGeometry,
  type BarHandles,
  barHandles,
  type HandleRect,
  type LabelOptions,
  LAYOUT_DEFAULTS,
  placeLabel,
  type ResolvedEditing,
  type ResolvedHandles,
  resolvePermissions,
  type TaskId,
  type TaskModel,
  type TaskPart,
  type TaskPermissions,
  type TaskRecord,
} from '@ganttlane/core';

import {
  createHtml,
  createSvg,
  type CustomContent,
  customContentOf,
  type GanttClassNames,
  type GanttPart,
  partClass,
  px,
  restyle,
  setAttrs,
  setCssVar,
  type SummaryStrings,
  taskSummary,
} from '../../shared';
import type { BarRenderer, ResolvedDisplay } from '../types';
import type { EdgeHold, HoldAtEdge } from './edge-hold';
import { type GroupToggle, labelRoomOf, TOGGLE_WIDTH } from './group-toggle';
import { type LabelContent, resolveLabel } from './label';
import type { LabelMeter, MeteredBox } from './label-meter';

/** State flags of a bar that come from the snapshot (the others come from the model). */
export const BAR_FLAGS = {
  selected: 1,
  hovered: 2,
  dragging: 4,
  resizing: 8,
  conflict: 16,
  tabStop: 32,
} as const;

/** What the layer draws for one bar: a task of the window with everything its view reads. */
export interface BarItem {
  /** Where the bar lies (the draft is already overlaid). */
  readonly bar: BarGeometry;
  /** The task's model. */
  readonly model: TaskModel;
  /** Progress in percent as drawn: the draft's while it is dragged, else the model's. */
  readonly progress: number;
  /** A bit set of {@link BAR_FLAGS}. */
  readonly flags: number;
  /** The handle under the pointer, or the one being dragged; `undefined` for none. */
  readonly active: HandleName | undefined;
  /** Where the task should be by now, in percent; `undefined` without `expectedProgress`. */
  readonly expected: number | undefined;
  /** The width of that part in px. */
  readonly expectedWidth: number;
  /**
   * How far a label inside the bar is held from the middle (`stickyBarLabels`): the px of the bar
   * scrolled out at the start edge of the view, or with a toggle in the bar, how far the toggle
   * pushes the label on. `0` without `stickyBarLabels`.
   */
  readonly hidden: number;
  /** Whether the task has children: its bar is a group's, whether or not it shows a toggle. */
  readonly group: boolean;
  /** The toggle of a group (`display.groupToggle`); `undefined` for a task that is no group. */
  readonly toggle: GroupToggle | undefined;
}

/** What every view of a layer shares; the layer updates it before each sync. */
export interface BarEnv {
  /** The document that owns the nodes. */
  readonly document: Document;
  /** The display options being drawn. */
  display: ResolvedDisplay;
  /**
   * `display.classNames` now, not as last drawn: a part can be made between two draws (a label that
   * was read), after the renderer restyled what was there.
   */
  readonly classNames: GanttClassNames;
  /** `snapshot.editing`, for the handles; `undefined` before the first update. */
  editing: ResolvedEditing | undefined;
  /** `snapshot.handles`; `undefined` before the first update. */
  handles: ResolvedHandles | undefined;
  /** Where outside labels start: past the link handles of `handles`. */
  labelOptions: LabelOptions;
  /** Text width in px. */
  readonly measure: (text: string) => number;
  /** Reads how wide custom labels are. */
  readonly meter: LabelMeter<BarView>;
  /** Has the browser hold a toggle at the edge of the view; `undefined` where it cannot. */
  readonly hold: HoldAtEdge | undefined;
  /** The task's record, for the name of a bar that takes the focus. */
  readonly getTask: (id: TaskId) => TaskRecord | undefined;
  /** The strings and the locale that name a bar; the layer updates them with the epoch. */
  strings: SummaryStrings;
  locale: string;
  /**
   * Whether the chart runs right to left: the drawing is turned over, so the text of a label is
   * turned back, which the stylesheet does from the text's own box (placed by the variables
   * `--_gantt-label-at` and `--_gantt-label-k`).
   */
  rtl: boolean;
  /** Grows when anything a view reads but does not get with its item changed. */
  epoch: number;
  /** Errors of user callbacks, thrown by the layer once the whole sync is done. */
  readonly errors: unknown[];
}

/** A handle by the part of the bar it is, as the core names it. */
export type HandleName = Exclude<TaskPart, 'body' | 'label' | 'toggle'>;

type HandlePart =
  | 'resize-start'
  | 'resize-end'
  | 'progress-handle'
  | 'grip-start'
  | 'grip-end'
  | 'grip-progress'
  | 'link-start'
  | 'link-end';

/** The parts a bar is made of; a view creates each on first use. */
type Part =
  | 'track'
  | 'milestone'
  | 'hit'
  | 'expected'
  | 'content'
  | 'progress'
  | 'border'
  | 'text'
  | 'object'
  | 'toggle'
  | HandlePart;

/** Child order: a slot holds one part at most, and the parts of a slot exclude each other. */
const SLOT = {
  track: 0,
  milestone: 0,
  hit: 0,
  expected: 1,
  content: 1,
  progress: 2,
  border: 3,
  text: 4,
  object: 4,
  toggle: 5,
  'resize-start': 6,
  'resize-end': 7,
  'progress-handle': 8,
  'grip-start': 9,
  'grip-end': 10,
  'grip-progress': 11,
  'link-start': 12,
  'link-end': 13,
} as const satisfies Record<Part, number>;
const EXPECTED_SLOT = SLOT.expected;
const PROGRESS_SLOT = SLOT.progress;
const BORDER_SLOT = SLOT.border;
const LABEL_SLOT = SLOT.text;
const TOGGLE_SLOT = SLOT.toggle;
const SLOT_COUNT = 14;

/**
 * How each handle is made, where `barHandles` puts it and which permission it needs. The zones
 * (`rect.gantt__handle`) are what the pointer finds, transparent and wider than what is drawn;
 * the grips (`rect.gantt__grip`) are the marks in them and take no pointer.
 */
interface HandleSpec {
  readonly part: HandlePart;
  /** Its name in `classNames`, which its class comes from. */
  readonly name: GanttPart;
  /** The handle this is the mark of; `undefined` for a zone, which is not seen. */
  readonly marks?: HandleName;
  readonly attrs: Readonly<Record<string, string>>;
  readonly box: (handles: BarHandles) => HandleRect | undefined;
  readonly allowed: (can: TaskPermissions) => boolean;
}

const HANDLES: readonly HandleSpec[] = [
  {
    part: 'resize-start',
    name: 'handle',
    attrs: { 'data-handle': 'resize-start' },
    box: (handles) => handles.resizeStart,
    allowed: (can) => can.resize,
  },
  {
    part: 'resize-end',
    name: 'handle',
    attrs: { 'data-handle': 'resize-end' },
    box: (handles) => handles.resizeEnd,
    allowed: (can) => can.resize,
  },
  {
    part: 'progress-handle',
    name: 'handle',
    attrs: { 'data-handle': 'progress' },
    box: (handles) => handles.progress,
    allowed: (can) => can.progress,
  },
  {
    part: 'grip-start',
    name: 'grip',
    marks: 'resize-start',
    attrs: { 'data-grip': 'resize-start' },
    box: (handles) => handles.grips.resizeStart,
    allowed: (can) => can.resize,
  },
  {
    part: 'grip-end',
    name: 'grip',
    marks: 'resize-end',
    attrs: { 'data-grip': 'resize-end' },
    box: (handles) => handles.grips.resizeEnd,
    allowed: (can) => can.resize,
  },
  {
    part: 'grip-progress',
    name: 'grip',
    marks: 'progress',
    attrs: { 'data-grip': 'progress' },
    box: (handles) => handles.grips.progress,
    allowed: (can) => can.progress,
  },
  {
    part: 'link-start',
    name: 'linkHandle',
    marks: 'link-start',
    attrs: { 'data-side': 'start' },
    box: (handles) => handles.linkStart,
    allowed: (can) => can.link,
  },
  {
    part: 'link-end',
    name: 'linkHandle',
    marks: 'link-end',
    attrs: { 'data-side': 'end' },
    box: (handles) => handles.linkEnd,
    allowed: (can) => can.link,
  },
];

/** The answer of `display.renderBar` for a bar, with what it was asked about (the cache key). */
interface CustomBar {
  readonly renderer: BarRenderer;
  readonly model: TaskModel;
  readonly progress: number;
  readonly selected: boolean;
  readonly dragging: boolean;
  /** `undefined` for the chart's own bar. */
  readonly content: CustomContent | undefined;
}

/** A bar's view: its group, the parts created so far and what was last drawn. */
export interface BarView {
  /** `g.gantt__bar`. */
  readonly node: SVGGElement;
  /** Every part created so far, in or out of the group. */
  readonly parts: Partial<Record<Part, SVGElement>>;
  /** The hold of its toggle at the edge of the view, where the browser does that. */
  hold: EdgeHold | undefined;
  /** The part in each slot, `undefined` for an empty one. */
  readonly slots: (SVGElement | undefined)[];
  /** The label content made last, whether or not it is shown. */
  content: LabelContent | undefined;
  /** The label content written to the label part now, `undefined` for none. */
  shown: LabelContent | undefined;
  /** `div.gantt__bar-label-content` inside the foreignObject, once that exists. */
  wrapper: HTMLDivElement | undefined;
  /** What `display.renderBar` gave for the bar; `undefined` without the option. */
  custom: CustomBar | undefined;
  /** `div.gantt__bar-box` of the content of a whole bar, once that exists. */
  box: HTMLDivElement | undefined;
  /** The content in {@link BarView.box}. */
  boxed: CustomContent | undefined;
  /** The inputs of the last draw: a view is skipped while they are all the same. */
  drawn: { readonly item: BarItem; readonly epoch: number } | undefined;
  /** The accessible name made last, with what it was made of. */
  name:
    | {
        readonly model: TaskModel;
        readonly progress: number;
        readonly expected: number | undefined;
        readonly epoch: number;
        text: string;
      }
    | undefined;
}

/**
 * Creates the group of a bar, empty: {@link updateBarView} fills it.
 *
 * @param document - Document that owns the node.
 * @returns A new view.
 */
export function createBarView(document: Document): BarView {
  return {
    node: createSvg(document, 'g'),
    parts: {},
    hold: undefined,
    slots: Array.from<SVGElement | undefined>({ length: SLOT_COUNT }),
    content: undefined,
    shown: undefined,
    wrapper: undefined,
    custom: undefined,
    box: undefined,
    boxed: undefined,
    drawn: undefined,
    name: undefined,
  };
}

/**
 * Lets go of what a view holds when its bar has left the window and its nodes are dropped: its
 * label is no longer measured, its toggle no longer held, and a label or a content that is a
 * `DisposableNode` is disposed, so that its owner can free it. A view is never reused for another task, so there is nothing else to reset: a bar
 * that enters the window gets nodes of its own, and the attribute the popover layer put on a
 * bar's group (`aria-describedby`, `data-menu-open`) goes with the group.
 *
 * @param view - The view that is removed.
 * @param env - What the layer shares with its views.
 */
export function releaseBarView(view: BarView, env: BarEnv): void {
  env.meter.unwatch(view);
  release(view);
  const { content, custom } = view;
  view.content = view.custom = undefined;
  content?.dispose?.();
  custom?.content?.dispose?.();
}

/**
 * Gives the parts of a view that are out of its group (a label that gave way to another kind, a
 * handle the task has no more) the classes of `next`: they come back as they are, and the renderer
 * changes only what is in the chart.
 *
 * @param view - The view.
 * @param last - The class names they carry.
 * @param next - The class names they should.
 */
export function restyleParts(view: BarView, last: GanttClassNames, next: GanttClassNames): void {
  for (const part of Object.values(view.parts)) {
    if (part.parentNode === null) restyle(part, last, next);
  }
}

/** Whether two geometries are the same bar: a layout rebuilt for a draft holds equal objects. */
function sameBar(a: BarGeometry, b: BarGeometry): boolean {
  return (
    a === b ||
    (a.x === b.x &&
      a.y === b.y &&
      a.width === b.width &&
      a.height === b.height &&
      a.radius === b.radius &&
      a.progressWidth === b.progressWidth &&
      a.widened === b.widened &&
      a.clearance === b.clearance &&
      a.kind === b.kind)
  );
}

/** Puts a part in its slot, in child order, replacing what the slot held. */
function place(view: BarView, key: Part, create: () => SVGElement): SVGElement {
  const element = (view.parts[key] ??= create());
  const slot = SLOT[key];
  const held = view.slots[slot];
  if (held === element) return element;
  if (held === undefined) {
    let next: SVGElement | undefined;
    for (let i = slot + 1; i < SLOT_COUNT && next === undefined; i++) next = view.slots[i];
    view.node.insertBefore(element, next ?? null);
  } else {
    held.replaceWith(element);
  }
  view.slots[slot] = element;
  return element;
}

/** Empties a slot. */
function vacate(view: BarView, slot: number): void {
  view.slots[slot]?.remove();
  view.slots[slot] = undefined;
  if (slot === LABEL_SLOT) dropLabel(view);
}

/** `nodeType` of a document fragment. */
const FRAGMENT_NODE = 11;

/**
 * Forgets the label shown, and lets go of a custom node the caller may want back. A fragment
 * cannot be put back: its children moved into the label and go with it, so the content is
 * dropped too and the next draw asks the renderer for a new one. So is a node with a lifetime
 * (`DisposableNode`): it is disposed, since a label that is not drawn must not keep its owner's
 * resources, and asked for again when the label comes back.
 */
function dropLabel(view: BarView): void {
  view.shown = undefined;
  view.wrapper?.replaceChildren();
  const content = view.content;
  if (content?.node?.nodeType === FRAGMENT_NODE || content?.dispose !== undefined) {
    view.content = undefined;
    content.dispose?.();
  }
}

/**
 * Asks `display.renderBar` for the content of a bar, when what it was asked about changed. The new
 * content is made before the old one is let go, so that the two may share a node.
 */
function askContent(view: BarView, env: BarEnv, item: BarItem): void {
  const { renderBar: renderer } = env.display;
  const old = view.custom;
  if (renderer === undefined) {
    view.custom = undefined;
  } else {
    const { model, progress, flags, bar } = item;
    const selected = (flags & BAR_FLAGS.selected) !== 0;
    const dragging = (flags & (BAR_FLAGS.dragging | BAR_FLAGS.resizing)) !== 0;
    if (
      old?.renderer === renderer &&
      old.model === model &&
      old.progress === progress &&
      old.selected === selected &&
      old.dragging === dragging
    ) {
      return;
    }
    let answer: unknown;
    try {
      const { width, height } = bar;
      const { id, name, task } = model;
      answer = renderer({
        id,
        name,
        task,
        progress,
        width,
        height,
        isSelected: selected,
        isDragging: dragging,
      });
    } catch (error) {
      env.errors.push(error);
    }
    const content = customContentOf(answer, (changed) => {
      const { drawn } = view;
      if (view.custom?.content !== changed || drawn === undefined) return;
      drawShape(view, env, drawn.item);
      drawLabel(view, env, drawn.item);
    });
    view.custom = { renderer, model, progress, selected, dragging, content };
  }
  if (view.custom?.content === undefined && view.boxed !== undefined) {
    view.box?.replaceChildren();
    view.boxed = undefined;
  }
  old?.content?.dispose?.();
}

/** The content the application draws the bar with, `undefined` for the chart's own bar. */
function shownContent(view: BarView): CustomContent | undefined {
  const content = view.custom?.content;
  return content?.empty === true ? undefined : content;
}

/**
 * Draws a bar with the application's content: a hit area, for the pointer and the focus ring,
 * since the content takes no pointer; the content, in a box the size of the bar; and over it the
 * border, which shows the states of the bar.
 */
function drawContent(view: BarView, env: BarEnv, bar: BarGeometry, content: CustomContent): void {
  const { x, y, width, height } = bar;
  vacate(view, PROGRESS_SLOT);
  const hit = place(view, 'hit', () =>
    createSvg(env.document, 'rect', {
      class: 'gantt__bar-hit',
      fill: 'transparent',
      stroke: 'none',
      'pointer-events': 'all',
    }),
  );
  setRect(hit, bar, width, bar.radius);
  const box = place(view, 'content', () => {
    view.box = createHtml(env.document, 'div', { class: 'gantt__bar-box' });
    return createSvg(
      env.document,
      'foreignObject',
      { class: partClass(env.classNames, 'barContent') },
      view.box,
    );
  });
  // A node the new content shares with the old (a framework's host) stays where it is: taking it
  // out and putting it back loses the focus in it.
  if (view.boxed !== content && view.box !== undefined) {
    if (view.box.firstChild !== content.node || view.box.childNodes.length !== 1) {
      view.box.replaceChildren(content.node);
    }
    view.boxed = content;
  }
  setAttrs(box, { x, y, width, height });
  setRadius(box, bar, width);
  drawBorder(view, env, bar);
}

/**
 * Draws the border of a bar. Its stroke is centred on the edge, so it is drawn by a rect of its
 * own, over the other parts: on the track they would cover its inner half. The two attributes keep
 * it unseen where no stylesheet says so, since a rect is filled black by default.
 */
function drawBorder(view: BarView, env: BarEnv, bar: BarGeometry): void {
  const border = place(view, 'border', () =>
    createSvg(env.document, 'rect', {
      class: partClass(env.classNames, 'barBorder'),
      fill: 'none',
      'pointer-events': 'none',
    }),
  );
  setRect(border, bar, bar.width, bar.radius);
}

/**
 * Draws the body of a bar: the application's content (`display.renderBar`), or a rounded track with the expected part and then the done part on it,
 * and the border over them, or a milestone diamond.
 */
function drawShape(view: BarView, env: BarEnv, item: BarItem): void {
  const { bar, expectedWidth } = item;
  const { x, y, width, height } = bar;
  const content = shownContent(view);
  if (content !== undefined) {
    drawContent(view, env, bar, content);
    return;
  }
  if (bar.kind === 'milestone') {
    // A task that became a milestone keeps its group.
    vacate(view, EXPECTED_SLOT);
    vacate(view, PROGRESS_SLOT);
    vacate(view, BORDER_SLOT);
    const diamond = place(view, 'milestone', () =>
      createSvg(env.document, 'polygon', { class: partClass(env.classNames, 'barMilestone') }),
    );
    const middle = x + width / 2;
    const center = y + height / 2;
    setAttrs(diamond, {
      points: `${middle},${y} ${x + width},${center} ${middle},${y + height} ${x},${center}`,
    });
    return;
  }
  const track = place(view, 'track', () =>
    createSvg(env.document, 'rect', { class: partClass(env.classNames, 'barTrack') }),
  );
  setRect(track, bar, width, bar.radius);
  // Under the done part: what shows past it is what is late.
  if (expectedWidth > 0) {
    const rect = place(view, 'expected', () =>
      createSvg(env.document, 'rect', { class: partClass(env.classNames, 'barExpected') }),
    );
    setRect(rect, bar, expectedWidth, Math.min(bar.radius, expectedWidth / 2));
    setRest(rect, width - expectedWidth);
  } else {
    vacate(view, EXPECTED_SLOT);
  }
  const progress = place(view, 'progress', () =>
    createSvg(env.document, 'rect', { class: partClass(env.classNames, 'barProgress') }),
  );
  setRect(progress, bar, bar.progressWidth, Math.min(bar.radius, bar.progressWidth / 2));
  setRest(progress, width - bar.progressWidth);
  drawBorder(view, env, bar);
}

/**
 * Places one rect of a bar. The radius of the layout goes to the attributes and to a custom
 * property (there that of the whole bar, also for a part of it), with the largest radius the rect
 * can take: the stylesheet reads both, so that
 * `--gantt-bar-radius` can replace the radius and is kept in bounds as `layout.barRadius` is.
 */
function setRect(rect: SVGElement, bar: BarGeometry, width: number, radius: number): void {
  const { x, y, height } = bar;
  setAttrs(rect, { x, y, width, height, rx: radius, ry: radius });
  setRadius(rect, bar, width);
}

/** Tells the stylesheet the radius of a bar and the largest one a part of this width can take. */
function setRadius(part: SVGElement, bar: BarGeometry, width: number): void {
  setCssVar(part, '--gantt-bar-layout-radius', px(bar.radius));
  setCssVar(part, '--gantt-bar-max-radius', px(Math.max(Math.min(width, bar.height) / 2, 0)));
}

/** How much of the bar is past one of its parts: the stylesheet cuts the part to the bar with it. */
function setRest(rect: SVGElement, rest: number): void {
  setCssVar(rect, '--gantt-bar-rest', px(Math.max(rest, 0)));
}

/** Whether `parent` shows one element, give or take the white space around it. */
function isOneElement(parent: Element | undefined): boolean {
  return (
    parent?.childElementCount === 1 &&
    Array.from(parent.childNodes).every(
      // 3 is a text node.
      (node) => node.nodeType !== 3 || node.textContent?.trim() === '',
    )
  );
}

/** Empties the label's slot. */
function removeLabel(view: BarView, env: BarEnv): void {
  env.meter.unwatch(view);
  vacate(view, LABEL_SLOT);
}

/**
 * Puts a label's content in its bar and places it by its width. A custom node whose width decides
 * something (any placement but `'inside'`) is left with the meter.
 *
 * A label that goes inside a bar with the application's content (`display.renderBar`) gives way to
 * it: a plain text is not drawn, and a node, which has to be in the document to be read and to keep
 * what its owner has in it, is there unseen.
 */
function showLabel(view: BarView, env: BarEnv, item: BarItem, content: LabelContent): void {
  const { bar } = item;
  const { barLabel: mode } = env.display;
  const { said } = content;
  // A node that turned out to be a text gives way to it.
  const node = said === undefined ? content.node : undefined;
  const text = said?.text ?? content.text;
  const width = said?.width ?? content.width;
  // A toggle in the bar takes its start: the label is placed in what is left of it.
  const room = labelRoomOf(bar, item.toggle);
  const placement = placeLabel(room, width, mode, env.labelOptions);
  const covered = placement?.inside === true && shownContent(view) !== undefined;
  if (
    placement === undefined ||
    (node === undefined && (text === '' || (covered && content.dispose === undefined)))
  ) {
    removeLabel(view, env);
    return;
  }
  const where = placement.inside ? 'inside' : 'outside';
  const pad = LAYOUT_DEFAULTS.labelPadding;
  const span = Math.max(room.width - 2 * pad, 0);
  let label: SVGElement;
  if (node === undefined) {
    const element = place(view, 'text', () =>
      createSvg(env.document, 'text', { class: partClass(env.classNames, 'barLabel') }),
    );
    // The node that gave way to its text stays in the label that is out of the document, for
    // when it is markup again; any other is of an older content and goes.
    if (content.node === undefined && view.wrapper?.hasChildNodes() === true) {
      view.wrapper.replaceChildren();
    }
    if (element.textContent !== text) element.textContent = text;
    setAttrs(element, {
      x: env.rtl ? 0 : placement.x,
      y: placement.y,
      // In a chart that runs right to left the text starts at zero and the stylesheet turns it
      // back and puts it where it belongs, by its own width (see `--_gantt-label-at`).
      'text-anchor': env.rtl ? null : placement.anchor,
      // Centres the line on `y` without reading the font metrics.
      dy: '0.35em',
      'data-placement': where,
    });
    setCssVar(element, '--_gantt-label-at', env.rtl ? px(placement.x) : undefined);
    setCssVar(
      element,
      '--_gantt-label-k',
      env.rtl ? (placement.anchor === 'middle' ? '0.5' : '1') : undefined,
    );
    label = element;
  } else {
    // HTML inside SVG needs a foreignObject, and an HTML element in it to hold the node (a bare
    // text node does not render everywhere). Inside, the box is the bar's, which clips what does
    // not fit; outside, it is as wide as the node, so that all of it takes the pointer.
    const box = place(view, 'object', () => {
      view.wrapper = createHtml(env.document, 'div', { class: 'gantt__bar-label-content' });
      return createSvg(
        env.document,
        'foreignObject',
        { class: partClass(env.classNames, 'barLabel') },
        view.wrapper,
      );
    });
    // The node a new content shares with the old (a framework's host) stays where it is: taking
    // it out and putting it back loses the focus in it.
    const wrapper = view.wrapper;
    if (
      view.shown !== content &&
      wrapper !== undefined &&
      (wrapper.firstChild !== node || wrapper.childNodes.length !== 1)
    ) {
      wrapper.replaceChildren(node);
    }
    setAttrs(box, {
      x: placement.inside ? room.x + pad : placement.x,
      y: bar.y,
      width: placement.inside ? span : Math.ceil(width) + 2 * pad,
      height: bar.height,
      overflow: placement.inside ? null : 'visible',
      'data-placement': where,
    });
    label = box;
  }
  // A label inside a bar whose start is out of view (`stickyBarLabels`) is told how far and how
  // wide its room is: the stylesheet holds it at the edge by its real width. It moves each
  // element by that element's width, so a node that is not one element stays.
  const hidden =
    placement.inside && (node === undefined || isOneElement(view.wrapper)) ? item.hidden : 0;
  setAttrs(label, { 'data-stuck': hidden > 0, visibility: covered && 'hidden' });
  setCssVar(label, '--gantt-bar-label-shift', hidden > 0 ? px(hidden) : undefined);
  setCssVar(label, '--gantt-bar-label-room', hidden > 0 ? px(span) : undefined);
  // The toggle that is held at the edge of the view lies over the label that scrolls under it: the
  // label is cut at its far edge. `--gantt-bar-label-clip` is that x in the drawing's own
  // coordinates. A text is moved by `translate` (`stickyBarLabels`) and a clip moves with it, so
  // the sheet reckons the cut from the text's own box: from the anchor of the text, which it is
  // told here.
  const cut = placement.inside && item.toggle?.pinned === true;
  setAttrs(label, { 'data-clipped': cut });
  setCssVar(label, '--gantt-bar-label-clip', cut ? px(item.toggle.x + TOGGLE_WIDTH) : undefined);
  setCssVar(label, '--gantt-bar-label-x', cut && node === undefined ? px(placement.x) : undefined);
  view.shown = said === undefined ? content : undefined;
  if (node !== undefined && mode !== 'inside') env.meter.watch(view, content);
  else env.meter.unwatch(view);
}

/** Has the owner of a node that is rendered later say when it is a text, and shows it as one. */
function listenForText(view: BarView, env: BarEnv, content: LabelContent): void {
  const { source } = content;
  if (source === undefined) return;
  const take = (text: string | undefined): void => {
    content.said =
      text === undefined || text.trim() === '' ? undefined : { text, width: env.measure(text) };
  };
  take(
    source((text) => {
      take(text);
      const { drawn } = view;
      if (view.content === content && drawn !== undefined) {
        showLabel(view, env, drawn.item, content);
      }
    }),
  );
}

/** Draws the label: its text or custom node, asked for again when what it is made of changed. */
function drawLabel(view: BarView, env: BarEnv, item: BarItem): void {
  const { model, progress } = item;
  const { barLabel: mode, renderBarLabel: renderer } = env.display;
  if (mode === 'none') {
    removeLabel(view, env);
    return;
  }
  let content = view.content;
  if (content?.model !== model || content.progress !== progress || content.renderer !== renderer) {
    const old = content;
    content = resolveLabel(model, progress, renderer, env.measure, (error) => {
      env.errors.push(error);
    });
    // Until it is read, a node is placed by what was read of the one before.
    if (old?.measured === true && content.node !== undefined) {
      content.width = old.width;
      content.measured = true;
    }
    view.content = content;
    listenForText(view, env, content);
    // The new content comes first, so that it may share its node with the old.
    old?.dispose?.();
  }
  showLabel(view, env, item, content);
}

/**
 * The elements of the custom label a view shows now.
 *
 * @param view - The view.
 * @returns `undefined` when its label is not a custom node.
 */
export function meteredBox(view: BarView): MeteredBox | undefined {
  const box = view.slots[LABEL_SLOT];
  const { wrapper } = view;
  return box !== undefined && box === view.parts.object && wrapper !== undefined
    ? { box, wrapper }
    : undefined;
}

/**
 * Takes the width a custom label was read to be.
 *
 * @param view - The view.
 * @param env - What the layer shares with its views.
 * @param width - Its width in px.
 * @returns The writes that place it anew, `undefined` when it was placed by that width already.
 */
export function labelMeasured(view: BarView, env: BarEnv, width: number): (() => void) | undefined {
  const { content, drawn } = view;
  if (content === undefined || drawn === undefined) return undefined;
  content.measured = true;
  if (content.width === width) return undefined;
  content.width = width;
  return () => {
    showLabel(view, env, drawn.item, content);
  };
}

/** Ends the hold of a view's toggle at the edge, if it has one. */
function release(view: BarView): void {
  view.hold?.stop();
  view.hold = undefined;
}

/**
 * Draws the toggle of a group: a hit area as tall as the bar and a chevron, which points right
 * for a group that is shut and down for one that is open. It has no focus and no name of its own:
 * the bar says `aria-expanded`, and the toggle is for the pointer.
 *
 * It is a small drawing in an HTML element, which the browser can hold at the edge of the view
 * (`createHoldAtEdge`). The `foreignObject` around it covers the whole way the toggle goes, as it
 * clips what is in it, so it takes no pointer: only the hit area does.
 */
function drawToggle(view: BarView, env: BarEnv, item: BarItem): void {
  const { toggle, bar } = item;
  if (toggle === undefined) {
    release(view);
    vacate(view, TOGGLE_SLOT);
    return;
  }
  // A toggle the browser holds is drawn at its home, and moved from there.
  const hold = toggle.reach > 0 ? env.hold : undefined;
  if (!hold || view.hold?.start !== toggle.home || view.hold.reach !== toggle.reach) release(view);
  const group = place(view, 'toggle', () => {
    // Presentation attributes, for a sheet that does not style the toggle: a hit area that is
    // seen by nobody and still takes the pointer, and a chevron that is a line, not a black wedge.
    // The stroke and dashes of the bar (selected, invalid) are not inherited by what is drawn here.
    const hit = createSvg(env.document, 'rect', {
      class: 'gantt__toggle-hit',
      fill: 'transparent',
      width: TOGGLE_WIDTH,
      'pointer-events': 'all',
    });
    const icon = createSvg(env.document, 'path', {
      class: partClass(env.classNames, 'toggleIcon'),
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-dasharray': 'none',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    const drawing = createSvg(env.document, 'svg', { width: TOGGLE_WIDTH }, hit, icon);
    // Inline, as it must hold without our stylesheet: an inline box would stand on a line of text.
    drawing.style.display = 'block';
    const holder = createHtml(env.document, 'div', {}, drawing);
    holder.style.width = px(TOGGLE_WIDTH);
    return createSvg(
      env.document,
      'g',
      {
        class: partClass(env.classNames, 'toggle'),
        'aria-hidden': 'true',
        stroke: 'none',
      },
      createSvg(env.document, 'foreignObject', { 'pointer-events': 'none' }, holder),
    );
  });
  setAttrs(group, {
    'data-open': toggle.open,
    'data-placement': toggle.inside ? 'inside' : 'outside',
  });
  const room = group.firstChild as SVGForeignObjectElement;
  const holder = room.firstChild as HTMLDivElement;
  const drawing = holder.firstChild as SVGSVGElement;
  const [hit, icon] = drawing.children as unknown as [SVGElement, SVGElement];
  if (hold) view.hold ??= hold(holder, toggle.home, toggle.reach);
  const { height } = bar;
  setAttrs(room, {
    x: hold ? toggle.home : toggle.x,
    y: bar.y,
    width: TOGGLE_WIDTH + (hold ? toggle.reach : 0),
    height,
  });
  setAttrs(drawing, { height });
  setAttrs(hit, { height });
  const x = TOGGLE_WIDTH / 2;
  const y = height / 2;
  setAttrs(icon, {
    d: toggle.open
      ? `M${String(x - 4.5)},${String(y - 2.5)}L${String(x)},${String(y + 2.5)}L${String(x + 4.5)},${String(y - 2.5)}`
      : `M${String(x - 2.5)},${String(y - 4.5)}L${String(x + 2.5)},${String(y)}L${String(x - 2.5)},${String(y + 4.5)}`,
  });
}

/** Whether two toggles are drawn the same. */
function sameToggle(a: GroupToggle | undefined, b: GroupToggle | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return (
    a.open === b.open &&
    a.x === b.x &&
    a.inside === b.inside &&
    a.pinned === b.pinned &&
    a.reach === b.reach &&
    a.home === b.home
  );
}

/** Draws the edit handles the task's permissions allow, where `barHandles` puts them. */
function drawHandles(view: BarView, env: BarEnv, item: BarItem, can: TaskPermissions): void {
  const { bar, active } = item;
  const boxes = barHandles(bar, env.handles);
  for (const spec of HANDLES) {
    const box = spec.allowed(can) ? spec.box(boxes) : undefined;
    if (box === undefined) {
      vacate(view, SLOT[spec.part]);
      continue;
    }
    const element = place(view, spec.part, () =>
      createSvg(env.document, 'rect', {
        class: partClass(env.classNames, spec.name),
        ...spec.attrs,
      }),
    );
    setAttrs(element, {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      'data-active': active !== undefined && spec.marks === active,
    });
  }
}

/**
 * The name of a bar that takes the focus: the task described in one line (name, dates, progress and
 * working days). It is made again when the task, its progress or what it is made of changes, and
 * not while the bar is dragged: a screen reader user does not drag, and the dates are those of the
 * model until the change is committed.
 */
function nameOf(view: BarView, item: BarItem, env: BarEnv): string {
  const last = view.name;
  const live = (item.flags & (BAR_FLAGS.dragging | BAR_FLAGS.resizing)) !== 0;
  if (
    last !== undefined &&
    (live ||
      (last.model === item.model &&
        last.progress === item.progress &&
        last.expected === item.expected &&
        last.epoch === env.epoch))
  ) {
    return last.text;
  }
  const task = env.getTask(item.bar.id);
  const text =
    task === undefined
      ? String(item.bar.id)
      : taskSummary(task, env.locale, env.strings, item.progress, undefined, item.expected);
  const { model, progress, expected } = item;
  view.name = { model, progress, expected, epoch: env.epoch, text };
  return text;
}

/**
 * Brings a bar's view in line with its item: attributes go
 * through `setAttrs`, so only what changed is written, and nothing at all when the item is the
 * one drawn last. Reads no layout.
 *
 * @param view - The view.
 * @param item - What to draw.
 * @param env - What the layer shares with its views.
 */
export function updateBarView(view: BarView, item: BarItem, env: BarEnv): void {
  const { bar, model, flags } = item;
  const last = view.drawn;
  if (
    last?.epoch === env.epoch &&
    last.item.model === model &&
    last.item.progress === item.progress &&
    last.item.flags === flags &&
    last.item.active === item.active &&
    last.item.group === item.group &&
    last.item.expected === item.expected &&
    last.item.expectedWidth === item.expectedWidth &&
    last.item.hidden === item.hidden &&
    sameToggle(last.item.toggle, item.toggle) &&
    sameBar(last.item.bar, bar)
  ) {
    return;
  }
  const { task } = model;
  const can = resolvePermissions(model, env.editing);
  const { barFocus, clickSelects } = env.display;
  setAttrs(view.node, {
    class: partClass(env.classNames, 'bar', task.className),
    'data-task-id': String(bar.id),
    'data-type': model.type,
    'data-group': item.group,
    'data-selected': (flags & BAR_FLAGS.selected) !== 0,
    'data-hovered': (flags & BAR_FLAGS.hovered) !== 0,
    'data-dragging': (flags & BAR_FLAGS.dragging) !== 0,
    'data-resizing': (flags & BAR_FLAGS.resizing) !== 0,
    'data-locked': task.locked === true,
    'data-movable': can.move,
    'data-widened': bar.widened,
    'data-readonly': !(can.move || can.resize || can.progress),
    'data-invalid': !model.valid,
    'data-conflict': (flags & BAR_FLAGS.conflict) !== 0,
    // Only where bars take the focus: a bar has to have a name then, and is a toggle only where a
    // click on it selects.
    tabindex: barFocus && ((flags & BAR_FLAGS.tabStop) !== 0 ? 0 : -1),
    role: barFocus && 'button',
    'aria-label': barFocus && nameOf(view, item, env),
    'aria-pressed': barFocus && clickSelects && String((flags & BAR_FLAGS.selected) !== 0),
    // A group says whether it is open, which a screen reader reads with the name; the same keys
    // that open it need the bar to take the focus.
    'aria-expanded': barFocus && item.toggle !== undefined && String(item.toggle.open),
  });
  setCssVar(
    view.node,
    '--gantt-bar-color',
    typeof task.color === 'string' ? task.color : undefined,
  );
  setCssVar(
    view.node,
    '--gantt-bar-progress-color',
    typeof task.progressColor === 'string' ? task.progressColor : undefined,
  );
  askContent(view, env, item);
  drawShape(view, env, item);
  drawLabel(view, env, item);
  drawToggle(view, env, item);
  drawHandles(view, env, item, can);
  view.drawn = { item, epoch: env.epoch };
}
