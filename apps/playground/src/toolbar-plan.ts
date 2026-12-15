/**
 * What the toolbar and markers pages share (`/toolbar/`, `/react-toolbar/`, plan step 7.9): the
 * tasks, the markers and the settings of the URL (`theme=dark`, `mode`, `row` for the header row
 * height, `first=1` for a marker at the start of a month, `direction=rtl` for a chart that runs
 * right to left).
 */
import type { MarkerInput, Task } from '@ganttlane/dom';

const query = new URLSearchParams(location.search);

export const theme = query.get('theme') === 'dark' ? 'dark' : 'light';
document.body.style.background = theme === 'dark' ? '#0f141d' : '#fff';
document.body.style.colorScheme = theme;

const day = (n: number): string => `2026-03-${String(n).padStart(2, '0')}`;

export const tasks: Task[] = [
  { id: 'research', name: 'Research', start: day(2), end: day(6), progress: 100 },
  { id: 'design', name: 'Design', start: day(5), end: day(11), progress: 70 },
  { id: 'build', name: 'Build', start: day(10), end: day(20), progress: 30 },
  { id: 'test', name: 'Test', start: day(18), end: day(24) },
  { id: 'docs', name: 'Docs', start: day(20), end: day(26) },
];

export const markers: MarkerInput[] = [
  { id: 'freeze', date: day(11), edge: 'end', label: 'Design freeze', color: '#7c3aed' },
  { id: 'beta', date: day(21), label: 'Beta' },
  { id: 'code', date: day(23), label: 'Code freeze', color: '#c2410c' },
  ...(query.has('first')
    ? [{ id: 'month', date: '2026-04-01', label: 'April release', color: '#047857' }]
    : []),
];

export const options = {
  links: [{ source: 'research', target: 'design' }],
  now: () => '2026-03-09T12:00',
  timeline: { range: { start: day(1), end: '2026-04-10' } },
  ...(query.has('row') ? { layout: { headerRowHeight: Number(query.get('row')) } } : {}),
  ...(query.get('direction') === 'rtl' ? { direction: 'rtl' as const } : {}),
};

export const viewMode = query.get('mode') ?? 'day';
