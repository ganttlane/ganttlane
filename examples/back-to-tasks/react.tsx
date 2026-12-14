import '@ganttlane/react/styles.css';

import { Gantt, type GanttHandle } from '@ganttlane/react';
import { useRef, useState } from 'react';

import { links, tasks } from './data';
import { options } from './options';

export default function Example() {
  const chart = useRef<GanttHandle>(null);
  const [shown, setShown] = useState<boolean>(options.display.backToTasks);
  const { viewMode, ...rest } = options;

  return (
    <>
      <div role="toolbar">
        {/* A stretch with nothing planned in it: the button appears there. */}
        <button type="button" onClick={() => chart.current?.scrollToDate('2026-06-15')}>
          June
        </button>
        <label>
          <input
            type="checkbox"
            checked={shown}
            onChange={(event) => {
              setShown(event.target.checked);
            }}
          />{' '}
          Back to tasks button
        </label>
      </div>
      <Gantt
        ref={chart}
        // The chart fills its container and scrolls inside it, so the container needs a height.
        style={{ height: 300 }}
        // The chart owns the data (uncontrolled): these are where it starts.
        defaultTasks={tasks}
        defaultLinks={links}
        defaultViewMode={viewMode}
        {...rest}
        display={{ backToTasks: shown }}
      />
    </>
  );
}
