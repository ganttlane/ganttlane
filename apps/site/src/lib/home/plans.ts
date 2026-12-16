import type { Link, Task } from '@ganttlane/core';

/**
 * The plans of the charts of the home page. They are data of the page, not of an example: the
 * examples change for reasons of their own. 2026-03-02 is a Monday, and every task starts and ends
 * on a working day, so nothing is in conflict when the page opens.
 */

/** "Today" of the charts, a day inside the plans: the same picture whenever the page is read. */
export const NOW = '2026-03-18';

/** The first chart: fitting out an office, a chain in which one delay reaches the opening. */
export const office = {
  tasks: [
    { id: 'design', name: 'Design', start: '2026-03-02', end: '2026-03-06', progress: 100 },
    { id: 'permits', name: 'Permits', start: '2026-03-09', end: '2026-03-17', progress: 90 },
    { id: 'walls', name: 'Walls', start: '2026-03-18', end: '2026-03-24', progress: 20 },
    { id: 'wiring', name: 'Wiring', start: '2026-03-25', end: '2026-03-31' },
    {
      id: 'orders',
      name: 'Furniture orders',
      start: '2026-03-12',
      end: '2026-03-27',
      progress: 40,
    },
    { id: 'painting', name: 'Painting', start: '2026-04-01', end: '2026-04-07' },
    { id: 'network', name: 'Network', start: '2026-04-01', end: '2026-04-06' },
    { id: 'furnish', name: 'Furnishing', start: '2026-04-08', end: '2026-04-13' },
    { id: 'opening', name: 'Opening', type: 'milestone', start: '2026-04-14' },
  ] satisfies Task[],
  links: [
    { source: 'design', target: 'permits' },
    { source: 'permits', target: 'walls' },
    { source: 'walls', target: 'wiring' },
    { source: 'wiring', target: 'painting' },
    { source: 'wiring', target: 'network' },
    { source: 'orders', target: 'furnish' },
    { source: 'painting', target: 'furnish' },
    { source: 'furnish', target: 'opening' },
  ] satisfies Link[],
};

/**
 * The work calendar: tasks that last a number of working days, whatever days those are. None starts
 * on a day that the boxes of the block can turn off.
 */
export const shifts: Task[] = [
  { id: 'a', name: '5 working days', start: '2026-06-04', duration: 5 },
  { id: 'b', name: '3 working days', start: '2026-06-09', duration: 3 },
  { id: 'c', name: '6 working days', start: '2026-06-11', duration: 6 },
  { id: 'd', name: '4 working days', start: '2026-06-08', duration: 4 },
];

/** The four link types around one task, Write. */
export const issue = {
  tasks: [
    { id: 'plan', name: 'Plan', start: '2026-03-09', end: '2026-03-10' },
    { id: 'write', name: 'Write', start: '2026-03-11', end: '2026-03-17' },
    { id: 'draw', name: 'Illustrate', start: '2026-03-11', end: '2026-03-13' },
    { id: 'edit', name: 'Edit', start: '2026-03-13', end: '2026-03-17' },
    { id: 'print', name: 'Print', start: '2026-03-18', end: '2026-03-20' },
  ] satisfies Task[],
  links: [
    { source: 'write', target: 'plan', type: 'SF' },
    { source: 'write', target: 'draw', type: 'SS' },
    { source: 'write', target: 'edit', type: 'FF' },
    { source: 'write', target: 'print', type: 'FS' },
  ] satisfies Link[],
};

/** The plan the themes are tried on: groups, progress, milestones and days off to colour. */
export const conference = {
  tasks: [
    { id: 'programme', name: 'Programme', start: '2026-03-02', end: '2026-03-13', progress: 80 },
    {
      id: 'call',
      name: 'Open call',
      parentId: 'programme',
      start: '2026-03-02',
      end: '2026-03-06',
      progress: 100,
    },
    {
      id: 'choose',
      name: 'Selection',
      parentId: 'programme',
      start: '2026-03-09',
      end: '2026-03-13',
      progress: 60,
    },
    { id: 'published', name: 'Published', type: 'milestone', start: '2026-03-16' },
    { id: 'venue', name: 'Venue', start: '2026-03-10', end: '2026-03-25', progress: 35 },
    {
      id: 'hall',
      name: 'Book the hall',
      parentId: 'venue',
      start: '2026-03-10',
      end: '2026-03-17',
      progress: 70,
    },
    {
      id: 'catering',
      name: 'Catering',
      parentId: 'venue',
      start: '2026-03-18',
      end: '2026-03-25',
    },
    { id: 'tickets', name: 'Ticket sales', start: '2026-03-17', end: '2026-03-27', progress: 10 },
    { id: 'doors', name: 'Doors', type: 'milestone', start: '2026-03-30' },
  ] satisfies Task[],
  links: [
    { source: 'call', target: 'choose' },
    { source: 'choose', target: 'published' },
    { source: 'published', target: 'tickets' },
    { source: 'hall', target: 'catering' },
    { source: 'tickets', target: 'doors' },
  ] satisfies Link[],
};

const ROOMS = ['Lobby', 'Kitchen', 'Studio', 'Archive', 'Workshop', 'Roof'] as const;
const STEPS = ['Survey', 'Strip out', 'Build', 'Finish', 'Hand over'] as const;

/** The date `n` working days after Monday 2026-01-05, as `'YYYY-MM-DD'`. */
function workingDay(n: number): string {
  const days = Math.floor(n / 5) * 7 + (n % 5);
  return new Date(Date.UTC(2026, 0, 5 + days)).toISOString().slice(0, 10);
}

/**
 * A plan of `count` tasks, the same every time: chains of five linked steps. Each chain takes five
 * weeks and starts in one of the first six, so that every row has its bar in the same eleven weeks.
 *
 * @param count - How many tasks.
 * @returns The tasks (`t1` … `t<count>`) and their links.
 */
export function largePlan(count: number): { tasks: Task[]; links: Link[] } {
  const tasks: Task[] = [];
  const links: Link[] = [];
  let day = 0;
  for (let index = 0; index < count; index++) {
    const chain = Math.floor(index / STEPS.length);
    const step = index % STEPS.length;
    if (step === 0) day = (chain * 7) % 30;
    const length = 3 + ((chain * 7 + step * 3) % 5);
    tasks.push({
      id: `t${String(index + 1)}`,
      name: `${ROOMS[chain % ROOMS.length] ?? ''} ${String(chain + 1)}: ${STEPS[step] ?? ''}`,
      start: workingDay(day),
      end: workingDay(day + length - 1),
      progress: step === 0 ? 100 : step === 1 ? 50 : 0,
    });
    if (step > 0) links.push({ source: `t${String(index)}`, target: `t${String(index + 1)}` });
    day += length;
  }
  return { tasks, links };
}
