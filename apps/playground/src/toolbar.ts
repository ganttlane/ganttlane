/**
 * The toolbar and markers page (`/toolbar/`, plan step 7.9): a toolbar above a chart and its task
 * list. `theme=dark` for the dark theme. The hook for tests is `window.__gantt`.
 */
import '@ganttlane/dom/styles.css';
import './playground.css';

import { createGantt, type MarkerInput, type Task } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';
import { createToolbar } from '@ganttlane/dom/toolbar';

const query = new URLSearchParams(location.search);
const theme = query.get('theme') === 'dark' ? 'dark' : 'light';
document.body.style.background = theme === 'dark' ? '#0f141d' : '#fff';
document.body.style.colorScheme = theme;

const day = (n: number): string => `2026-03-${String(n).padStart(2, '0')}`;
const tasks: Task[] = [
  { id: 'research', name: 'Research', start: day(2), end: day(6), progress: 100 },
  { id: 'design', name: 'Design', start: day(5), end: day(11), progress: 70 },
  { id: 'build', name: 'Build', start: day(10), end: day(20), progress: 30 },
  { id: 'test', name: 'Test', start: day(18), end: day(24) },
  { id: 'docs', name: 'Docs', start: day(20), end: day(26) },
];
const markers: MarkerInput[] = [
  { id: 'freeze', date: day(11), edge: 'end', label: 'Design freeze', color: '#7c3aed' },
  { id: 'beta', date: day(21), label: 'Beta' },
  { id: 'code', date: day(23), label: 'Code freeze', color: '#c2410c' },
];

if (query.has('first')) {
  markers.push({ id: 'month', date: '2026-04-01', label: 'April release', color: '#047857' });
}

const bar = document.createElement('div');
bar.style.marginBottom = '8px';
const plan = document.createElement('div');
plan.style.display = 'flex';
plan.style.height = '330px';
const side = document.createElement('div');
side.style.flex = 'none';
const chart = document.createElement('div');
chart.style.cssText = 'flex: 1; min-width: 0';
plan.append(side, chart);
document.querySelector('#app')?.append(bar, plan);

const gantt = createGantt(chart, {
  tasks,
  links: [{ source: 'research', target: 'design' }],
  markers,
  theme,
  viewMode: query.get('mode') ?? 'day',
  ...(query.get('mode') === 'one'
    ? {
        viewModes: [
          {
            id: 'one',
            unit: 'day',
            pxPerDay: 40,
            headers: [{ unit: 'day', format: { day: 'numeric' } }],
          },
        ],
      }
    : {}),
  ...(query.has('row') ? { layout: { headerRowHeight: Number(query.get('row')) } } : {}),
  now: () => '2026-03-09T12:00',
  timeline: { range: { start: day(1), end: '2026-04-10' } },
});
createTaskList(side, gantt, { width: 140 });
createToolbar(bar, gantt);

(window as unknown as { __gantt: unknown }).__gantt = gantt;
