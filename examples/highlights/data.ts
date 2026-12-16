import type { Link, Task } from '@ganttlane/core';

// March 2026 (the 2nd is a Monday), an installation of solar panels. The days marked in
// `options.ts` (an offsite, two demo days, an order freeze, the Fridays and a holiday on Friday the
// 20th) fall in the middle of it. No task starts or ends on the holiday: that would be a scheduling
// conflict, which the chart draws on the bar.
export const tasks: Task[] = [
  { id: 'survey', name: 'Roof survey', start: '2026-03-02', end: '2026-03-06', progress: 100 },
  { id: 'design', name: 'System design', start: '2026-03-09', end: '2026-03-13', progress: 100 },
  { id: 'permit', name: 'Building permit', start: '2026-03-09', end: '2026-03-18', progress: 100 },
  { id: 'grid', name: 'Grid application', start: '2026-03-09', end: '2026-03-27', progress: 40 },
  { id: 'panels', name: 'Panel order', start: '2026-03-16', end: '2026-03-19', progress: 60 },
  { id: 'inverter', name: 'Inverter order', start: '2026-03-16', end: '2026-03-25', progress: 30 },
  { id: 'scaffold', name: 'Scaffolding', start: '2026-03-19', end: '2026-03-23' },
  { id: 'rails', name: 'Roof rails', start: '2026-03-24', end: '2026-03-25' },
  { id: 'mounting', name: 'Panel mounting', start: '2026-03-26', end: '2026-03-27' },
  { id: 'wiring', name: 'Wiring', start: '2026-03-26', end: '2026-03-27' },
  { id: 'inspection', name: 'Inspection', start: '2026-03-30', end: '2026-03-30' },
  { id: 'switch-on', name: 'Switch-on', type: 'milestone', start: '2026-03-31' },
  { id: 'rebate', name: 'Rebate claim', start: '2026-03-23', end: '2026-04-03' },
];

export const links: Link[] = [
  { source: 'survey', target: 'design' },
  { source: 'design', target: 'panels' },
  { source: 'design', target: 'inverter' },
  { source: 'permit', target: 'scaffold' },
  { source: 'scaffold', target: 'rails' },
  { source: 'rails', target: 'mounting' },
  { source: 'inverter', target: 'wiring' },
  { source: 'wiring', target: 'inspection' },
  { source: 'inspection', target: 'switch-on' },
];
