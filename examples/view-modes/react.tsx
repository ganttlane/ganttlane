import '@ganttlane/react/styles.css';

import { Gantt, type GanttHandle } from '@ganttlane/react';
import { useRef, useState } from 'react';

import { links, tasks } from './data';
import { describe, VIEW_MODES, zoomed } from './helpers';
import { options } from './options';

export default function Example() {
  const chart = useRef<GanttHandle>(null);
  // `viewMode` is controlled by its prop: the chart shows the one your state holds.
  const [viewMode, setViewMode] = useState<string>(options.viewMode);
  const [status, setStatus] = useState('Pick a view mode, or zoom in and out.');

  // `zoomTo` sets the pixels per day of the view mode in use, keeping the date in the middle.
  // Another view mode starts again from its own preset.
  const zoom = (factor: number): void => {
    const gantt = chart.current;
    if (!gantt) return;
    gantt.zoomTo(zoomed(gantt.core.getSnapshot().timeline.scale.pxPerDay, factor));
    const { viewMode: mode, timeline } = gantt.core.getSnapshot();
    setStatus(describe(mode, timeline.scale.pxPerDay));
  };

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here
    // it takes what the toolbar and the status line leave, and never less than 470px.
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div role="toolbar">
        <label>
          View mode{' '}
          <select
            value={viewMode}
            onChange={(event) => {
              setViewMode(event.target.value);
            }}
          >
            {VIEW_MODES.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => zoom(2)}>
          Zoom in
        </button>
        <button type="button" onClick={() => zoom(0.5)}>
          Zoom out
        </button>
      </div>
      <Gantt
        ref={chart}
        style={{ flex: '1 0 470px', minHeight: 0 }}
        // The chart owns the data (uncontrolled): these are where it starts.
        defaultTasks={tasks}
        defaultLinks={links}
        {...options}
        viewMode={viewMode}
        // The view mode in use changed: the handler gets the `ViewMode` itself. The new scale is in
        // the snapshot right after the handler.
        onViewModeChange={(mode) => {
          queueMicrotask(() => {
            const scale = chart.current?.core.getSnapshot().timeline.scale;
            setStatus(describe(mode, scale?.pxPerDay ?? mode.pxPerDay));
          });
        }}
      />
      <p>{status}</p>
    </div>
  );
}
