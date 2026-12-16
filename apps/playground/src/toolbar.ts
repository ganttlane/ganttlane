/**
 * The toolbar and markers page (`/toolbar/`, plan step 7.9): a toolbar above a chart and its task
 * list. The settings are in `toolbar-plan.ts`; the hook for tests is `window.__gantt`.
 */
import '@ganttlane/dom/styles.css';
import '@ganttlane/dom/toolbar.css';
import './playground.css';

import { createGantt } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';
import { createToolbar } from '@ganttlane/dom/toolbar';

import { markers, options, tasks, theme, viewMode } from './toolbar-plan';

const element = (className: string): HTMLDivElement => {
  const div = document.createElement('div');
  div.className = className;
  return div;
};
const page = element('plan-page');
const bar = element('plan-page__bar');
const plan = element('plan-page__plan');
const side = element('plan-page__side');
const chart = element('plan-page__chart');
plan.append(side, chart);
page.append(bar, plan);
document.querySelector('#app')?.append(page);

const gantt = createGantt(chart, { ...options, tasks, markers, theme, viewMode });
createTaskList(side, gantt, { width: 140 });
createToolbar(bar, gantt);

(window as unknown as { __gantt: unknown }).__gantt = gantt;
