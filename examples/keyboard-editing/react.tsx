import '@ganttlane/react/styles.css';

import { type ChangeSet, Gantt } from '@ganttlane/react';
import { useState } from 'react';

import { links, tasks } from './data';
import { options } from './options';

/** What the list shows of a change set: the reason and the tasks it moved. */
const line = (changeSet: ChangeSet): string =>
  `${changeSet.reason}: ${changeSet.changes.map((change) => String(change.id)).join(', ')}`;

export default function Example() {
  const [received, setReceived] = useState<string[]>([]);
  const { viewMode, ...rest } = options;

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here it
    // takes what the list of changes leaves of the page's box, and never less than 300px.
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Gantt
        {...rest}
        defaultViewMode={viewMode}
        // `tasks` and `links` are controlled props: these are where the chart starts.
        defaultTasks={tasks}
        defaultLinks={links}
        style={{ flex: '1 0 300px', minHeight: 0 }}
        // Every arrow key press that changed something, like a drag, arrives here once.
        onTasksChange={(changeSet) => {
          setReceived((before) => [line(changeSet), ...before]);
        }}
      />
      <p>onTasksChange received:</p>
      <ol>
        {received.map((text, index) => (
          <li key={received.length - index}>{text}</li>
        ))}
      </ol>
    </div>
  );
}
