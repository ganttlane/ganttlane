import '@ganttlane/react/styles.css';

import { Gantt } from '@ganttlane/react';
import { useState } from 'react';

import { links, tasks } from './data';
import { MARKERS, options } from './options';

export default function Example() {
  const [shown, setShown] = useState(true);

  return (
    <>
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
        // The chart fills its container and scrolls inside it, so the container needs a height.
        style={{ height: 340 }}
        // The chart owns the data (uncontrolled): these are where it starts.
        defaultTasks={tasks}
        defaultLinks={links}
        {...options}
        // A list is replaced as a whole.
        markers={shown ? MARKERS : []}
      />
    </>
  );
}
