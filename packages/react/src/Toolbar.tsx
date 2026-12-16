import { inlineKey } from '@ganttlane/dom/dom-utils';
import {
  pressToolbarItem,
  toolbarClass,
  toolbarGroups,
  type ToolbarItem,
  toolbarItems,
  toolbarMove,
  type ToolbarSharedOptions,
  toolbarViewModes,
} from '@ganttlane/dom/toolbar';
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react';

import { useChartOr } from './context';
import type { GanttInstance } from './types';
import { useGanttState } from './use-gantt-state';

/**
 * The props of {@link Toolbar}.
 *
 * @typeParam TData - Type of `task.data`.
 */
export interface ToolbarProps<TData = unknown> extends ToolbarSharedOptions {
  /**
   * The chart, from `useGantt`. Without it the toolbar takes the chart of the `GanttRoot` it is in
   * (and throws outside one).
   */
  readonly gantt?: GanttInstance<TData> | undefined;
  /** The `id` of its root. */
  readonly id?: string | undefined;
  /** More classes on its root. */
  readonly className?: string | undefined;
  /** More style on its root. */
  readonly style?: CSSProperties | undefined;
}

/**
 * A toolbar for a chart (for `@ganttlane/dom` it is `createToolbar`): a button that scrolls to
 * today, a switcher of the view mode, buttons that zoom out and in one step and one that
 * fits every task. It is one tab stop; Left, Right, Home and End move between the controls. The
 * text is the chart's `strings`, the theme the chart's, and it renders on a server.
 * Its look is optional (`@ganttlane/react/toolbar.css`): without it the controls are the browser's
 * own, for the application to style.
 *
 * @typeParam TData - Type of `task.data`.
 * @param props - The chart, the controls and the view modes offered.
 * @returns The toolbar.
 *
 * @example
 * ```tsx
 * <GanttRoot defaultTasks={tasks}>
 *   <Toolbar viewModes={['day', 'week', 'month']} />
 *   <GanttChart style={{ height: 480 }} />
 * </GanttRoot>
 * ```
 */
export function Toolbar<TData = unknown>(props: ToolbarProps<TData>): ReactElement {
  const gantt = useChartOr<GanttInstance<TData>>(props.gantt, 'Toolbar');
  const { classNames } = props;
  const items = toolbarItems(props.items);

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
  const { strings } = appearance;

  const [focused, setFocused] = useState<ToolbarItem>();
  const active = focused !== undefined && items.includes(focused) ? focused : items[0];

  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const list = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-item]')];
    const from = list.indexOf(event.target as HTMLElement);
    if (from < 0) return;
    // The arrows point the way they are drawn: the controls run right to left in a chart that does.
    const key = inlineKey(event.key, direction);
    const to = toolbarMove(key, from, list.length, event.target instanceof HTMLSelectElement);
    if (to === undefined) return;
    event.preventDefault();
    list[to]?.focus();
  };

  const control = (item: ToolbarItem): ReactElement => {
    const common = {
      'data-item': item,
      tabIndex: item === active ? 0 : -1,
      onFocus: () => {
        setFocused(item);
      },
    };
    if (item === 'viewMode') {
      return (
        <select
          {...common}
          key={item}
          className={toolbarClass('select', classNames)}
          aria-label={strings.viewMode}
          value={viewMode.id}
          onChange={(event) => {
            gantt.setViewMode(event.target.value);
          }}
        >
          {toolbarViewModes(modes, viewMode, props.viewModes, strings).map((mode) => (
            <option key={mode.id} value={mode.id}>
              {mode.label}
            </option>
          ))}
        </select>
      );
    }
    const zoom = item === 'zoomIn' || item === 'zoomOut';
    const can = item === 'zoomIn' ? canZoomIn : canZoomOut;
    return (
      <button
        {...common}
        key={item}
        type="button"
        className={toolbarClass('button', classNames)}
        aria-label={zoom ? strings[item] : undefined}
        title={zoom ? strings[item] : undefined}
        aria-disabled={zoom && !can ? true : undefined}
        onClick={() => {
          pressToolbarItem(gantt, item);
        }}
      >
        {zoom ? (item === 'zoomIn' ? '+' : '−') : strings[item]}
      </button>
    );
  };

  return (
    // The keys bubble up from the controls, which take the focus: the toolbar itself does not.

    <div
      id={props.id}
      className={`${toolbarClass('root', classNames)}${props.className === undefined ? '' : ` ${props.className}`}`}
      role="toolbar"
      aria-label={strings.toolbarLabel}
      data-theme={props.theme ?? appearance.theme}
      dir={direction === 'rtl' ? 'rtl' : undefined}
      style={props.style}
      onKeyDown={move}
    >
      {toolbarGroups(items).map((group) =>
        group.length === 1 ? (
          group.map(control)
        ) : (
          <div key="zoom" className={toolbarClass('group', classNames)}>
            {group.map(control)}
          </div>
        ),
      )}
    </div>
  );
}
