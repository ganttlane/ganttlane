/**
 * What the tests of the compound API share: a chart in a `GanttRoot` over four tasks and two
 * links, drawn, with its frames run by hand. Call {@link setUpRoot} in the file.
 *
 * @module
 */

import type { Link, Task } from '@ganttlane/dom';
import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';

import { useGanttContext } from '../context';
import { GanttChart, GanttRoot, type GanttRootProps } from '../GanttRoot';
import type { GanttInstance, GanttReactOptions } from '../types';
import {
  cleanUpDocument,
  createManualFrames,
  type ManualFrames,
  renderInto,
  stubScrollerSize,
} from './index';

export const TASKS: Task[] = [
  { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06', progress: 10 },
  { id: 'g', name: 'Group', start: '2026-03-09', end: '2026-03-20' },
  { id: 'g1', name: 'Child one', parentId: 'g', start: '2026-03-09', end: '2026-03-11' },
  { id: 'p', name: 'Plan', type: 'placeholder' },
];

export const LINKS: Link[] = [
  { id: 'ag', source: 'a', target: 'g1' },
  { id: 'ap', source: 'a', target: 'p' },
];

export const root: { frames: ManualFrames } = { frames: createManualFrames() };

/** A chart 600 by 200 with fake timers, cleaned up after each test. */
export function setUpRoot(): void {
  beforeEach(() => {
    root.frames = createManualFrames();
    vi.useFakeTimers();
    stubScrollerSize(600, 200);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    cleanUpDocument();
  });
}

export const options = (more: Partial<GanttReactOptions> = {}): GanttRootProps => ({
  defaultTasks: TASKS,
  defaultLinks: LINKS,
  calendar: { weekends: [] },
  scroll: { initial: 'start', behavior: 'instant' },
  layout: { rowHeight: 40, barHeight: 24, headerRowHeight: 25 },
  renderer: { frames: root.frames },
  ...more,
});

/** Runs what the browser or the application would, and what React then does. */
export const run = (work: () => void): Promise<void> =>
  act(() => {
    work();
    return Promise.resolve();
  });

/** Runs one frame of the renderer. */
export const frame = (): Promise<void> =>
  run(() => {
    root.frames.step();
  });

/** Renders `ui` below a root with a chart and draws it. */
export async function below(
  ui: ReactNode,
  props: Partial<GanttRootProps> = {},
  strict = false,
): Promise<{
  readonly view: Awaited<ReturnType<typeof renderInto>>;
  readonly gantt: () => GanttInstance;
  /** The same root again with another `ui`. */
  readonly again: (next: ReactNode, more?: Partial<GanttRootProps>) => Promise<void>;
}> {
  const grabbed: { gantt?: GanttInstance } = {};
  const grab = (gantt: GanttInstance): void => {
    grabbed.gantt = gantt;
  };
  function Grab(): null {
    grab(useGanttContext());
    return null;
  }
  // The options once: `renderer` is read when the chart is made.
  const given = { ...options(), ...props };
  const tree = (next: ReactNode, more: Partial<GanttRootProps> = {}) => (
    <GanttRoot {...given} {...more}>
      <Grab />
      <GanttChart />
      {next}
    </GanttRoot>
  );
  const view = await renderInto(tree(ui), { strict });
  await frame();
  return {
    view,
    gantt: () => {
      if (grabbed.gantt === undefined) throw new Error('No chart yet');
      return grabbed.gantt;
    },
    again: (next, more) => view.render(tree(next, more)),
  };
}
