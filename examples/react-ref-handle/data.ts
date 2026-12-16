import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. Twelve tasks over seven weeks: more than the chart shows at once, on both
// axes, so that the scroll buttons have somewhere to go.
export const tasks: Task[] = [
  {
    id: 'reading',
    name: 'Literature review',
    start: '2026-03-02',
    end: '2026-03-06',
    progress: 100,
  },
  { id: 'design', name: 'Design', start: '2026-03-09', end: '2026-03-13', progress: 60 },
  { id: 'pilot', name: 'Pilot', start: '2026-03-16', end: '2026-03-20', progress: 30 },
  { id: 'ethics', name: 'Ethics approval', start: '2026-03-02', end: '2026-03-13', progress: 80 },
  { id: 'recruit', name: 'Recruitment', start: '2026-03-09', end: '2026-03-20', progress: 40 },
  { id: 'datasets', name: 'Data plan', start: '2026-03-04', end: '2026-03-10', progress: 70 },
  { id: 'survey', name: 'Survey tools', start: '2026-03-11', end: '2026-03-18', progress: 20 },
  { id: 'lab', name: 'Lab booking', start: '2026-03-12', end: '2026-03-19' },
  { id: 'fieldwork', name: 'Fieldwork', start: '2026-03-30', end: '2026-04-10' },
  { id: 'writing', name: 'Methods write-up', start: '2026-04-06', end: '2026-04-17' },
  { id: 'analysis', name: 'Analysis', start: '2026-04-13', end: '2026-04-17' },
  { id: 'report', name: 'Report', type: 'milestone', start: '2026-04-20' },
];

export const links: Link[] = [
  { source: 'reading', target: 'design' },
  { source: 'design', target: 'pilot' },
  { source: 'datasets', target: 'survey' },
  { source: 'pilot', target: 'fieldwork' },
  { source: 'recruit', target: 'fieldwork' },
  { source: 'fieldwork', target: 'analysis' },
  { source: 'analysis', target: 'report' },
  { source: 'writing', target: 'report' },
];
