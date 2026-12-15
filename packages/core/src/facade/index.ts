/**
 * The headless facade: `createGanttCore`
 * composes every core module into one chart instance with options, public `Date`-based records
 * and events, methods for applications and a memoized snapshot plus viewport and interaction
 * input for renderers. It is the top layer of core: it may import every module, and no module
 * imports it.
 *
 * @module
 */

export { createGanttCore } from './core';
export type { OptionIssue, OptionIssueCode } from './options';
export type {
  ConnectResult,
  DateRange,
  DirectionOption,
  GanttCalendarOptions,
  GanttCore,
  GanttCoreOptions,
  GanttCoreOptionsPatch,
  GanttEditSession,
  GanttEventHandlers,
  GanttEventMap,
  GanttEventName,
  GanttHandlers,
  GanttHierarchyOptions,
  GanttIssues,
  GanttRow,
  GanttSelection,
  GanttSnapshot,
  HistoryOption,
  LayoutMetrics,
  NudgeRefusedResult,
  NudgeResult,
  RangeChangeInfo,
  RendererEffect,
  RowWindow,
  ScrollBehaviorOption,
  ScrollInfo,
  ScrollPosition,
  ScrollRequest,
  ScrollRequestReason,
  ScrollToDateOptions,
  ScrollToPosition,
  ScrollToTaskOptions,
  SelectionOptions,
  SetViewModeOptions,
  TaskDates,
  TaskRecord,
  TaskUpdate,
  UpdateRejectedResult,
  UpdateTaskOptions,
  UpdateTaskResult,
  ViewportSize,
  WeekStartOption,
  ZoomOptions,
  ZoomToFitOptions,
  ZoomToFitTarget,
  ZoomToOptions,
} from './types';
