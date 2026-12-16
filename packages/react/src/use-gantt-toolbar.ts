import {
  pressToolbarItem,
  type ToolbarItem,
  toolbarItems,
  type ToolbarSharedOptions,
  type ToolbarViewMode,
  toolbarViewModes,
} from '@ganttlane/dom/toolbar';
import { useCallback, useSyncExternalStore } from 'react';

import { useChartOr } from './context';
import type { GanttInstance } from './types';
import { useGanttState } from './use-gantt-state';

/** One control of a toolbar, as {@link useGanttToolbar} tells it. */
export interface GanttToolbarItem {
  /** Which control it is. */
  readonly id: ToolbarItem;
  /** What it is called, in the chart's `strings` (for the zoom buttons their accessible name). */
  readonly label: string;
  /** The chart cannot do it now: a zoom button at its limit. `false` where the chart cannot tell. */
  readonly disabled: boolean;
  /**
   * Does what the control of `<Toolbar>` does. Nothing for `'viewMode'`, which is a switcher: use
   * {@link GanttToolbar.setViewMode}.
   */
  readonly press: () => void;
}

/** What {@link useGanttToolbar} gives: the state and the actions of a toolbar, with no markup. */
export interface GanttToolbar {
  /** The controls, in the order asked for. */
  readonly items: readonly GanttToolbarItem[];
  /** The view modes a switcher offers: those asked for, and always the one in use. */
  readonly viewModes: readonly ToolbarViewMode[];
  /** The id of the view mode in use. */
  readonly viewMode: string;
  /** Changes the view mode. With a controlled `viewMode` prop the chart asks its owner. */
  readonly setViewMode: (id: string) => void;
  /** The accessible name of a toolbar, from the chart's `strings`. */
  readonly label: string;
  /** The writing direction of the chart, for the order of the controls and the arrow keys. */
  readonly direction: 'ltr' | 'rtl';
}

/**
 * The options of {@link useGanttToolbar}: which controls and view modes, as `<Toolbar>` takes them,
 * and the chart.
 *
 * @typeParam TData - Type of `task.data`.
 */
export interface GanttToolbarOptions<TData = unknown> extends Pick<
  ToolbarSharedOptions,
  'items' | 'viewModes'
> {
  /** The chart, from `useGantt`. Without it the hook takes the chart of the `GanttRoot`. */
  readonly gantt?: GanttInstance<TData> | undefined;
}

/** The hook without the choice of the chart: `<Toolbar>` names itself when it finds none. */
export function useToolbarOf<TData>(
  gantt: GanttInstance<TData>,
  options: Pick<ToolbarSharedOptions, 'items' | 'viewModes'>,
): { readonly toolbar: GanttToolbar; readonly theme: string } {
  const listenTo = useCallback(
    (listener: () => void) => {
      // A chart that replaced an earlier one (a hidden `<Activity>`) publishes a snapshot.
      const offAppearance = gantt.on('appearanceChange', listener);
      const offSnapshot = gantt.subscribe(listener);
      return () => {
        offAppearance();
        offSnapshot();
      };
    },
    [gantt],
  );
  const appearance = useSyncExternalStore(listenTo, gantt.getAppearance, gantt.getAppearance);
  const modes = useGanttState(gantt, (snapshot) => snapshot.state.settings.viewModes.modes);
  const viewMode = useGanttState(gantt, (snapshot) => snapshot.viewMode);
  const direction = useGanttState(gantt, (snapshot) => snapshot.timeline.scale.direction);
  const canZoomIn = useGanttState(gantt, () => gantt.canZoomIn);
  const canZoomOut = useGanttState(gantt, () => gantt.canZoomOut);
  const { strings, theme } = appearance;
  const toolbar: GanttToolbar = {
    items: toolbarItems(options.items).map((id) => ({
      id,
      label: strings[id],
      disabled: (id === 'zoomIn' && !canZoomIn) || (id === 'zoomOut' && !canZoomOut),
      press: () => {
        pressToolbarItem(gantt, id);
      },
    })),
    viewModes: toolbarViewModes(modes, viewMode, options.viewModes, strings),
    viewMode: viewMode.id,
    setViewMode: (id) => {
      gantt.setViewMode(id);
    },
    label: strings.toolbarLabel,
    direction,
  };
  return { toolbar, theme };
}

/**
 * The state and the actions of a toolbar without any markup, for an application that draws its own
 * controls: the items in order, each with its translated label, whether it is `disabled` and
 * `press()`, and the view modes with the one in use and its setter. `<Toolbar>` is this hook and
 * the library's markup. It renders again when one of these changes, not while the chart scrolls,
 * and it works on a server.
 *
 * Undo and redo are not among the items: read `gantt.canUndo` with `useGanttState` and call
 * `gantt.undo()`.
 *
 * @typeParam TData - Type of `task.data`.
 * @param options - `items`, `viewModes` and the chart.
 * @returns The toolbar's state and actions.
 * @throws Without a `GanttRoot` and a `gantt`.
 *
 * @example
 * ```tsx
 * function Controls() {
 *   const { items, viewModes, viewMode, setViewMode, label } = useGanttToolbar();
 *   return (
 *     <div role="toolbar" aria-label={label}>
 *       {items.map((item) =>
 *         item.id === 'viewMode' ? (
 *           <select
 *             key={item.id}
 *             aria-label={item.label}
 *             value={viewMode}
 *             onChange={(event) => setViewMode(event.target.value)}
 *           >
 *             {viewModes.map((mode) => (
 *               <option key={mode.id} value={mode.id}>{mode.label}</option>
 *             ))}
 *           </select>
 *         ) : (
 *           <MyButton key={item.id} disabled={item.disabled} onClick={item.press}>
 *             {item.label}
 *           </MyButton>
 *         ),
 *       )}
 *     </div>
 *   );
 * }
 * ```
 */
export function useGanttToolbar<TData = unknown>(
  options: GanttToolbarOptions<TData> = {},
): GanttToolbar {
  const gantt = useChartOr<GanttInstance<TData>>(options.gantt, 'useGanttToolbar');
  return useToolbarOf(gantt, options).toolbar;
}
