/**
 * The task list page of React (`/react-task-list/`, plan step 7.2): `/task-list/` for `<TaskList>`,
 * with the same settings and the same hook (`window.__gantt`), in `<StrictMode>`, which does
 * something in the development builds (`/dev/react-task-list/`, `/react-18/react-task-list/`).
 */
import '@ganttlane/dom/styles.css';
import './playground.css';

import { type ContextMenuContext, type Task, TaskList, useGantt } from '@ganttlane/react';
import { type CSSProperties, type ReactElement, StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

import {
  choose,
  PLAN_HEIGHT,
  planChoices,
  planColumns,
  planLayout,
  planLinks,
  planOptions,
  planSettings,
  planTasks,
} from './task-list-plan';

const settings = planSettings(location.search);
const tasks: Task[] = planTasks(settings.count);
const { viewMode, ...options } = planOptions;

/** The menu of a bar as React content, with buttons of its own. */
function Menu({ task, api }: ContextMenuContext): ReactElement {
  const pick = (what: string): void => {
    api.hide();
    choose(`${what} ${String(task.id)}`);
  };
  return (
    <div className="plan-menu">
      <strong className="gantt__popover-title">{task.name}</strong>
      <div className="gantt__popover-actions">
        <button
          type="button"
          role="menuitem"
          className="gantt__popover-action"
          onClick={() => pick('open')}
        >
          Open details
        </button>
        <button
          type="button"
          role="menuitem"
          className="gantt__popover-action"
          aria-disabled="true"
        >
          Move later
        </button>
        <div className="gantt__popover-separator" role="separator" />
        <button
          type="button"
          role="menuitem"
          className="gantt__popover-action"
          data-destructive=""
          onClick={() => pick('delete')}
        >
          Delete task
        </button>
      </div>
    </div>
  );
}

function Plan(): ReactElement {
  const gantt = useGantt({
    ...options,
    ...planChoices(settings),
    defaultViewMode: viewMode,
    defaultTasks: tasks,
    theme: settings.theme,
    direction: settings.direction,
    locale: settings.locale,
    layout: planLayout(settings.height),
    ...(settings.links && { defaultLinks: planLinks }),
    ...(settings.menu && {
      renderContextMenu: (context: ContextMenuContext) => <Menu {...context} />,
    }),
  });
  const { setContainer, slots } = gantt;
  useEffect(() => {
    (window as unknown as { __gantt: unknown }).__gantt = gantt;
  }, [gantt]);
  return (
    <div
      className="plan"
      data-height={settings.height}
      dir={
        settings.direction === 'rtl' || (settings.direction === 'auto' && settings.locale === 'ar')
          ? 'rtl'
          : undefined
      }
      style={{ '--plan-height': `${String(PLAN_HEIGHT)}px` } as CSSProperties}
    >
      {settings.list ? (
        <TaskList gantt={gantt} columns={planColumns} cellNavigation={settings.cells} />
      ) : (
        <div />
      )}
      <div ref={setContainer} className="plan__chart" />
      {slots}
    </div>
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
