// No `import '@ganttlane/react/styles.css'`: the chart is styled by this example's own sheet alone.
import './styles.css';

import { Gantt, type GanttHandle } from '@ganttlane/react';
import { useRef, useState } from 'react';

import { links, tasks } from './data';
import { options } from './options';

const VIEW_MODES = ['day', 'week', 'month'];
const HINT =
  'This example imports no default stylesheet. Click a bar (data-selected), or hover one for its handles.';

export default function Example() {
  const chart = useRef<GanttHandle>(null);
  // `viewMode` is controlled by its prop: the chart shows the one your state holds.
  const [viewMode, setViewMode] = useState<string>(options.viewMode);
  const [status, setStatus] = useState(HINT);

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here it
    // takes what the buttons and the status line leave, and never less than 400px.
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div role="toolbar">
        {VIEW_MODES.map((id) => (
          <button key={id} type="button" onClick={() => setViewMode(id)}>
            {id}
          </button>
        ))}
      </div>
      <Gantt
        ref={chart}
        // The class is what `styles.css` hangs every rule on (`.plain .gantt__bar`, …).
        className="plain"
        style={{ flex: '1 0 400px', minHeight: 0 }}
        // In React `tasks`, `links` and `viewMode` are controlled props and `defaultTasks` and
        // `defaultLinks` are where an uncontrolled chart starts (there is no `dataMode` prop).
        defaultTasks={tasks}
        defaultLinks={links}
        {...options}
        viewMode={viewMode}
        // The `selection` option selects the clicked bar; the event says what is selected now.
        onSelectionChange={([id]) => {
          const task = id === undefined ? undefined : chart.current?.getTask(id);
          setStatus(task ? `${task.name} is selected: its bar has data-selected.` : HINT);
        }}
      />
      <p>{status}</p>
    </div>
  );
}
