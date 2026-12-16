import '@ganttlane/react/styles.css';
import './styles.css';

import {
  GanttBarOverlay,
  GanttChart,
  GanttRoot,
  TaskList,
  useGanttContext,
  useGanttState,
  useGanttToolbar,
} from '@ganttlane/react';

import { links, tasks } from './data';
import { options } from './options';

const VIEW_MODES = ['day', 'week', 'month'];
const ITEMS = ['today', 'viewMode', 'zoomToFit'] as const;
const day = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });

/**
 * A toolbar with controls of the application's own. It has no props: `useGanttToolbar` gives what
 * `<Toolbar>` would draw, without the markup (names, what is disabled, what a press does, the view
 * modes), and the history comes from the instance through `useGanttContext`.
 */
function Toolbar() {
  const gantt = useGanttContext();
  const toolbar = useGanttToolbar({ items: ITEMS, viewModes: VIEW_MODES });
  // History is read from the instance; it changes together with the snapshot.
  const canUndo = useGanttState(() => gantt.canUndo);
  const canRedo = useGanttState(() => gantt.canRedo);

  return (
    <div className="compound-toolbar" role="group" aria-label={toolbar.label}>
      {toolbar.items.map((item) =>
        item.id === 'viewMode' ? (
          <label key={item.id}>
            {item.label}{' '}
            <select
              value={toolbar.viewMode}
              onChange={(event) => {
                toolbar.setViewMode(event.target.value);
              }}
            >
              {toolbar.viewModes.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            onClick={() => {
              item.press();
            }}
          >
            {item.label}
          </button>
        ),
      )}
      <button
        type="button"
        disabled={!canUndo}
        onClick={() => {
          gantt.undo();
        }}
      >
        Undo
      </button>
      <button
        type="button"
        disabled={!canRedo}
        onClick={() => {
          gantt.redo();
        }}
      >
        Redo
      </button>
    </div>
  );
}

/**
 * A panel that follows the selected task. `<GanttBarOverlay>` places it under the bar and keeps it
 * there while the chart scrolls and the bar is dragged, and hides it while the bar is out of view.
 * Its function child gets what `useGanttBar` returns: the task and its draft (the dates and
 * progress the chart shows while the bar is dragged).
 */
function TaskPanel() {
  const id = useGanttState((snapshot) => snapshot.selection.tasks[0]);

  return (
    <GanttBarOverlay task={id} className="compound-overlay">
      {({ task, draft, isDragging }) => {
        const start = draft?.start ?? task.start;
        const end = draft?.end ?? task.end;
        const progress = draft?.progress ?? task.progress;
        return (
          <aside className="compound-panel" data-dragging={isDragging ? '' : undefined}>
            <strong>{task.name}</strong>
            {start && end ? `${day.format(start)} to ${day.format(end)}` : 'No dates'}
            <br />
            {Math.round(progress)}% done{isDragging ? ', being dragged' : ''}
          </aside>
        );
      }}
    </GanttBarOverlay>
  );
}

export default function Example() {
  // `viewMode` is a controlled prop in React: the toolbar changes it through the chart, so the
  // chart starts from `defaultViewMode` and owns the mode.
  const { viewMode, ...rest } = options;

  return (
    <GanttRoot {...rest} defaultViewMode={viewMode} defaultTasks={tasks} defaultLinks={links}>
      <div className="compound">
        <Toolbar />
        <div className="compound-split">
          <TaskList />
          <GanttChart className="compound-chart" />
          <TaskPanel />
        </div>
      </div>
    </GanttRoot>
  );
}
