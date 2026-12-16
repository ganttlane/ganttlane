import { inlineKey } from '@ganttlane/dom/dom-utils';
import {
  toolbarClass,
  toolbarGroups,
  type ToolbarItem,
  toolbarMove,
  type ToolbarSharedOptions,
} from '@ganttlane/dom/toolbar';
import { type CSSProperties, type KeyboardEvent, type ReactElement, useState } from 'react';

import { useChartOr } from './context';
import type { GanttInstance } from './types';
import { type GanttToolbarItem, useToolbarOf } from './use-gantt-toolbar';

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
 * A toolbar for a chart (the markup over {@link useGanttToolbar}; for `@ganttlane/dom` it is `createToolbar`): a button that scrolls to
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
  const { toolbar, theme } = useToolbarOf(gantt, props);
  const { direction } = toolbar;
  const items = toolbar.items.map((item) => item.id);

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

  const control = ({ id: item, label, disabled, press }: GanttToolbarItem): ReactElement => {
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
          aria-label={label}
          value={toolbar.viewMode}
          onChange={(event) => {
            toolbar.setViewMode(event.target.value);
          }}
        >
          {toolbar.viewModes.map((mode) => (
            <option key={mode.id} value={mode.id}>
              {mode.label}
            </option>
          ))}
        </select>
      );
    }
    const zoom = item === 'zoomIn' || item === 'zoomOut';
    return (
      <button
        {...common}
        key={item}
        type="button"
        className={toolbarClass('button', classNames)}
        aria-label={zoom ? label : undefined}
        title={zoom ? label : undefined}
        aria-disabled={disabled ? true : undefined}
        onClick={press}
      >
        {zoom ? (item === 'zoomIn' ? '+' : '−') : label}
      </button>
    );
  };

  return (
    // The keys bubble up from the controls, which take the focus: the toolbar itself does not.

    <div
      id={props.id}
      className={`${toolbarClass('root', classNames)}${props.className === undefined ? '' : ` ${props.className}`}`}
      role="toolbar"
      aria-label={toolbar.label}
      data-theme={props.theme ?? theme}
      dir={direction === 'rtl' ? 'rtl' : undefined}
      style={props.style}
      onKeyDown={move}
    >
      {toolbarGroups(items).map((group) => {
        const controls = toolbar.items.filter((each) => group.includes(each.id)).map(control);
        return group.length === 1 ? (
          controls
        ) : (
          <div key="zoom" className={toolbarClass('group', classNames)}>
            {controls}
          </div>
        );
      })}
    </div>
  );
}
