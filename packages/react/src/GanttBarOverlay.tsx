import type { GanttSnapshot, TaskId } from '@ganttlane/dom';
import { listen } from '@ganttlane/dom/dom-utils';
import type { AriaAttributes, CSSProperties, ReactElement, ReactNode } from 'react';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { containerOf, watchContainer } from './containers';
import { useChartOr } from './context';
import type { GanttDataAttributes, GanttInstance } from './types';
import { useIsomorphicLayoutEffect } from './use-gantt';
import { type GanttBar, type GanttBarBox, useGanttBar } from './use-gantt-bar';
import { useGanttState } from './use-gantt-state';

/**
 * Where a {@link GanttBarOverlay} goes: under the bar or above it, its start at the bar's start, or
 * beside it before its start (`'start'`) or after its end (`'end'`), centred on its height. Start
 * and end follow the writing direction of the chart.
 */
export type GanttBarOverlayPlacement = 'bottom' | 'top' | 'start' | 'end';

/**
 * The props of {@link GanttBarOverlay}. `className`, `style`, `id`, `aria-*` and `data-*` go to the
 * `div` around your content.
 *
 * @typeParam TData - Type of `task.data`.
 */
export type GanttBarOverlayProps<TData = unknown> = Readonly<AriaAttributes> &
  GanttDataAttributes & {
    /** The task whose bar the content belongs to; `undefined` draws nothing. */
    readonly task: TaskId | undefined;
    /** Where it goes, see {@link GanttBarOverlayPlacement}; default `'bottom'`. */
    readonly placement?: GanttBarOverlayPlacement | undefined;
    /** The gap to the bar in px; default `6`. */
    readonly offset?: number | undefined;
    /**
     * What is shown: a node, or a function of the {@link GanttBar}, called again when it changes
     * (a scroll of the chart and a drag of the bar included). The function is not a component: no
     * hooks in it.
     */
    readonly children?: ReactNode | ((bar: GanttBar<TData>) => ReactNode);
    /** The chart, from `useGantt`. Without it the overlay takes the chart of the `GanttRoot`. */
    readonly gantt?: GanttInstance<TData> | undefined;
    /** The `id` of the `div`. */
    readonly id?: string | undefined;
    /** The class of the `div`. */
    readonly className?: string | undefined;
    /** The style of the `div`. */
    readonly style?: CSSProperties | undefined;
  };

/**
 * The box over the whole chart that the overlay is placed in: it takes no pointer events, and what
 * reaches past the chart's sides is cut there, so that it never makes the page scroll sideways.
 */
const LAYER: CSSProperties = {
  position: 'absolute',
  inset: 0,
  overflowX: 'clip',
  pointerEvents: 'none',
  zIndex: 2,
};

/** While the bar is out of view: the content stays mounted, with the state it has. */
const HIDDEN: CSSProperties = { display: 'none' };

/**
 * A point of no size at the bar, from which a flex box lays the content out: its own size, however
 * close to an edge of the chart, and on the side the direction of the chart makes it.
 */
function anchorOf(
  box: GanttBarBox,
  placement: GanttBarOverlayPlacement,
  offset: number,
  direction: 'ltr' | 'rtl',
): CSSProperties {
  const beside = placement === 'start' || placement === 'end';
  const x =
    placement === 'start'
      ? box.inlineStart - offset
      : placement === 'end'
        ? box.inlineStart + box.width + offset
        : Math.max(box.inlineStart, 0);
  const y =
    placement === 'top'
      ? box.top - offset
      : placement === 'bottom'
        ? box.top + box.height + offset
        : box.top + box.height / 2;
  return {
    position: 'absolute',
    display: 'flex',
    width: 0,
    height: 0,
    pointerEvents: 'auto',
    top: y,
    [direction === 'rtl' ? 'right' : 'left']: x,
    alignItems: beside ? 'center' : placement === 'top' ? 'flex-end' : 'flex-start',
    justifyContent: placement === 'start' ? 'flex-end' : 'flex-start',
  };
}

/** Whether any of the bar is in the part of the chart that is seen, below the header. */
function isInView<TData>(snapshot: GanttSnapshot<TData>, task: TaskId | undefined): boolean {
  const bar = task === undefined ? undefined : snapshot.layout.getBarRect(task);
  if (bar === undefined) return false;
  const { timeline, scrollTop, viewportHeight, layout } = snapshot;
  const x = bar.x - timeline.scrollLeft;
  return (
    x + Math.max(bar.width, 1) > 0 &&
    x < timeline.viewportWidth &&
    bar.y + bar.height > scrollTop &&
    bar.y < scrollTop + viewportHeight - layout.rows.headerHeight
  );
}

/** Whether something between `from` and `host` scrolls by itself on an axis the wheel moves. */
function scrollsItself(from: EventTarget | null, host: Element, x: number, y: number): boolean {
  const scrolls = (overflow: string): boolean => overflow === 'auto' || overflow === 'scroll';
  for (let node = from as Element | null; node && node !== host; node = node.parentElement) {
    const style = node.ownerDocument.defaultView?.getComputedStyle(node);
    if (x !== 0 && node.scrollWidth > node.clientWidth && scrolls(style?.overflowX ?? '')) {
      return true;
    }
    if (y !== 0 && node.scrollHeight > node.clientHeight && scrolls(style?.overflowY ?? '')) {
      return true;
    }
  }
  return false;
}

/**
 * The wheel over the overlay scrolls the chart under it, as it would over a bar. What scrolls in
 * the content keeps its wheel, and a wheel the chart cannot take goes on to the page.
 */
function passWheel(host: HTMLElement, signal: AbortSignal): void {
  listen(
    host,
    'wheel',
    (event) => {
      // Ctrl or Cmd is the chart's zoom, which hears it on its root.
      if (event.defaultPrevented || event.ctrlKey || event.metaKey) return;
      const scroller = host.parentElement?.querySelector(':scope > .gantt__scroller');
      if (!scroller) return;
      // A unit of lines (or pages) is a line of about 40 px, as in the header of the chart.
      const unit = event.deltaMode ? 40 : 1;
      let left = event.deltaX * unit;
      let top = event.deltaY * unit;
      if (event.shiftKey && left === 0) [left, top] = [top, 0];
      if (scrollsItself(event.target, host, left, top)) return;
      const { scrollLeft, scrollTop } = scroller;
      scroller.scrollBy({ left, top, behavior: 'instant' });
      if (scroller.scrollLeft !== scrollLeft || scroller.scrollTop !== scrollTop) {
        event.preventDefault();
      }
    },
    { signal, passive: false },
  );
}

/**
 * The element the portal draws into, kept in the chart's root: one for the life of the overlay, so
 * that what is in it keeps its state when the chart is drawn again (StrictMode, `<Activity>`, an
 * element given to the chart anew). `null` on a server and in the first render.
 */
function useHost(chart: object): HTMLElement | null {
  const kept = useRef<HTMLElement | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    let made = kept.current;
    if (made === null) {
      made = (containerOf(chart)?.ownerDocument ?? document).createElement('div');
      // No box of its own: what is in it is placed in the chart's root.
      made.style.display = 'contents';
      made.dataset.ganttOverlay = '';
      kept.current = made;
    }
    const element = made;
    const attach = (): void => {
      const root = containerOf(chart)?.querySelector(':scope > .gantt');
      if (!root) element.remove();
      else if (element.parentElement !== root) {
        // Under the tooltips and menus of the chart.
        root.insertBefore(element, root.querySelector(':scope > .gantt__layer'));
      }
    };
    const listeners = new AbortController();
    passWheel(element, listeners.signal);
    const stop = watchContainer(chart, attach);
    attach();
    setHost(element);
    return () => {
      stop();
      listeners.abort();
      element.remove();
    };
  }, [chart]);
  return host;
}

/**
 * Your own content beside the bar of a task, placed for you: a panel, an editor, a badge. It is a
 * `div` inside the chart's element (a portal), so the application needs no positioned wrapper, and
 * it follows the bar frame by frame while the chart scrolls and the bar is dragged.
 *
 * It is hidden (kept mounted, so that an input inside keeps what was typed) while the bar is out of
 * view or under the header, while the task has no bar (a placeholder, a row under a collapsed
 * parent) and until the chart has been measured. What it holds starts anew for another `task`. A
 * press in it starts no drag, selects nothing and keeps the selection (it is a press outside an
 * open menu or tooltip, which closes), and the wheel over it scrolls the chart. It is cut at the
 * chart's sides, but reaches past its top and bottom, where it can lengthen a page or a box that
 * scrolls.
 *
 * It has no look of its own: style it with `className` or `style`. The `div` takes the font and the
 * colour of the chart, and its content is as wide as it asks to be: give it a `width` or a
 * `maxWidth` in px for text to wrap. Nothing is drawn on a server.
 *
 * @typeParam TData - Type of `task.data`.
 * @param props - The task, the placement and the content.
 * @returns The portal, or `null` without a task.
 * @throws Without a `GanttRoot` and a `gantt`.
 *
 * @example
 * ```tsx
 * function Panel() {
 *   const selected = useGanttState<unknown, TaskId | undefined>((s) => s.selection.tasks[0]);
 *   return (
 *     <GanttBarOverlay task={selected} className="panel">
 *       {({ task, draft }) => `${task.name}: ${draft?.progress ?? task.progress}%`}
 *     </GanttBarOverlay>
 *   );
 * }
 * ```
 */
export function GanttBarOverlay<TData = unknown>(
  props: GanttBarOverlayProps<TData>,
): ReactElement | null {
  const { task, placement = 'bottom', offset = 6, children, gantt, style, ...attributes } = props;
  const chart = useChartOr<GanttInstance<TData>>(gantt, 'GanttBarOverlay');
  const bar = useGanttBar<TData>(task, chart);
  const inView = useGanttState(chart, (snapshot) => isInView(snapshot, task));
  const direction = useGanttState(chart, (snapshot) => snapshot.timeline.scale.direction);
  const host = useHost(chart);
  if (bar === undefined || host === null) return null;
  const box = inView ? bar.box : undefined;
  return createPortal(
    <div style={box === undefined ? HIDDEN : LAYER}>
      <div style={box === undefined ? undefined : anchorOf(box, placement, offset, direction)}>
        <div {...attributes} key={String(task)} style={{ flex: 'none', ...style }}>
          {typeof children === 'function' ? children(bar) : children}
        </div>
      </div>
    </div>,
    host,
  );
}
