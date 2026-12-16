/**
 * React components and hooks for gantt charts built on `@ganttlane/core`: a `<Gantt>` component
 * (with a `ref` handle and `ReactNode` slots for the tooltip, the menus, the bars and the header)
 * and the `useGantt` / `useGanttState` hooks, over the vanilla renderer of `@ganttlane/dom`, and
 * the pieces to compose a chart with components of your own: `GanttRoot`, `GanttChart`,
 * `TaskList`, `Toolbar`, `GanttBarOverlay`, `useGanttBar`, `useGanttLink`, `useGanttToolbar`.
 *
 * Everything here is client code: the built entry starts with `'use client'`, put there by the
 * `banner` of `tsdown.config.ts`. A directive written in this file would be dropped from the
 * bundle's other modules and is reported by Rolldown, and the build fails on a warning. What is
 * not client code (`patchTasks` and the types) is also at `@ganttlane/react/core`, without the
 * directive (`./core`).
 *
 * @packageDocumentation
 */

export { useGanttContext } from './context';
export { Gantt } from './Gantt';
export type { GanttBarOverlayPlacement, GanttBarOverlayProps } from './GanttBarOverlay';
export { GanttBarOverlay } from './GanttBarOverlay';
export type { GanttChartProps, GanttRootProps } from './GanttRoot';
export { GanttChart, GanttRoot } from './GanttRoot';
export type { SlotKind, SlotRender } from './slots';
export type { TaskListColumn, TaskListProps } from './TaskList';
export { TaskList } from './TaskList';
export type { ToolbarProps } from './Toolbar';
export { Toolbar } from './Toolbar';
export type {
  ExpandedKeys,
  GanttControlledProps,
  GanttDataAttributes,
  GanttHandle,
  GanttInstance,
  GanttProps,
  GanttReactOptions,
  GanttSlotProps,
  SnapshotSource,
} from './types';
export { useGantt } from './use-gantt';
export type { GanttBar, GanttBarBox, GanttBarDraft } from './use-gantt-bar';
export { useGanttBar } from './use-gantt-bar';
export type { GanttLink } from './use-gantt-link';
export { useGanttLink } from './use-gantt-link';
export { useGanttState } from './use-gantt-state';
export type { GanttToolbar, GanttToolbarItem, GanttToolbarOptions } from './use-gantt-toolbar';
export { useGanttToolbar } from './use-gantt-toolbar';
export type {
  TaskListClassNames,
  TaskListColumnBase,
  TaskListPart,
  TaskListRowHandlers,
  TaskListSharedOptions,
  TaskListStrings,
} from '@ganttlane/dom/task-list';
export type {
  ToolbarClassNames,
  ToolbarItem,
  ToolbarPart,
  ToolbarSharedOptions,
  ToolbarViewMode,
} from '@ganttlane/dom/toolbar';

// What controlled data needs, `patchTasks`, and the types of the data you
// give and the events you get: the entry without the client directive, see `./core`.
export * from './core';
