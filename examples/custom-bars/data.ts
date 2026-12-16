import type { Link, Task } from '@ganttlane/core';

export type Trade = 'Carpentry' | 'Electrics' | 'Plumbing' | 'Finishing';

/** What `task.data` holds: who does the work. The bar shows it. */
export interface Meta {
  trade: Trade;
}

// 2026-03-02 is a Monday.
export const tasks: Task<Meta>[] = [
  {
    id: 'floor',
    name: 'Floor joists',
    start: '2026-03-02',
    end: '2026-03-09',
    progress: 100,
    data: { trade: 'Carpentry' },
  },
  {
    id: 'stairs',
    name: 'Staircase',
    start: '2026-03-04',
    end: '2026-03-13',
    progress: 65,
    data: { trade: 'Carpentry' },
  },
  {
    id: 'windows',
    name: 'Roof windows',
    start: '2026-03-10',
    end: '2026-03-18',
    progress: 40,
    data: { trade: 'Carpentry' },
  },
  {
    id: 'pipes',
    name: 'Bathroom pipes',
    start: '2026-03-11',
    end: '2026-03-20',
    progress: 25,
    data: { trade: 'Plumbing' },
  },
  {
    id: 'wiring',
    name: 'Wiring',
    start: '2026-03-13',
    end: '2026-03-24',
    progress: 10,
    data: { trade: 'Electrics' },
  },
  {
    id: 'insulation',
    name: 'Insulation and boards',
    start: '2026-03-19',
    end: '2026-03-30',
    progress: 0,
    data: { trade: 'Carpentry' },
  },
  {
    id: 'plaster',
    name: 'Plaster',
    start: '2026-03-20',
    end: '2026-03-31',
    progress: 0,
    data: { trade: 'Finishing' },
  },
  {
    id: 'bathroom',
    name: 'Bathroom fittings',
    start: '2026-03-23',
    end: '2026-04-01',
    progress: 0,
    data: { trade: 'Plumbing' },
  },
  {
    id: 'lights',
    name: 'Lights',
    start: '2026-03-24',
    end: '2026-04-02',
    progress: 0,
    data: { trade: 'Electrics' },
  },
  { id: 'handover', name: 'Handover', type: 'milestone', start: '2026-04-06' },
];

export const links: Link[] = [
  { source: 'floor', target: 'windows' },
  { source: 'windows', target: 'insulation' },
  { source: 'lights', target: 'handover' },
];

/** How many trades the plan above has at work between two dates (the end is exclusive). */
export function tradesBetween(start: Date, end: Date): number {
  const at = new Set<Trade>();
  for (const task of tasks) {
    const { data, start: from, end: to = from } = task;
    if (data === undefined) continue;
    // The dates of this plan are days: a day is read as its midnight, and the last one counts.
    const first = new Date(`${String(from)}T00:00`);
    const last = new Date(`${String(to)}T00:00`);
    if (first < end && last >= start) at.add(data.trade);
  }
  return at.size;
}
