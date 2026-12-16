import '@ganttlane/react/styles.css';

import { Gantt } from '@ganttlane/react';
import { useState } from 'react';

import { links, tasks } from './data';
import { MARKERS, options } from './options';

export default function Example() {
  const [shown, setShown] = useState(true);
  // In React `viewMode` is a controlled prop, and `defaultViewMode` is its uncontrolled twin: here
  // nothing changes the view mode, so the chart owns it and starts from the option.
  const { viewMode, ...rest } = options;

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here
    // it takes what the checkbox leaves, and never less than 340px.
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div role="toolbar" aria-label="Markers">
        <label>
          <input
            type="checkbox"
            checked={shown}
            onChange={(event) => {
              setShown(event.target.checked);
            }}
          />{' '}
          Markers
        </label>
      </div>
      <Gantt
        style={{ flex: '1 0 340px', minHeight: 0 }}
        // The chart owns the data (uncontrolled): these are where it starts.
        defaultTasks={tasks}
        defaultLinks={links}
        defaultViewMode={viewMode}
        {...rest}
        // A list is replaced as a whole.
        markers={shown ? MARKERS : []}
      />
    </div>
  );
}
