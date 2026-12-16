import type {
  CalendarDay,
  DayKey,
  GanttSnapshot,
  LinkRecord,
  TaskId,
  TaskRecord,
} from '@ganttlane/core';
import { fromDayKey, resolvePermissions, toDayKey } from '@ganttlane/core';

import {
  intersectRects,
  listen,
  placePopover,
  pointRect,
  type Rect,
  showsNothing,
  type Side,
  type Size,
  viewportRect,
} from '../../dom-utils';
import {
  createHtml,
  disposableOf,
  expectedProgressOf,
  partClass,
  previewOf,
  px,
  setAttr,
  setCssVars,
  taskIdIn,
} from '../../shared';
import type { LayerContext, LayerSlots, RendererLayer } from '../types';
import { fillContent, isEmptyContent } from './content';
import { type MenuRequest, mountContextTriggers } from './context-triggers';
import { MENU_ITEMS, menuKey } from './menu-keys';
import { defaultTaskContent } from './task-content';
import type {
  ContextMenuContext,
  LinkMenuContext,
  TaskTooltipContext,
  TooltipAction,
  TooltipApi,
  TooltipContent,
} from './types';

type Kind = 'task' | 'link' | 'day' | 'context';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** What to show and where; {@link Shown} adds what is measured when it is shown. */
interface Request {
  readonly kind: Kind;
  /** Rendered into the popover; empty content shows nothing. */
  readonly content: TooltipContent | null | undefined;
  /** Handed to the actions' `onSelect`. */
  readonly context: unknown;
  readonly menu: boolean;
  /** A menu asked for with a pointer or a finger, not with a key. */
  readonly pointed?: boolean;
  /** Opened by a click: hover logic leaves it alone and an outside press closes it. */
  readonly sticky: boolean;
  readonly side: Side;
  /** The anchor in page coordinates; called again whenever the popover is placed. */
  readonly anchor: (snapshot: GanttSnapshot) => Rect;
  /** The anchor follows the pointer, so every pointer move places the popover again. */
  readonly follow: boolean;
  /** The accessible name of the popover, when its content does not give one. */
  readonly label?: string | undefined;
  /**
   * The task a task tooltip or a context menu is about, and the scroller's page box a tooltip's
   * bar is placed against.
   */
  readonly taskId?: TaskId | undefined;
  readonly origin?: Rect | undefined;
  /**
   * What the popover is made from (the record, the links around it, the locale, the strings, its
   * options, the previewed values of a drag), asked on every update: the list is compared with
   * the one it was made from, and a difference makes the popover again. `undefined` ends it (its
   * task or link is gone, what opened it is switched off).
   */
  readonly watch?: ((snapshot: GanttSnapshot) => readonly unknown[] | undefined) | undefined;
  /** Makes the popover again from the current inputs, in place. */
  readonly again?: (() => void) | undefined;
  /** A tooltip the keyboard focus opened: it closes with the focus, and follows a page scroll. */
  readonly byFocus?: boolean | undefined;
  /** It does not describe its bar: the bar's name already says what it shows. */
  readonly silent?: boolean | undefined;
}

interface Shown extends Request {
  /** What `watch` said when the popover was made. */
  readonly made: readonly unknown[] | undefined;
  readonly el: HTMLDivElement;
  readonly actions: readonly TooltipAction[];
  readonly size: Size;
  /** The layer's box: popover positions are relative to it. */
  readonly layer: Rect;
  /** Where the popover may be: the layer clipped to the viewport. */
  readonly bounds: Rect;
  /** Where the focus was before the first of these popovers opened: Escape gives it back. */
  readonly restore: Element | null;
  /** The bar that shows the task, which the popover describes (`aria-describedby`). */
  readonly at: Element | undefined;
  /** Ends the life of the content when it is a `DisposableNode`: called once, by `remove`. */
  readonly dispose: (() => void) | undefined;
  /** What the content owns outside the popover (a portal), when it is a `DisposableNode`. */
  readonly owns: ((target: Node) => boolean) | undefined;
}

/**
 * The popover layer as {@link createPopoverLayer} returns it: a {@link RendererLayer} that can
 * also be told to close its popover, which is what `MountedRenderer.hideTooltip()` (and the
 * chart's `hideTooltip()`) calls.
 */
export interface PopoverLayer extends RendererLayer<LayerSlots['popover']> {
  /** Closes the popover that is open, if any. A tooltip the hover still asks for stays closed. */
  hide(): void;
}

type Instance = Pick<RendererLayer, 'update' | 'destroy'> & Pick<PopoverLayer, 'hide'>;

/**
 * The popover layer: tooltips, the link menu and the labels of highlighted and holiday days,
 * drawn into `div.gantt__layer` (HTML, a sibling of the scroller: never clipped or scrolled
 * away) one at a time.
 *
 * ```
 * div.gantt__layer
 *   div.gantt__popover[data-kind="task|link|day|context"][data-placement][data-interactive][role]
 *     div.gantt__popover-title / -subtitle / -details          (the structured form)
 *     div.gantt__popover-actions > button.gantt__popover-action[data-action]
 * ```
 *
 * **Triggers.** A task tooltip opens by `tooltip.trigger`: `hover` (the default) follows
 * `snapshot.feedback.hover` after `tooltip.delay`, at once when another tooltip is open;
 * `click` follows the core's `taskClick`; `focus` only the keyboard focus; `none` never opens it.
 * With `keyboard.barFocus`, `hover` and `focus` open it at once for the bar, the handle or the
 * new-link knob that has the keyboard focus (`:focus-visible`), and Escape closes it until the
 * focus goes to another task. While a bar is dragged
 * the tooltip shows `feedback.patch` (new dates, working days) unless `showWhileDragging` is off.
 * A click on a link (`linkClick`) opens the link menu; hovering a highlighted day (its label) or
 * a holiday (the calendar's name) opens a label. A hover does not open a tooltip over a link
 * menu or a tooltip with actions: those are reached by the pointer and keep the focus.
 *
 * **Content** is rendered by `fillContent`: text by default, `Node`s as they are, markup only for
 * `{ html }`. `tooltip.render` runs when a tooltip opens and when its inputs change (another
 * task, a new record, new previewed values), never on a mere pointer move. A `render` that
 * throws closes the popover that was open and rethrows (from `update`, or from the timer of a
 * delayed hover); it is not asked again for the same inputs.
 *
 * **Content with a lifetime.** A `DisposableNode` (`{ node, dispose, attached?, owns? }`) is shown
 * as its `node`, and `dispose` is called once when the popover is done with it: when it closes (in
 * any of the ways below, and on destroy), when it is replaced by another popover, and when it is
 * made again, in which case the new content has been made first and the old is disposed once the
 * new is in place (so the two may share a node: a node that is already the only child of the
 * popover is not moved, and the focus in it stays). `attached` is called once the popover is in
 * the chart and before it is measured, each time the content is shown, and the content that shows
 * nothing after it (no text and no element that draws without text) is disposed at once, so
 * content that is drawn by someone else, in the document, is judged by what it drew. `owns` names
 * what the content renders elsewhere in the page (a portal): a press on it is not a press outside,
 * and a scroll of it does not close the popover. Such a popover takes pointer events when it stays
 * open (`sticky`: a link menu, a click tooltip), so that what is in it can be used. Where the focus
 * is in the content, a popover that is made again leaves it there; a menu that opens takes the
 * focus to its first button unless the content has taken it already.
 *
 * **Position** comes from `placePopover` (above the anchor, flipped and shifted into the chart
 * and the viewport): the anchor is the bar (a rectangle from the snapshot's layout plus the
 * scroller's page position) or, with `followCursor` and for days and menus, the pointer.
 * Layout is read when a popover opens (the chart's box, the scroller's, the popover's size),
 * never in `update` and never on scroll: a bar-anchored tooltip is placed again from those
 * cached boxes and the snapshot's scroll offsets, so it follows its bar while the chart scrolls
 * or the bar is dragged (a made-again tooltip reuses the boxes and measures only itself); the
 * pointer follows from the last pointer event. With an automatic height (`data-height="auto"`)
 * the page scrolls the chart: the scroller's box has moved with it and the core's scroll offset
 * is that same page offset, so the bar's anchor takes no scroll offset.
 *
 * **Locale and strings.** The default task tooltip and link menu write
 * their dates and numbers in the chart's locale (`snapshot.header.locale`) and take their words
 * from `context.strings`; both reach `tooltip.render` and `linkMenu.render` (`context.locale`).
 * When the locale or the strings change under an open task tooltip or link menu, it is made
 * again from the current inputs, where it is and with the focus where it was; a day label is the
 * application's own text and stays.
 *
 * **Staying current.** An open tooltip or menu is made again, in the same element, when its
 * task's record or the links and parent around it change, when the options that make it
 * change, or when its link changes; it closes when its task or link is gone, when a click
 * tooltip's trigger is no longer `click`, and when editing links is turned off under a link
 * menu. The context of a link menu asks again whenever `remove()` or `canRemove` is used: the
 * `onRemove` set now, `editing.links` and the link as they are now.
 *
 * **Closing.** Escape closes any popover (a dismissed tooltip stays closed until the hover
 * changes) and gives the focus back to where it was before the popover opened (a menu always, as
 * it takes the focus when it opens; another popover when it held it); so does choosing an action,
 * before its `onSelect` runs. A tooltip closes when the hover leaves its bar, unless it has
 * actions or opened by click: those stay until an outside pointer down (the target is the first
 * of the event's composed path, so a chart in a shadow root works). A scroll of the page or of
 * anything but the chart closes the popover that is open (its boxes are stale), and a scroll of
 * the chart (or of the pin that holds its header) closes everything but a task tooltip, which
 * follows its bar. A scroll never cancels a hover that is still waiting, and a drag preview
 * that a scroll closed comes back with the next update.
 *
 * **Accessibility.** The bar a tooltip describes carries `aria-describedby`; when the node
 * stops showing that task (the bar left the window and its nodes were dropped, and the bar that
 * comes back is a new node) the attribute is moved to the node that shows it, or removed.
 *
 * @returns A new layer, one per chart instance.
 */
export function createPopoverLayer(): PopoverLayer {
  let instance: Instance | undefined;
  return {
    mount(context): void {
      instance = createInstance(context);
    },
    update(snapshot): void {
      instance?.update(snapshot, undefined);
    },
    hide(): void {
      instance?.hide();
    },
    destroy(): void {
      instance?.destroy();
      instance = undefined;
    },
  };
}

function createInstance(ctx: LayerContext<LayerSlots['popover']>): Instance {
  const { root, document, scroller } = ctx;
  const own = { signal: ctx.signal };
  /** `div.gantt`: the scroller's parent, which also holds the pin of an automatic height. */
  const chartRoot = scroller.parentElement ?? scroller;
  let snapshot: GanttSnapshot | undefined;
  let pointer: Point | undefined;
  let shown: Shown | undefined;
  /** The task a hover or a drag asks for. */
  let wanted: TaskId | undefined;
  /** The label under the pointer (`''` for none). */
  let day = '';
  /**
   * The task the keyboard focus is on, once its tooltip was asked for: it is not asked again while
   * the focus stays with the task, so one that Escape closed stays closed.
   */
  let focused: TaskId | undefined;
  /** Whether the selection has taken the link of the menu that is open. */
  let linkSelected = false;
  /**
   * The scroller's inline-start edge in the page (its left edge, or its right edge when the chart
   * runs right to left), measured when a day label needs it and kept until
   * something may have moved it: a scroll, a press, the pointer coming in, a new viewport.
   */
  let scrollerLeft: number | undefined;
  /** One pending show per source: tasks (0) and days (1). */
  const timers: (ReturnType<typeof setTimeout> | undefined)[] = [];

  /** Runs `fn` after `ms` (at once for 0) in a slot, replacing its pending run; no `fn` cancels. */
  const after = (slot: 0 | 1, fn?: () => void, ms = 0): void => {
    clearTimeout(timers[slot]);
    timers[slot] = fn && ms > 0 ? setTimeout(fn, ms) : undefined;
    if (fn && ms <= 0) fn();
  };

  /** The focused element of the chart's tree: inside a shadow root `document` only names the host. */
  const activeElement = (): Element | null =>
    (root.getRootNode() as Partial<Pick<DocumentOrShadowRoot, 'activeElement'>>).activeElement ??
    null;

  /** Takes `aria-describedby` off a bar, if it still points at the popover `id`. */
  const unmark = (at: Element | undefined, id: string): void => {
    if (at?.getAttribute('aria-describedby') === id) at.removeAttribute('aria-describedby');
    at?.removeAttribute('data-menu-open');
  };

  /**
   * Whether a node belongs to a popover: it is inside it, or it is something the content renders
   * elsewhere in the page and says it owns (the portal of a select, a menu or a date picker).
   */
  const belongs = (popover: Shown | undefined, node: Node | null): boolean =>
    popover !== undefined &&
    node !== null &&
    (popover.el.contains(node) || popover.owns?.(node) === true);

  /**
   * Removes the popover that is shown (and disposes its content, once its place is clean);
   * pending shows are left alone.
   */
  const remove = (): void => {
    if (shown === undefined) return;
    const { at, el, dispose } = shown;
    unmark(at, el.id);
    el.remove();
    shown = undefined;
    dispose?.();
  };
  /** Closes the popover that is shown and cancels the shows that are waiting. */
  const close = (): void => {
    after(0);
    after(1);
    remove();
  };
  /**
   * Gives the focus of a menu that closed on its own (its task went, the chart scrolled) back:
   * to the bar or to where it was before, else to the chart.
   */
  const refocus = ({ kind, taskId, restore }: Shown): void => {
    // A redraw may have given the node of the bar to another task, or dropped it.
    const back = (
      kind === 'context' && taskId !== undefined && restore?.matches('.gantt__bar')
        ? barOf(taskId)
        : restore
    ) as HTMLElement | null | undefined;
    // Without a scroll: Firefox takes a chart to its start for a bar that is focused again.
    (back?.isConnected ? back : scroller).focus({ preventScroll: true });
  };
  /** Removes a popover the user did not dismiss. */
  const drop = (): void => {
    const popover = shown;
    const held = popover?.menu === true && belongs(popover, activeElement());
    remove();
    if (held) refocus(popover);
  };
  const api: TooltipApi = {
    getTask: (id) => ctx.getTask(id),
    getLink: (id) => ctx.getLink(id),
    hide: close,
  };

  /** Places the popover from its cached boxes: no layout is read here. */
  const place = (): void => {
    if (shown === undefined || snapshot === undefined) return;
    const { el, layer } = shown;
    const at = placePopover({
      anchor: shown.anchor(snapshot),
      size: shown.size,
      bounds: shown.bounds,
      side: shown.side,
    });
    setCssVars(el, {
      '--gantt-popover-x': px(at.x - layer.x),
      '--gantt-popover-y': px(at.y - layer.y),
    });
    setAttr(el, 'data-placement', at.side);
  };

  /**
   * Runs what makes the content (an application's `render`, the text of a popover): if it
   * throws, the popover that was open is closed, nothing of it is left to describe the new
   * inputs, and the error goes on (from `update`, or from the timer of a delayed hover).
   */
  const guard = <T>(make: () => T): T => {
    try {
      return make();
    } catch (error) {
      close();
      throw error;
    }
  };

  /**
   * Points `aria-describedby` of the bar that shows the task of a task tooltip at it, and gives the
   * bar of an open context menu `data-menu-open`. A bar that
   * leaves the window loses its nodes and the one that comes back has new ones, so the node the
   * attribute was on may be gone (or show nothing): it moves to the node that shows the task, or
   * is taken off.
   */
  const mark = (): void => {
    if (shown?.taskId === undefined || shown.silent) return;
    const { kind, taskId, at, el } = shown;
    if (kind !== 'task' && kind !== 'context') return;
    const now =
      at?.isConnected && at.getAttribute('data-task-id') === String(taskId)
        ? at
        : [...scroller.querySelectorAll('.gantt__bar')].find(
            (bar) => bar.getAttribute('data-task-id') === String(taskId),
          );
    if (now !== at) {
      unmark(at, el.id);
      if (kind === 'task') now?.setAttribute('aria-describedby', el.id);
      else now?.setAttribute('data-menu-open', '');
      shown = { ...shown, at: now };
    }
  };

  /**
   * Shows a popover in place of the one that is open. `remake` is for the same popover made
   * again from new inputs: its element, its boxes and the element to give the focus back to are
   * kept, and only its own size is measured. The focus, if the popover being replaced held it,
   * goes to the first button of the new one, unless the new content still holds it (a node that
   * stayed where it was, or one that took the focus when it was attached).
   */
  const present = (request: Request, remake = false): void => {
    const prior = remake ? shown : undefined;
    const hosted = disposableOf(request.content);
    const held = belongs(shown, activeElement());
    // Which item of a menu had the focus: the same place keeps it when the menu is made again.
    const item =
      prior && held
        ? [...prior.el.querySelectorAll(MENU_ITEMS)].findIndex((node) => node === activeElement())
        : -1;
    const restore = shown && (remake || held) ? shown.restore : activeElement();
    let el = prior?.el;
    if (!el) {
      close();
      el = createHtml(document, 'div', {
        class: partClass(ctx.display.classNames, 'popover'),
        id: ctx.id('popover'),
        role: request.menu ? 'menu' : 'tooltip',
        'data-kind': request.kind,
      });
    }
    setAttr(el, 'aria-label', request.label);
    const actions = fillContent(
      document,
      el,
      request.content,
      request.menu,
      ctx.display.classNames,
    );
    // Content with a lifetime is drawn by its owner once it is in the document: judged below.
    if (hosted === undefined && isEmptyContent(el)) {
      close();
      // A menu made again that has nothing left to show: its focus is not lost with it.
      if (held && prior?.menu === true) refocus(prior);
      return;
    }
    // A menu is for use whatever it holds; a node with a lifetime, when the popover stays.
    setAttr(
      el,
      'data-interactive',
      actions.length > 0 || request.menu || (hosted !== undefined && request.sticky),
    );
    if (!prior) root.append(el);
    hosted?.attached?.();
    // What it drew shows nothing, or closed the popover that was being made again (`hide()` in an
    // effect): there is no popover. Elements around nothing show nothing.
    if (hosted !== undefined && (showsNothing(el) || (prior !== undefined && shown !== prior))) {
      close();
      el.remove();
      hosted.dispose();
      return;
    }
    const layer = prior?.layer ?? root.getBoundingClientRect();
    const { width, height } = el.getBoundingClientRect();
    shown = {
      ...request,
      // A popover with buttons has to be reachable: it stays when the pointer leaves the bar.
      sticky: request.sticky || actions.length > 0,
      made: snapshot && request.watch?.(snapshot),
      el,
      actions,
      size: { width, height },
      layer,
      bounds: prior?.bounds ?? intersectRects(layer, viewportRect(document)) ?? layer,
      restore,
      at: prior?.at,
      dispose: hosted?.dispose,
      owns: hosted?.owns,
    };
    // The new content was made and shown first, so that it may share its node with the old.
    prior?.dispose?.();
    mark();
    place();
    if ((held || (request.menu && !remake)) && !belongs(shown, activeElement())) {
      const items = el.querySelectorAll<HTMLElement>(MENU_ITEMS);
      (items[item] ?? items[0] ?? el.querySelector('button'))?.focus({
        preventScroll: true,
        // A menu a pointer or a finger asked for marks no item until a key moves the focus.
        ...(request.pointed === true && !prior && { focusVisible: false }),
      });
    }
  };

  // ---- task tooltips ----

  /** `display.expectedProgress` of a task, on its dates in the draft while it is edited. */
  const expectedOf = (snap: GanttSnapshot, id: TaskId): number | undefined => {
    const model = snap.state.derived.model.taskById.get(id);
    return ctx.display.expectedProgress && model !== undefined
      ? expectedProgressOf(snap, model, snap.state.draft?.patches.get(id))?.progress
      : undefined;
  };

  const taskContext = (snap: GanttSnapshot, task: TaskRecord): TaskTooltipContext => {
    const { feedback } = snap;
    const { graph } = snap.state.derived;
    const isDragging = feedback.phase === 'dragging' && feedback.id === task.id;
    return {
      task,
      preview: isDragging && feedback.patch ? previewOf(snap, task, feedback.patch) : undefined,
      isDragging,
      gesture: isDragging ? feedback.gesture : undefined,
      parent: task.parentId === undefined ? undefined : ctx.getTask(task.parentId),
      predecessors: graph.predecessorsOf(task.id),
      successors: graph.successorsOf(task.id),
      locale: snap.header.locale,
      expectedProgress: expectedOf(snap, task.id),
      api,
    };
  };

  /**
   * The bar's box in page coordinates, from the snapshot and the scroller's cached box. In a
   * fixed height the scroller scrolls the rows under its box, so the offset is subtracted; with
   * an automatic height the page does, the scroller's box has moved with the page already and
   * the core's offset is that same page offset.
   */
  const barAnchor =
    (id: TaskId, origin: Rect) =>
    (snap: GanttSnapshot): Rect => {
      const bar = snap.layout.getBarRect(id);
      if (bar === undefined) return origin;
      const scrolled = chartRoot.getAttribute('data-height') === 'auto' ? 0 : snap.scrollTop;
      const start = bar.x - snap.timeline.scrollLeft;
      return {
        x:
          chartRoot.getAttribute('dir') === 'rtl'
            ? origin.x + origin.width - start - bar.width
            : origin.x + start,
        y: origin.y + snap.layout.rows.headerHeight + bar.y - scrolled,
        width: bar.width,
        height: bar.height,
      };
    };

  /**
   * Shows the tooltip of a task, from the record as it is now. `remake` is the same tooltip
   * made again (a new record, new previewed values, new options): it is updated in place.
   */
  const showTask = (id: TaskId, remake = false, byFocus = false): void => {
    const record = ctx.getTask(id);
    if (snapshot === undefined || record === undefined) {
      close();
      return;
    }
    const { trigger, followCursor, placement, render } = ctx.display.tooltip;
    const context = taskContext(snapshot, record);
    const content = guard(() =>
      typeof render === 'function'
        ? (render(context) as TooltipContent | null)
        : defaultTaskContent(context, ctx.strings),
    );
    const prior = remake && shown?.taskId === id ? shown : undefined;
    const origin = prior?.origin ?? scroller.getBoundingClientRect();
    const bar = barAnchor(id, origin);
    present(
      {
        kind: 'task',
        // The actions of a task tooltip are called with its context, whatever the type says.
        content,
        context,
        menu: false,
        sticky: trigger === 'click',
        byFocus,
        silent: byFocus && typeof render !== 'function',
        side: placement ?? 'top',
        // The keyboard has no cursor to follow.
        follow: followCursor === true && !byFocus,
        anchor:
          followCursor && !byFocus
            ? (snap) => (pointer ? pointRect(pointer.x, pointer.y) : bar(snap))
            : bar,
        taskId: id,
        origin,
        watch: (snap) => {
          const task = ctx.getTask(id);
          const { tooltip } = ctx.display;
          // A click tooltip stays only while clicking is what opens tooltips.
          return task && (trigger !== 'click' || tooltip.trigger === 'click')
            ? [
                task,
                context.parent && ctx.getTask(context.parent.id),
                snap.state.derived.graph,
                snap.feedback.id === id && snap.feedback.patch,
                snap.header.locale,
                ctx.strings,
                tooltip,
                // A new day (or step) moves it under an open tooltip.
                expectedOf(snap, id),
              ]
            : undefined;
        },
        again: () => {
          showTask(id, true, byFocus);
        },
      },
      prior !== undefined,
    );
  };

  /** Opens, updates or closes the tooltip the pointer or a drag asks for. */
  const syncHover = (snap: GanttSnapshot): void => {
    const { trigger = 'hover', showWhileDragging = true, delay = 150 } = ctx.display.tooltip;
    const { phase, gesture, id, hover } = snap.feedback;
    const dragging = phase === 'dragging' && gesture !== 'link-create';
    const want = dragging
      ? showWhileDragging && trigger !== 'none'
        ? id
        : undefined
      : trigger === 'hover' &&
          phase !== 'linking' &&
          hover.kind === 'task' &&
          hover.part !== 'toggle'
        ? hover.id
        : undefined;
    if (want === undefined) {
      if (wanted === undefined) return;
      wanted = undefined;
      after(0);
      if (shown?.kind === 'task' && !shown.sticky) close();
    } else if (want !== wanted) {
      wanted = want;
      after(
        0,
        () => {
          // A link menu or a tooltip with buttons is for the pointer to reach, not for a hover to
          // replace (it would take the focus away); a drag is the one thing that does.
          if (dragging || !shown?.sticky) showTask(want);
        },
        shown?.kind === 'task' || dragging ? 0 : delay,
      );
    }
  };

  const sameIds = (a: readonly TaskId[], b: readonly TaskId[]): boolean =>
    a.length === b.length && a.every((id, i) => id === b[i]);

  // ---- the link menu ----

  /** The menu of `link`, anchored at `box`; `remake` is the same menu made again. */
  const openLink = (link: LinkRecord, box: Rect, remake = false): void => {
    if (snapshot === undefined) return;
    const { render } = ctx.display.linkMenu;
    const { strings } = ctx;
    const source = ctx.getTask(link.source);
    const target = ctx.getTask(link.target);
    const editing = snapshot.editing.links;
    const opened = snapshot.selection;
    if (!remake) linkSelected = false;
    /**
     * The link as it is now, when it can be removed from here now: the handler that is set, the
     * editing option and the link's own flag are read when they are asked about, not when the
     * menu opened (the context may be kept, or the click come a frame after a change).
     */
    const removable = (): LinkRecord | undefined => {
      const now = ctx.getLink(link.id);
      return typeof ctx.display.linkMenu.onRemove === 'function' &&
        snapshot?.editing.links &&
        now?.editable
        ? now
        : undefined;
    };
    const context: LinkMenuContext = {
      link,
      source,
      target,
      get canRemove(): boolean {
        return removable() !== undefined;
      },
      remove: () => {
        const now = removable();
        if (now === undefined) return;
        if (shown?.context === context) close();
        ctx.display.linkMenu.onRemove?.(now);
      },
      locale: snapshot.header.locale,
      api,
    };
    const content = guard(() =>
      typeof render === 'function'
        ? (render(context) as TooltipContent | null)
        : context.canRemove
          ? {
              title: strings.linkTitle(
                source?.name ?? String(link.source),
                target?.name ?? String(link.target),
                context.locale,
              ),
              actions: [
                { label: strings.removeLink, destructive: true, onSelect: () => context.remove() },
              ],
            }
          : null,
    );
    present(
      {
        kind: 'link',
        content,
        context,
        menu: true,
        sticky: true,
        side: 'bottom',
        follow: false,
        anchor: () => box,
        watch: (snap) => {
          const now = ctx.getLink(link.id);
          const held = snap.selection;
          const same = sameIds(held.tasks, opened.tasks);
          const onLink = held.link === link.id;
          linkSelected ||= onLink;
          // With bars that take the focus, the menu closes when the selection changes: tasks are
          // selected, or it moves off the link. The click that opened the menu selects the link.
          const changed = onLink
            ? held.tasks.length > 0 && !same
            : held !== opened && (linkSelected || held.link !== undefined || !same);
          if (changed && ctx.display.barFocus) return undefined;
          // Editing links went off under a menu that was opened with it on: it closes.
          return now && (!editing || snap.editing.links)
            ? [
                now,
                ctx.getTask(link.source),
                ctx.getTask(link.target),
                snap.header.locale,
                ctx.strings,
                ctx.display.linkMenu,
              ]
            : undefined;
        },
        // The menu stays where it opened, with the focus where it was.
        again: () => {
          const now = ctx.getLink(link.id);
          if (now) openLink(now, box, true);
        },
      },
      remake,
    );
  };
  const showLink = (link: LinkRecord): void => {
    // Opened from the keyboard: at the link that has the focus, wherever the pointer was left.
    const active = activeElement();
    const box =
      active?.getAttribute('data-key') === `link:${link.id}`
        ? active.getBoundingClientRect()
        : undefined;
    openLink(
      link,
      box
        ? pointRect(box.x + box.width / 2, box.y + box.height / 2)
        : pointer
          ? pointRect(pointer.x, pointer.y)
          : scroller.getBoundingClientRect(),
    );
  };

  // ---- the context menu of a bar ----

  /**
   * The `api` of a menu: an application that draws its own buttons closes it with `hide()`, and
   * the focus goes back to the bar as after an action, unless it has already moved elsewhere.
   */
  const menuApi: TooltipApi = {
    getTask: (id) => ctx.getTask(id),
    getLink: (id) => ctx.getLink(id),
    hide: () => {
      if (shown?.kind === 'context' && belongs(shown, activeElement())) dismiss();
      else close();
    },
  };

  /** The bar of a task that is in the document now. */
  const barOf = (id: TaskId): SVGElement | undefined =>
    [...scroller.querySelectorAll<SVGElement>('.gantt__bar')].find(
      (bar) => bar.getAttribute('data-task-id') === String(id),
    );

  /** Where the menu goes: below the cursor, above the finger, under the start of the bar. */
  const menuAnchor = (request: MenuRequest) => (): Rect => {
    // Placed by its left edge: an anchor as wide as the popover, which is measured by now.
    const width = shown?.size.width ?? 0;
    if (request.from === 'keyboard') {
      const { bar } = request;
      const left = Math.max(bar.x, shown?.bounds.x ?? bar.x);
      return { x: left, y: bar.y, width, height: bar.height };
    }
    const { x, y } = request;
    return request.from === 'touch'
      ? { x, y: y - 12, width: 0, height: 24 }
      : { x, y: y - 6, width, height: 0 };
  };

  /**
   * Opens the context menu of a task; `remake` is the same menu made again.
   *
   * Where a click selects (`selection.onClick`), the menu selects its task, as a file manager
   * does: a task that is one of the selected ones leaves the selection as it is, any other becomes
   * the only selected one. Elsewhere the selection is not the menu's to change; the bar is marked
   * while the menu is open either way. Nothing is selected when there is no menu.
   */
  const openMenu = (id: TaskId, request: MenuRequest, remake = false): boolean => {
    const task = ctx.getTask(id);
    const { render } = ctx.display.contextMenu;
    if (snapshot === undefined || task === undefined || typeof render !== 'function') return false;
    const snap = snapshot;
    const { graph, model } = snap.state.derived;
    const held = snap.selection.tasks.includes(id);
    const kept = remake || held || !ctx.display.clickSelects;
    // What the selection will be: the application reads it before the menu is known to open.
    const selection = kept ? snap.selection.tasks : Object.freeze([id]);
    const context: ContextMenuContext = {
      task,
      parent: task.parentId === undefined ? undefined : ctx.getTask(task.parentId),
      predecessors: graph.predecessorsOf(id),
      successors: graph.successorsOf(id),
      permissions: resolvePermissions(model.taskById.get(id), snap.editing),
      selection,
      locale: snap.header.locale,
      api: menuApi,
    };
    const content = guard(() => render(context) as TooltipContent | null);
    present(
      {
        kind: 'context',
        content,
        context,
        menu: true,
        pointed: request.from !== 'keyboard',
        sticky: true,
        side: request.from === 'touch' ? 'top' : 'bottom',
        follow: false,
        anchor: menuAnchor(request),
        label: task.name,
        taskId: id,
        watch: (now) => {
          const record = ctx.getTask(id);
          const keys = now.selection.tasks;
          // The menu's own selection, or the snapshot from before it was made: nothing changed.
          const same = now.selection === snap.selection || sameIds(keys, selection);
          // Gone, hidden in a collapsed group, or a selection that left its task out. The one from
          // before the menu does not count as that (a controlled `selectedKeys` that did not
          // follow), nor does any where the menu's task was not selected to begin with.
          return record &&
            now.layout.getBarRect(id) !== undefined &&
            (same ||
              !selection.includes(id) ||
              keys.includes(id) ||
              sameIds(keys, snap.selection.tasks))
            ? [
                // Another selection makes the menu again, so that its context tells the truth.
                same ? undefined : keys,
                record,
                context.parent && ctx.getTask(context.parent.id),
                now.state.derived.graph,
                now.editing,
                now.header.locale,
                ctx.strings,
                ctx.display.contextMenu,
              ]
            : undefined;
        },
        again: () => {
          openMenu(id, request, true);
        },
      },
      remake,
    );
    const opened = shown?.context === context;
    if (opened && !kept) ctx.select(selection);
    return opened;
  };

  const hasMenu = (): boolean => typeof ctx.display.contextMenu.render === 'function';
  /** Whether the ways into the menu are listened to: not before there is one. */
  let listening = false;
  const listenForMenu = (): void => {
    listening = true;
    mountContextTriggers({
      ctx,
      snapshot: () => snapshot,
      enabled: hasMenu,
      open: (id, request) => openMenu(id, request),
      isOpen: (id) => shown?.kind === 'context' && shown.taskId === id,
      menu: () => (shown?.kind === 'context' ? shown.el : undefined),
      dismiss: () => {
        dismiss();
      },
    });
  };

  // ---- highlighted and holiday days ----

  /** The label of the day under the pointer: highlight label and holiday name; `''` for none. */
  const dayText = (target: Element, clientX: number, snap: GanttSnapshot): string => {
    if (target.closest('.gantt__bar, .gantt__link') || !target.closest('.gantt__body')) return '';
    const hit = target.closest('[data-highlight]');
    const key = (
      hit === null
        ? toDayKey(
            snap.header.scale.xToDate(
              (chartRoot.getAttribute('dir') === 'rtl'
                ? (scrollerLeft ??= scroller.getBoundingClientRect().right) - clientX
                : clientX - (scrollerLeft ??= scroller.getBoundingClientRect().left)) +
                snap.timeline.scrollLeft,
            ),
          )
        : Number(hit.getAttribute('data-day'))
    ) as DayKey;
    const label = ctx.display.highlightDays.find(
      (item) => item.id === hit?.getAttribute('data-highlight'),
    )?.label;
    let text = label;
    if (typeof label === 'function') {
      const date = fromDayKey(key);
      const { weekday, year, month, day: dayOfMonth } = snap.header.adapter.getParts(date);
      const calendarDay: CalendarDay = { dayKey: key, date, weekday, year, month, day: dayOfMonth };
      text = label(calendarDay);
    }
    return [text, snap.state.derived.model.options.calendar.explain(key).label]
      .filter(Boolean)
      .join(' · ');
  };

  const showDay = (text: string): void => {
    const follow = ctx.display.highlightTooltip.followCursor === true;
    const fixed = pointer && pointRect(pointer.x, pointer.y);
    present({
      kind: 'day',
      content: text,
      context: undefined,
      menu: false,
      sticky: false,
      side: ctx.display.tooltip.placement ?? 'top',
      follow,
      anchor: () =>
        follow && pointer
          ? pointRect(pointer.x, pointer.y)
          : (fixed ?? root.getBoundingClientRect()),
    });
  };

  // ---- input ----

  /**
   * Closes the popover that is open and gives the focus back to where it was before it opened:
   * always for a menu (it takes the focus when it opens), for another popover when it held it.
   *
   * @returns What was shown.
   */
  const dismiss = (): Shown | undefined => {
    const popover = shown;
    if (popover) {
      const held = belongs(popover, activeElement());
      close();
      if (popover.menu || held) {
        const { restore, kind, taskId } = popover;
        // A redraw may have given the node of the bar to another task, or dropped it.
        const bar =
          kind === 'context' && taskId !== undefined && restore?.matches('.gantt__bar')
            ? barOf(taskId)
            : undefined;
        // Without a scroll: Firefox takes a chart to its start for a bar that is focused again.
        ((bar ?? restore) as HTMLElement | null)?.focus({ preventScroll: true });
      }
    }
    return popover;
  };

  listen(
    scroller,
    'pointermove',
    (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (shown?.follow) ctx.scheduler.schedule(place);
      if (snapshot?.feedback.phase !== 'idle') return;
      const text = dayText(event.target as Element, event.clientX, snapshot);
      if (text === day) return;
      day = text;
      if (text === '') {
        after(1);
        if (shown?.kind === 'day') close();
      } else {
        after(
          1,
          () => {
            if (!shown?.sticky) showDay(text);
          },
          shown?.kind === 'day' ? 0 : (ctx.display.tooltip.delay ?? 150),
        );
      }
    },
    { ...own, passive: true },
  );
  listen(
    scroller,
    'pointerenter',
    () => {
      scrollerLeft = undefined;
    },
    { ...own, passive: true },
  );
  listen(
    scroller,
    'pointerleave',
    () => {
      day = '';
      after(1);
      if (shown?.kind === 'day') close();
    },
    own,
  );
  listen(
    document,
    'keydown',
    (event) => {
      if (event.key === 'Escape') dismiss();
    },
    own,
  );
  /** Whether the keys and the focus of `keyboard.barFocus` are listened to. */
  let keyboardArmed = false;
  /** The keys of a link menu and the tooltip of the focus: nothing of it without `barFocus`. */
  const listenForKeyboard = (): void => {
    keyboardArmed = true;
    // The arrow keys of a link menu; a context menu has its own listener (`context-triggers.ts`).
    listen(
      root,
      'keydown',
      (event) => {
        if (
          ctx.display.barFocus &&
          shown?.kind === 'link' &&
          menuKey(event, shown.el) === 'close'
        ) {
          dismiss();
        }
      },
      own,
    );

    // ---- the tooltip of the keyboard focus (`keyboard.barFocus`) ----

    /** The task whose bar, handle or new link a node is. A link is not the task's. */
    const taskOf = (node: EventTarget | null): TaskId | undefined => {
      const element = node as Partial<Element> | null;
      if (!element?.matches?.('.gantt__bar, .gantt__part:not([data-part=link])')) return undefined;
      const raw = element.closest?.('[data-task-id]')?.getAttribute('data-task-id') ?? '';
      const drawn = snapshot;
      return drawn && taskIdIn({ getSnapshot: () => drawn })(raw);
    };
    listen(
      scroller,
      'focusin',
      (event) => {
        if (!ctx.display.barFocus) return;
        const node = event.target as Element;
        const id = taskOf(node);
        if (id === undefined) {
          // A link is what is looked at now: a tooltip would lie over it.
          if (node.matches('.gantt__part') && shown?.byFocus) close();
          focused = undefined;
          return;
        }
        if (id === focused) return;
        focused = id;
        const { trigger = 'hover' } = ctx.display.tooltip;
        if (trigger !== 'hover' && trigger !== 'focus') return;
        // A press of a pointer focuses a bar too, and shows no tooltip of the focus.
        if (!node.matches(':focus-visible') || (shown?.sticky && !shown.byFocus)) return;
        after(0);
        showTask(id, false, true);
      },
      own,
    );
    listen(
      scroller,
      'focusout',
      (event) => {
        const next = event.relatedTarget as Node | null;
        if (focused === undefined || taskOf(next) === focused || belongs(shown, next)) return;
        focused = undefined;
        if (shown?.byFocus) close();
      },
      own,
    );
  };

  listen(
    document,
    'pointerdown',
    (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      scrollerLeft = undefined;
      if (!shown?.sticky) return;
      // Inside a shadow root the event's target is the host: the composed path knows the element.
      const target = (event.composedPath()[0] ?? event.target) as Element;
      if (belongs(shown, target)) return;
      // A press on a bar is the start of the click that replaces a click tooltip.
      if (shown.kind !== 'task' || !target.closest('.gantt__bar')) {
        // What was kept from a hover by it is free to open again (the hover is asked for anew).
        wanted = undefined;
        close();
      }
    },
    { ...own, capture: true },
  );
  /** Whether a scroll of `node` moves the chart: it is a part of it, or holds it. */
  const movesChart = (node: Node): boolean => {
    if (chartRoot.contains(node)) return true;
    let up: Node | null = chartRoot;
    // Out of a shadow root through its host: a shadow root has no parent.
    while (up && up !== node) up = up.parentNode ?? (up as Partial<ShadowRoot>).host ?? null;
    return up === node;
  };
  /**
   * A scroll. The chart's own (the scroller, or the pin of an automatic height, which the
   * renderer scrolls along with it) moves the bars under a task tooltip, which follows them; any
   * other scroll, the page's included, moves the chart or the boxes the popover was placed from,
   * so the popover that is open closes. Waiting hovers are not touched: they measure when they open.
   */
  /** The tooltip of the focus, placed from boxes measured anew. */
  const reshow = (): void => {
    if (shown?.byFocus && shown.taskId !== undefined) showTask(shown.taskId, false, true);
  };
  const onScroll = (event: Event): void => {
    scrollerLeft = undefined;
    // The page scrolling has a document for a target, which has no class list.
    const target = event.target as Partial<Element>;
    if (
      !shown ||
      (shown.kind === 'task' && (target === scroller || target.classList?.contains('gantt__pin')))
    )
      return;
    // What the popover holds (a long list in it, or in a portal it owns) moves nothing it was
    // placed from.
    if (belongs(shown, event.target as Node | null)) return;
    // A menu may select its task, and the application may scroll a list of its own to it: only a
    // scroll that moves the chart closes the menu.
    if (shown.kind === 'context' && !movesChart(event.target as Node)) return;
    // A chart of automatic height is scrolled by the page to show the focused bar: the tooltip
    // of that bar stays.
    if (shown.byFocus) {
      ctx.scheduler.schedule(reshow);
      return;
    }
    drop();
    // A drag preview is asked for again by the next update, while the drag lasts.
    if (snapshot?.feedback.phase === 'dragging') wanted = undefined;
  };
  listen(document, 'scroll', onScroll, { ...own, capture: true, passive: true });
  // A scroll event does not leave a shadow root: the chart's own is heard on its root.
  listen(chartRoot, 'scroll', onScroll, { ...own, capture: true, passive: true });
  // The actions of the open popover (`root` takes no pointer events itself).
  listen(
    root,
    'click',
    (event) => {
      const action = (event.target as Element).closest('[data-action]');
      const index = action?.getAttribute('data-action');
      if (index == null || shown === undefined) return;
      if (action?.getAttribute('aria-disabled') === 'true') return;
      // The focus goes back before `onSelect` runs, so that an action that moves it (a dialog)
      // has the last word.
      const popover = dismiss();
      popover?.actions[Number(index)]?.onSelect(popover.context);
    },
    own,
  );

  const offs = [
    ctx.on('taskClick', (record) => {
      if (ctx.display.tooltip.trigger === 'click') showTask(record.id);
    }),
    ctx.on('linkClick', showLink),
  ];

  return {
    hide: close,
    update(snap): void {
      snapshot = snap;
      // The theme keeps a long press on a bar from selecting text or opening the system's callout.
      const menu = hasMenu();
      setAttr(chartRoot, 'data-context-menu', menu);
      if (menu && !listening) listenForMenu();
      if (ctx.display.barFocus && !keyboardArmed) listenForKeyboard();
      syncHover(snap);
      const now = shown?.watch?.(snap);
      if (shown?.watch && now === undefined) drop();
      else if (now?.some((value, i) => value !== shown?.made?.[i])) shown?.again?.();
      mark();
      place();
    },
    destroy(): void {
      for (const off of offs) off();
      close();
      snapshot = undefined;
      pointer = undefined;
    },
  };
}
