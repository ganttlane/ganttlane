import type { ViewMode } from '@ganttlane/dom';

/** The seven presets, by the id that `viewMode` and `setViewMode` take. */
export const VIEW_MODES = [
  'hour',
  'quarter-day',
  'half-day',
  'day',
  'week',
  'month',
  'year',
] as const;

/**
 * Says what a view mode is: its name, the zoom (pixels per day) and the default snap step of a drag.
 *
 * @param viewMode - The `ViewMode` that `onViewModeChange` passes, or the one the snapshot holds.
 * @param pxPerDay - The zoom now in use. It differs from `viewMode.pxPerDay` after `zoomTo`, and
 * where the chart took the nearest zoom level (quarter-day and half-day here).
 * @returns A sentence.
 */
export function describe(viewMode: ViewMode, pxPerDay: number): string {
  const shown = `${String(Number(pxPerDay.toFixed(2)))} px per day`;
  const zoom =
    pxPerDay === viewMode.pxPerDay
      ? shown
      : `${shown} (the mode asks for ${String(viewMode.pxPerDay)})`;
  const snap = typeof viewMode.snap === 'string' ? viewMode.snap : 'its own step';
  return `${viewMode.label ?? viewMode.id}: ${zoom}, a drag snaps to ${snap}`;
}

/**
 * The zoom a step of the buttons leads to. `zoomTo` takes any positive number of pixels per day
 * and shows the nearest zoom level, so use a factor of 1.5 or more: a smaller step may round back
 * to the level in use. The buttons stay between a hairline year and a very wide hour.
 *
 * @param pxPerDay - The zoom now in use.
 * @param factor - Above 1 to zoom in, below 1 to zoom out.
 * @returns The new zoom.
 */
export function zoomed(pxPerDay: number, factor: number): number {
  return Math.min(Math.max(pxPerDay * factor, 0.5), 4800);
}
