import '@ganttlane/react/styles.css';

import { GanttChart, GanttRoot, Toolbar } from '@ganttlane/react';

import { links, tasks } from './data';
import { options, toolbarOptions } from './options';

export default function Example() {
  return (
    // The chart of a GanttRoot is shared: the toolbar takes it from there.
    <GanttRoot defaultTasks={tasks} defaultLinks={links} {...options}>
      <Toolbar {...toolbarOptions} />
      {/* The chart fills its container and scrolls inside it, so the container needs a height. */}
      <GanttChart style={{ height: 340 }} />
    </GanttRoot>
  );
}
