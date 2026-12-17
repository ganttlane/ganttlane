import {
  barHandles,
  type ConnectResult,
  type GanttCore,
  type HandleRect,
  linkAnchors,
  type LinkRecord,
  type LinkType,
  resolvePermissions,
  routeLink,
  type ScrollToTaskOptions,
  type TaskId,
  toDate,
} from '@ganttlane/core';

import type { Announcer } from './announce';
import type { ResolvedDisplay } from './display';
import { inlineKey, intersectRects, listen, placePopover, viewportRect } from './dom-utils';
import { letterOf } from './history-keys';
import {
  createHtml,
  createSvg,
  type GanttClassNames,
  partClass,
  px,
  setAttr,
  setAttrs,
  setCssVars,
  taskIdIn,
} from './shared';
import { formatDate } from './shared/task-summary';
import type { GanttStrings } from './strings';

/** What the parts of a bar need from a core. Every `GanttCore` has it. */
export type BarPartsCore = Pick<
  GanttCore,
  | 'getSnapshot'
  | 'getTask'
  | 'send'
  | 'focusTask'
  | 'scrollToTask'
  | 'getLayoutMetrics'
  | 'nudge'
  | 'canConnect'
  | 'connect'
>;

/** Options of {@link mountBarParts}. */
export interface BarPartsOptions {
  /** The chart's core. */
  readonly core: BarPartsCore;
  /** `div.gantt__scroller`, which holds the bars. */
  readonly scroller: HTMLElement;
  /** `svg.gantt__body`, which holds the parts. */
  readonly body: SVGElement;
  /** The overlay group: the parts go before it, what a new link shows goes in it. */
  readonly overlay: SVGElement;
  /** `div.gantt__layer`, which holds the label of a new link. */
  readonly layer: HTMLElement;
  /** Owns the listeners (the instance's `AbortController`). */
  readonly signal: AbortSignal;
  /** Whether bars take the focus now (`keyboard.barFocus`). */
  readonly enabled: () => boolean;
  /** Whether the keys edit now (`keyboard.edit`). */
  readonly edit: () => boolean;
  /** The chart's display options now. */
  readonly display: () => ResolvedDisplay;
  /** The chart's strings now. */
  readonly strings: () => GanttStrings;
  /** Says what became of a change. */
  readonly announcer: Announcer;
  /** Moves the focus back to the bar of a task, and scrolls to it. */
  readonly focusBar: (id: TaskId) => void;
  /** Changes a task from a key, like the arrows of a bar do. */
  readonly nudge: GanttCore['nudge'];
  /** Closes the tooltip or menu that is open. */
  readonly hidePopover: () => void;
}

/** The parts of the bars of one renderer, see {@link mountBarParts}. */
export interface BarParts {
  /** Enters the parts of a task's bar; `false` when it has none. */
  readonly open: (id: TaskId) => boolean;
  /** Call it after every draw. */
  readonly sync: () => void;
}

type Side = 'start' | 'end';

/** A link being made: from which end, and to which end of which task. */
interface Picking {
  readonly side: Side;
  to: Side;
  target: TaskId | undefined;
  /** `connect` has been asked and has not answered. */
  pending: boolean;
}

/** One part as it should be now. */
interface Part {
  readonly key: string;
  readonly tag: 'rect' | 'circle' | 'path';
  readonly attrs: Readonly<Record<string, string | number | undefined>>;
}

const NEAREST: ScrollToTaskOptions = {
  align: 'nearest',
  alignY: 'nearest',
  behavior: 'instant',
  expand: false,
};

/**
 * Whether a key enters the parts of a bar, or leaves them: F2, or the letter E, which a Mac needs
 * no Fn for.
 */
export const isPartsKey = (event: KeyboardEvent): boolean =>
  !event.repeat &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.altKey &&
  (event.key === 'F2' || letterOf(event) === 'e');

const typeOf = (side: Side, to: Side): LinkType =>
  `${side === 'end' ? 'F' : 'S'}${to === 'end' ? 'F' : 'S'}`;

const sideOf = (letter: string | undefined): Side => (letter === 'F' ? 'end' : 'start');

/** A knob over a handle: the same box; its corners are the theme's (`--gantt-handle-radius`). */
const boxAttrs = (box: HandleRect): Record<string, number> => ({
  x: box.x,
  y: box.y,
  width: box.width,
  height: box.height,
});

/**
 * The parts of a focused bar (F2, with `keyboard.barFocus`): its start and end and its progress as
 * sliders, the two places a new link starts from, and the links of the task, each a node that takes
 * the focus. The nodes are in a group of their own beside the bars (the children of a button are
 * not read), made when the parts are entered and removed when they are left.
 *
 * - **Where the focus is.** Tab walks the parts and leaves them past the first and the last; F2
 *   and Escape go back to the bar. The parts close when the focus leaves them, but not for a menu
 *   of one of them and not when the window loses the focus, and on a press of a pointer elsewhere.
 *   The task stays the focused task while they have the focus.
 * - **Edits.** A slider is one `nudge` per key, so the permissions, the hooks, the propagation, the
 *   history and the announcement are those of the arrows on the bar. A new link is `connect`, which
 *   refuses what a link drawn with the pointer refuses.
 * - **Pointer.** The nodes take no pointer events: the handles under them work as before. A click a
 *   screen reader sends to a node does what Enter does.
 *
 * The listeners are added when the parts are first entered.
 *
 * @param options - See {@link BarPartsOptions}.
 * @returns What the renderer calls.
 */
export function mountBarParts(options: BarPartsOptions): BarParts {
  const { core, scroller, body, overlay, layer, signal, announcer, strings, display } = options;
  const classNames = (): GanttClassNames => display().classNames;
  const document = scroller.ownerDocument;
  const taskId = taskIdIn(core);
  const root = scroller.parentElement ?? scroller;
  let group: SVGElement | undefined;
  let id: TaskId | undefined;
  let picking: Picking | undefined;
  /** The link whose removal was asked for: it is said once it is gone. */
  let removing: string | undefined;
  let armed = false;
  /** Whether the parts have had the focus: before that it is still on the bar. */
  let entered = false;
  /** Whether nodes are being moved or removed: a `focusout` of theirs means nothing. */
  let drawing = false;
  let line: SVGElement | undefined;
  let ring: SVGElement | undefined;
  let label: HTMLElement | undefined;
  const nodes = new Map<string, SVGElement>();

  const activeElement = (): Element | null =>
    (scroller.getRootNode() as Partial<DocumentOrShadowRoot>).activeElement ?? null;
  const locale = (): string => core.getSnapshot().header.locale;
  const nameOf = (task: TaskId): string => {
    const name = core.getTask(task)?.name;
    return name === undefined || name === '' ? String(task) : name;
  };
  /** The bar of a task, when it is in the document. */
  const barOf = (task: TaskId): SVGElement | undefined =>
    [...scroller.querySelectorAll<SVGElement>('.gantt__bar')].find(
      (bar) => bar.getAttribute('data-task-id') === String(task),
    );
  const inPopover = (node: Node): boolean =>
    root.contains(node) && !!(node as Partial<Element>).closest?.('.gantt__popover');

  /** The focus goes to the bar of a task, else to the bar that can be tabbed to, else the chart. */
  const give = (task: TaskId): void => {
    const to =
      barOf(task) ?? scroller.querySelector<SVGElement>('.gantt__bar[tabindex="0"]') ?? scroller;
    to.focus({ preventScroll: true });
  };

  const clearPicking = (): void => {
    picking = undefined;
    line?.remove();
    ring?.remove();
    label?.remove();
    line = ring = label = undefined;
  };

  const unmark = (): void => {
    for (const bar of scroller.querySelectorAll('.gantt__bar[data-parts]')) {
      bar.removeAttribute('data-parts');
    }
  };

  /** Leaves the parts. The focus is not moved: who calls has said where it goes. */
  const close = (): void => {
    const gone = group;
    group = undefined;
    id = undefined;
    removing = undefined;
    clearPicking();
    unmark();
    gone?.remove();
    nodes.clear();
  };
  signal.addEventListener('abort', close);

  /** Leaves the parts for the bar. */
  const back = (): void => {
    const task = id;
    if (task === undefined) return;
    drawing = true;
    options.focusBar(task);
    drawing = false;
    close();
  };

  // ---- what the parts are ----

  const sliders = (task: TaskId): Part[] => {
    const snapshot = core.getSnapshot();
    const bar = snapshot.layout.getBarRect(task);
    const record = core.getTask(task);
    if (bar === undefined || record?.start === undefined || record.end === undefined) return [];
    const can = resolvePermissions(
      snapshot.state.derived.model.taskById.get(task),
      snapshot.editing,
    );
    // A bar drawn wider than it is (the minimum width) has no pointer handles; a key works on it.
    const boxes = barHandles({ ...bar, widened: false }, snapshot.handles);
    const words = strings();
    const minutes = (date: Date): number => Math.round(date.getTime() / 60_000);
    const { range } = snapshot.timeline;
    const from = minutes(toDate(range.start));
    const until = minutes(toDate(range.end));
    const start = minutes(record.start);
    const end = minutes(record.end);
    const slider = (
      key: string,
      box: HandleRect,
      name: string,
      [min, now, max]: readonly [number, number, number],
      text: string,
    ): Part => ({
      key,
      tag: 'rect',
      attrs: {
        ...boxAttrs(box),
        role: 'slider',
        'aria-label': name,
        'aria-valuemin': Math.min(min, now),
        'aria-valuenow': now,
        'aria-valuemax': Math.max(max, now),
        'aria-valuetext': text,
      },
    });
    const date = (value: Date): string => formatDate(value, record.precision, locale());
    const out: Part[] = [];
    const { grips } = boxes;
    if (can.resize && grips.resizeStart && grips.resizeEnd) {
      out.push(
        slider(
          'start',
          grips.resizeStart,
          words.startHandle,
          [from, start, end],
          date(record.start),
        ),
        slider('end', grips.resizeEnd, words.endHandle, [start, end, until], date(record.end)),
      );
    }
    if (can.progress && grips.progress) {
      const percent = Math.round(record.progress);
      out.push(
        slider(
          'progress',
          grips.progress,
          words.progressHandle,
          [0, percent, 100],
          words.progress(percent, locale()),
        ),
      );
    }
    return out;
  };

  /** The two places a new link starts from, the one of `defaultLinkType` first. */
  const starts = (task: TaskId): Part[] => {
    const snapshot = core.getSnapshot();
    const bar = snapshot.layout.getBarRect(task);
    const model = snapshot.state.derived.model;
    const can = resolvePermissions(model.taskById.get(task), snapshot.editing);
    if (bar === undefined || !can.link) return [];
    const boxes = barHandles(bar, snapshot.handles);
    const first = sideOf(model.options.defaultLinkType[0]);
    const words = strings();
    return [first, first === 'end' ? ('start' as const) : ('end' as const)].map((side) => ({
      key: `new:${side}`,
      tag: 'rect',
      attrs: {
        ...boxAttrs(side === 'end' ? boxes.linkEnd : boxes.linkStart),
        role: 'button',
        'aria-label': side === 'end' ? words.linkFromEnd : words.linkFromStart,
      },
    }));
  };

  /** Whether the user may remove a link here, as the link menu asks. */
  const removable = (link: LinkRecord): boolean =>
    link.editable &&
    core.getSnapshot().editing.links &&
    typeof display().linkMenu.onRemove === 'function';

  const links = (task: TaskId): Part[] => {
    const snapshot = core.getSnapshot();
    const { graph } = snapshot.state.derived;
    const { rowHeight, barHeight } = core.getLayoutMetrics();
    const options = {
      curveRadius: display().linkCurveRadius,
      rowGap: Math.max(rowHeight - barHeight, 0),
    };
    const out: Part[] = [];
    for (const link of [...graph.predecessorsOf(task), ...graph.successorsOf(task)]) {
      const source = snapshot.layout.getBarRect(link.source);
      const target = snapshot.layout.getBarRect(link.target);
      if (source === undefined || target === undefined) continue;
      const route = routeLink({ type: link.type, source, target, options });
      const menu = typeof display().linkMenu.render === 'function' || removable(link);
      out.push({
        key: `link:${link.id}`,
        tag: 'path',
        attrs: {
          d: route.d + route.arrow,
          role: 'button',
          'aria-haspopup': menu ? 'menu' : undefined,
          'aria-label': strings().linkName(
            nameOf(link.source),
            nameOf(link.target),
            link.type,
            locale(),
          ),
        },
      });
    }
    return out;
  };

  const partsOf = (task: TaskId): Part[] => [
    ...(options.edit() ? [...sliders(task), ...starts(task)] : []),
    ...links(task),
  ];

  /** Whether F2 does anything on the bar of a task: cheaper than `partsOf`, and asked every draw. */
  const has = (task: TaskId): boolean => {
    const snapshot = core.getSnapshot();
    const { graph, model } = snapshot.state.derived;
    if (graph.predecessorsOf(task).length > 0 || graph.successorsOf(task).length > 0) return true;
    const can = resolvePermissions(model.taskById.get(task), snapshot.editing);
    return options.edit() && (can.resize || can.progress || can.link);
  };

  // ---- drawing ----

  /** Puts the nodes in the group, in the order of `parts`, the focus kept where it was. */
  const place = (parts: readonly Part[]): void => {
    const held = activeElement();
    const at = held === null ? -1 : [...(group?.children ?? [])].indexOf(held);
    const wanted = new Set(parts.map((part) => part.key));
    drawing = true;
    for (const [key, node] of nodes) {
      if (wanted.has(key)) continue;
      node.remove();
      nodes.delete(key);
      const link = key.startsWith('link:') ? key.slice(5) : undefined;
      if (link !== undefined && !core.getSnapshot().state.derived.graph.linkById.has(link)) {
        if (node === held || link === removing) announcer.say(strings().linkRemoved);
        if (link === removing) removing = undefined;
      }
    }
    let previous: Element | null = null;
    for (const part of parts) {
      let node = nodes.get(part.key);
      if (node === undefined) {
        node = createSvg(document, part.tag, {
          class: partClass(classNames(), 'part'),
          'data-part': part.key.split(':')[0],
          'data-key': part.key,
          tabindex: 0,
        });
        nodes.set(part.key, node);
      }
      setAttrs(node, part.attrs);
      const next: ChildNode | null = previous ? previous.nextSibling : (group?.firstChild ?? null);
      if (node !== next) group?.insertBefore(node, next);
      previous = node;
    }
    // A node that was moved or removed had the focus: it goes to the same node, else its place.
    if (at >= 0 && activeElement() !== held) {
      const items = [...(group?.children ?? [])] as SVGElement[];
      const to = held?.isConnected ? (held as SVGElement) : items[Math.min(at, items.length - 1)];
      to?.focus({ preventScroll: true });
    }
    drawing = false;
  };

  const words = (): string | undefined => {
    if (picking?.target === undefined || id === undefined) return undefined;
    const type = typeOf(picking.side, picking.to);
    const reason = core.canConnect({ source: id, target: picking.target, type });
    const name = nameOf(picking.target);
    if (reason === 'busy') return undefined;
    return reason === undefined
      ? strings().linkTarget(name, type, locale())
      : strings().linkRefused(name, reason, locale());
  };

  const say = (): void => {
    const text = words();
    if (text !== undefined) announcer.say(text);
  };

  /** The line, the ring around the target and the words of a link being made. */
  const drawPicking = (): void => {
    const snapshot = core.getSnapshot();
    const source = id === undefined ? undefined : snapshot.layout.getBarRect(id);
    const target =
      picking?.target === undefined ? undefined : snapshot.layout.getBarRect(picking.target);
    if (
      id === undefined ||
      picking?.target === undefined ||
      source === undefined ||
      target === undefined
    ) {
      line?.remove();
      ring?.remove();
      label?.remove();
      line = ring = label = undefined;
      return;
    }
    const boxes = barHandles(source, snapshot.handles);
    const handle = picking.side === 'start' ? boxes.linkStart : boxes.linkEnd;
    const type = typeOf(picking.side, picking.to);
    const reason = core.canConnect({ source: id, target: picking.target, type });
    const x = linkAnchors(type).target === 'start' ? target.x : target.x + target.width;
    line ??= overlay.appendChild(
      createSvg(document, 'path', { class: partClass(classNames(), 'linkPreview') }),
    );
    ring ??= overlay.appendChild(
      createSvg(document, 'rect', { class: partClass(classNames(), 'linkTarget') }),
    );
    setAttrs(line, {
      d: `M${String(handle.x + handle.width / 2)} ${String(handle.y + handle.height / 2)}L${String(x)} ${String(target.y + target.height / 2)}`,
      'data-valid': reason === undefined,
    });
    setAttrs(ring, {
      x: target.x - 3,
      y: target.y - 3,
      width: target.width + 6,
      height: target.height + 6,
      rx: target.radius + 3,
      'data-refused': reason !== undefined,
    });
    const text = words();
    if (text === undefined) return;
    if (label === undefined) {
      label = createHtml(document, 'div', {
        class: `${partClass(classNames(), 'popover')} ${partClass(classNames(), 'linkLabel')}`,
        'aria-hidden': 'true',
      });
      layer.append(label);
    }
    label.textContent = text;
    const origin = layer.getBoundingClientRect();
    const at = placePopover({
      anchor: ring.getBoundingClientRect(),
      size: label.getBoundingClientRect(),
      bounds: intersectRects(origin, viewportRect(document)) ?? origin,
      side: 'bottom',
    });
    setCssVars(label, {
      '--gantt-popover-x': px(at.x - origin.x),
      '--gantt-popover-y': px(at.y - origin.y),
    });
  };

  const sync = (): void => {
    const enabled = options.enabled();
    // The bar that can be tabbed to says which key enters its parts. Written only where it changes:
    // this runs on every draw, and a scroll that moves no bar writes nothing.
    const stop = enabled ? scroller.querySelector('.gantt__bar[tabindex="0"]') : null;
    const task = taskId(stop?.getAttribute('data-task-id') ?? '');
    const named = task !== undefined && has(task) ? stop : null;
    for (const bar of scroller.querySelectorAll('.gantt__bar[aria-keyshortcuts]')) {
      if (bar !== named) bar.removeAttribute('aria-keyshortcuts');
    }
    if (named?.hasAttribute('aria-keyshortcuts') === false) {
      named.setAttribute('aria-keyshortcuts', 'F2 E');
    }
    if (group === undefined || id === undefined) return;
    const { focusedTask, layout } = core.getSnapshot();
    const active = activeElement();
    const inside = active !== null && group.contains(active);
    const parts = enabled && layout.getBarRect(id) !== undefined ? partsOf(id) : [];
    if (parts.length === 0 || focusedTask !== id) {
      // Gone, collapsed, switched off, or the focus was sent to another task.
      const to = focusedTask ?? id;
      drawing = true;
      if (inside) {
        if (focusedTask === undefined) scroller.focus({ preventScroll: true });
        else give(to);
      }
      drawing = false;
      close();
      return;
    }
    // Something else took the focus without a word (a menu that closed on its own).
    const elsewhere = !inside && active !== null && active !== document.body && !inPopover(active);
    if (entered && elsewhere && document.hasFocus()) {
      close();
      return;
    }
    unmark();
    barOf(id)?.setAttribute('data-parts', '');
    setAttr(group, 'aria-label', strings().partsLabel(nameOf(id), locale()));
    place(parts);
    if (picking?.target !== undefined && layout.getBarRect(picking.target) === undefined) {
      picking.target = undefined;
    }
    drawPicking();
  };

  // ---- input ----

  /** The tasks a link can be pointed at: those with a bar in a row, the source left out. */
  const targets = (): TaskId[] => {
    const { layout } = core.getSnapshot();
    const out: TaskId[] = [];
    for (let index = 0; index < layout.rows.rows.length; index++) {
      const bar = layout.barAt(index);
      if (bar !== undefined && bar.id !== id) out.push(bar.id);
    }
    return out;
  };

  const aim = (key: string): void => {
    if (picking === undefined || id === undefined) return;
    const { rows } = core.getSnapshot().layout;
    const list = targets();
    const own = rows.rowOf(id)?.index ?? 0;
    const at = picking.target === undefined ? -1 : list.indexOf(picking.target);
    const { viewportHeight, headerHeight, rowHeight } = core.getLayoutMetrics();
    const page = Math.max(Math.floor((viewportHeight - headerHeight) / rowHeight) - 1, 1);
    const down = key === 'ArrowDown' || key === 'PageDown';
    const step = (key.startsWith('Page') ? page : 1) * (down ? 1 : -1);
    /** The first target below the source; from nowhere, Down starts there and Up just above. */
    const below = list.findIndex((task) => (rows.rowOf(task)?.index ?? 0) > own);
    const under = below < 0 ? list.length : below;
    const next =
      key === 'Home'
        ? 0
        : key === 'End'
          ? list.length - 1
          : at < 0
            ? under + (down ? step - 1 : step)
            : at + step;
    const target = list[Math.max(0, Math.min(list.length - 1, next))];
    if (target === undefined) return;
    picking.target = target;
    core.scrollToTask(target, NEAREST);
    say();
  };

  const create = (): void => {
    const current = picking;
    const source = id;
    if (current?.target === undefined || source === undefined || current.pending) return;
    const { target, side, to } = current;
    const type = typeOf(side, to);
    current.pending = true;
    const answered = (result: ConnectResult): void => {
      current.pending = false;
      const text = strings();
      if (result.status === 'created') {
        if (picking === current) {
          clearPicking();
          core.scrollToTask(source, NEAREST);
        }
        announcer.say(text.linkCreated(nameOf(source), nameOf(target), type, locale()));
      } else if (result.status === 'refused') {
        announcer.say(text.linkRefused(nameOf(target), result.reason, locale()));
      } else if (result.status === 'rejected' || result.status === 'cancelled') {
        announcer.say(text.linkFailed(nameOf(target), locale()));
      }
      sync();
      // A key press has nobody to return a hook's error to: it goes where a drag's would.
      if (result.status === 'cancelled' && result.reason === 'error') {
        const { error } = result;
        void Promise.reject(
          error instanceof Error ? error : new AggregateError([error], 'a before-hook threw'),
        );
      }
    };
    void core.connect({ source, target, type }).then(answered);
  };

  const cancel = (): void => {
    clearPicking();
    announcer.say(strings().linkCancelled);
    if (id !== undefined) core.scrollToTask(id, NEAREST);
  };

  /** A key of a link being made. `false` leaves it to the keys of the parts. */
  const pickKey = (event: KeyboardEvent): boolean => {
    if (picking === undefined) return false;
    const key = inlineKey(event.key, core.getSnapshot().timeline.scale.direction);
    if (key === 'Tab') {
      cancel();
      return false;
    }
    if (isPartsKey(event)) return false;
    if (key === 'Escape') cancel();
    else if (key === 'Enter' || key === ' ') {
      if (!event.repeat) create();
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      picking.to = key === 'ArrowLeft' ? 'start' : 'end';
      say();
    } else if (/^(Arrow|Page|Home$|End$)/.test(key)) aim(key);
    else return false;
    drawPicking();
    return true;
  };

  /** What Enter, Space and a click do on a part. */
  const press = (node: Element, event: Event): void => {
    const key = node.getAttribute('data-key') ?? '';
    if (key.startsWith('new:')) {
      const type = core.getSnapshot().state.derived.model.options.defaultLinkType;
      options.hidePopover();
      clearPicking();
      picking = {
        side: key === 'new:end' ? 'end' : 'start',
        to: sideOf(type[1]),
        target: undefined,
        pending: false,
      };
      announcer.say(strings().linkStarted);
    } else if (key.startsWith('link:')) {
      core.send({ type: 'click', target: { kind: 'link', id: key.slice(5) }, event });
    }
  };

  const keydown = (event: KeyboardEvent, node: Element): void => {
    const task = id;
    if (task === undefined || event.ctrlKey || event.metaKey || event.altKey) return;
    const snapshot = core.getSnapshot();
    // The arrows point the way they are drawn: the left one is "later" in a chart that runs
    // right to left.
    const key = inlineKey(event.key, snapshot.timeline.scale.direction);
    if (snapshot.feedback.phase !== 'idle') return;
    const stop = (): void => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (pickKey(event)) {
      stop();
      return;
    }
    if (key === 'Escape') {
      // One layer a press: an open tooltip or menu closes first (the popover layer hears it).
      if (layer.querySelector('.gantt__popover')) return;
      stop();
      back();
      return;
    }
    if (isPartsKey(event)) {
      stop();
      back();
      return;
    }
    const part = node.getAttribute('data-part');
    if (part === 'start' || part === 'end' || part === 'progress') {
      const limit = part === 'progress' && (key === 'Home' || key === 'End');
      const direction =
        key === 'ArrowLeft' || key === 'ArrowDown' || key === 'Home'
          ? -1
          : key === 'ArrowRight' || key === 'ArrowUp' || key === 'End'
            ? 1
            : undefined;
      // The keys of a slider scroll nothing, also those that have no meaning for a date.
      if (direction === undefined && !key.startsWith('Page')) return;
      stop();
      if (direction === undefined || ((key === 'Home' || key === 'End') && !limit)) return;
      const gesture =
        part === 'progress' ? 'progress' : part === 'start' ? 'resize-start' : 'resize-end';
      void options.nudge(task, gesture, direction, limit ? { toLimit: true } : undefined);
    } else if (key === 'Enter' || key === ' ') {
      stop();
      if (!event.repeat) press(node, event);
    } else if (part === 'link' && (key === 'Delete' || key === 'Backspace') && options.edit()) {
      const link = core
        .getSnapshot()
        .state.derived.graph.linkById.get(node.getAttribute('data-key')?.slice(5) ?? '');
      if (link && removable(link)) {
        stop();
        removing = link.id;
        display().linkMenu.onRemove?.(link);
      }
    }
  };

  const arm = (): void => {
    armed = true;
    const own = { signal };
    const partOf = (node: EventTarget | null): Element | null =>
      group?.contains(node as Node | null) === true ? (node as Element) : null;
    listen(
      body,
      'keydown',
      (event) => {
        const node = partOf(event.target);
        if (node !== null) keydown(event, node);
      },
      own,
    );
    // A screen reader's activation arrives as a click.
    listen(
      body,
      'click',
      (event) => {
        const node = partOf(event.target);
        if (node !== null) {
          press(node, event);
          drawPicking();
        }
      },
      own,
    );
    listen(
      root,
      'focusout',
      (event) => {
        if (group === undefined || drawing || !document.hasFocus()) return;
        const next = event.relatedTarget as Element | null;
        // A menu that goes away has no next: the draw looks at where the focus went.
        if (next === null && !group.contains(event.target as Node)) return;
        if (next !== null && (group.contains(next) || inPopover(next))) return;
        const task = id;
        close();
        if (!next?.closest('.gantt__bar,[data-row]') && core.getSnapshot().focusedTask === task) {
          core.focusTask(undefined);
        }
      },
      own,
    );
    listen(
      document,
      'pointerdown',
      (event) => {
        if (group === undefined) return;
        const target = (event.composedPath()[0] ?? event.target) as Element;
        if (group.contains(target) || inPopover(target)) return;
        const task = id;
        drawing = true;
        close();
        drawing = false;
        const bar = root.contains(target) && target.closest('.gantt__bar,[data-row]');
        if (!bar && core.getSnapshot().focusedTask === task) core.focusTask(undefined);
      },
      { signal, capture: true },
    );
  };

  return {
    open(task): boolean {
      close();
      if (!options.enabled() || !has(task)) return false;
      if (!armed) arm();
      id = task;
      entered = false;
      group = createSvg(document, 'g', {
        class: 'gantt__parts',
        role: 'group',
        'data-task-id': String(task),
      });
      body.insertBefore(group, overlay);
      sync();
      const first = (group as SVGElement | undefined)?.firstElementChild as SVGElement | undefined;
      first?.focus({ preventScroll: true });
      entered = true;
      return first !== undefined;
    },
    sync,
  };
}
