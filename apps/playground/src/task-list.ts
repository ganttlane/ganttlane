/**
 * The task list page of the vanilla renderer (`/task-list/`, plan step 7.2): a chart and its list,
 * by hand or from `e2e/task-list.spec.ts`, whose hook is `window.__gantt`. The settings are in the
 * query string, see `task-list-plan.ts`.
 */
import '@ganttlane/dom/styles.css';
import './playground.css';

import { type ContextMenuContext, createGantt } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';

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

const plan = document.createElement('div');
plan.className = 'plan';
plan.dataset.height = settings.height;
if (settings.direction === 'rtl' || (settings.direction === 'auto' && settings.locale === 'ar')) {
  plan.dir = 'rtl';
}
plan.style.setProperty('--plan-height', `${String(PLAN_HEIGHT)}px`);
const side = document.createElement('div');
const chart = document.createElement('div');
chart.className = 'plan__chart';
plan.append(side, chart);
document.querySelector('#app')?.append(plan);

/** `menuNode=1`: a context menu that is a DOM node of the page's own, for the specs. */
function ownMenu({ task, api }: ContextMenuContext): Node {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('role', 'menuitem');
  button.textContent = 'Own action';
  button.addEventListener('click', () => {
    api.hide();
    choose(`own ${String(task.id)}`);
  });
  return button;
}

const gantt = createGantt(chart, {
  ...planOptions,
  ...planChoices(settings),
  tasks: planTasks(settings.count),
  ...(settings.links && { links: planLinks }),
  theme: settings.theme,
  direction: settings.direction,
  locale: settings.locale,
  layout: planLayout(settings.height),
  ...(settings.menu && {
    contextMenu: {
      render: ({ task }) => ({
        title: task.name,
        actions: [
          { label: 'Open details', onSelect: () => choose(`open ${String(task.id)}`) },
          { label: 'Move later', group: 'plan', disabled: true, onSelect: () => choose('move') },
          {
            label: 'Delete task',
            group: 'danger',
            destructive: true,
            onSelect: () => choose(`delete ${String(task.id)}`),
          },
        ],
      }),
    },
  }),
  ...(new URLSearchParams(location.search).has('menuNode') && {
    contextMenu: { render: ownMenu },
  }),
});
if (settings.list) {
  createTaskList(side, gantt, { columns: planColumns, cellNavigation: settings.cells });
}

(window as unknown as { __gantt: unknown }).__gantt = gantt;
