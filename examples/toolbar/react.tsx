import '@ganttlane/react/styles.css';

import { GanttChart, GanttRoot, Toolbar } from '@ganttlane/react';

import { links, tasks } from './data';
import { options, toolbarOptions } from './options';

export default function Example() {
  return (
    // The chart of a GanttRoot is shared: the toolbar takes it from there.
    <GanttRoot defaultTasks={tasks} defaultLinks={links} {...options}>
      {/* The chart fills its container and scrolls inside it, so the container needs a height.
          Here it takes what the toolbar leaves of the page's box, and never less than 340px. */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Toolbar {...toolbarOptions} />
        <GanttChart style={{ flex: '1 0 340px', minHeight: 0 }} />
      </div>
    </GanttRoot>
  );
}
