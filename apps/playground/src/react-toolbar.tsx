/**
 * The toolbar and markers page of React (`/react-toolbar/`, plan step 7.9): `/toolbar/` for
 * `<Toolbar>`, with the same settings and the same hook (`window.__gantt`), in `<StrictMode>`.
 */
import '@ganttlane/dom/styles.css';
import '@ganttlane/dom/toolbar.css';
import './playground.css';

import { GanttChart, GanttRoot, TaskList, Toolbar, useGanttContext } from '@ganttlane/react';
import { type ReactElement, StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

import { markers, options, tasks, theme, viewMode } from './toolbar-plan';

/** Puts the chart on `window`, for the tests. */
function Hook(): null {
  const gantt = useGanttContext();
  useEffect(() => {
    (window as unknown as { __gantt: unknown }).__gantt = gantt;
  }, [gantt]);
  return null;
}

function Plan(): ReactElement {
  return (
    <GanttRoot
      {...options}
      defaultTasks={tasks}
      defaultViewMode={viewMode}
      markers={markers}
      theme={theme}
    >
      <Hook />
      <div className="plan-page">
        <div className="plan-page__bar">
          <Toolbar />
        </div>
        <div className="plan-page__plan">
          <div className="plan-page__side">
            <TaskList width={140} />
          </div>
          <GanttChart className="plan-page__chart" />
        </div>
      </div>
    </GanttRoot>
  );
}

const app = document.querySelector('#app');
if (app) {
  createRoot(app).render(
    <StrictMode>
      <Plan />
    </StrictMode>,
  );
}
