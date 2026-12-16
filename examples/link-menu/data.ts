import type { Link, Task } from '@ganttlane/core';

// 2026-03-02 is a Monday. The plan has no weekends (see `options.ts`), so a task can be moved
// by a day without landing on a day off.
export const tasks: Task[] = [
  { id: 'proposal', name: 'Proposal', start: '2026-03-02', end: '2026-03-04', progress: 100 },
  { id: 'manuscript', name: 'Manuscript', start: '2026-03-05', end: '2026-03-10', progress: 70 },
  { id: 'editing', name: 'Editing', start: '2026-03-11', end: '2026-03-20', progress: 30 },
  { id: 'cover', name: 'Cover design', start: '2026-03-14', end: '2026-03-18', progress: 10 },
  { id: 'audiobook', name: 'Audiobook', start: '2026-03-16', end: '2026-03-27' },
  { id: 'proofs', name: 'Proofreading', start: '2026-03-21', end: '2026-03-22' },
  { id: 'publicity', name: 'Publicity', start: '2026-03-23', end: '2026-03-31' },
  { id: 'typesetting', name: 'Typesetting', start: '2026-03-25', end: '2026-03-26' },
  { id: 'ebook', name: 'E-book files', start: '2026-03-27', end: '2026-03-31' },
  { id: 'release', name: 'Release day', type: 'milestone', start: '2026-03-29' },
  { id: 'tour', name: 'Author tour', start: '2026-03-30', end: '2026-04-03' },
];

// Links of three types, with different gaps. A link without a `lag` keeps the gap its tasks have:
// Cover design starts three days after Editing starts, Typesetting two days after Proofreading ends.
export const links: Link[] = [
  { source: 'proposal', target: 'manuscript' }, // finish to start, no gap
  { source: 'manuscript', target: 'editing' },
  { source: 'editing', target: 'cover', type: 'SS' }, // start to start, a gap of three days
  { source: 'cover', target: 'proofs', type: 'FF' }, // finish to finish, a gap of four days
  { source: 'editing', target: 'proofs' },
  { source: 'proofs', target: 'typesetting' }, // finish to start, a gap of two days
  // The release date is a promise: this link cannot be removed from the UI.
  { source: 'typesetting', target: 'release', editable: false },
  { source: 'release', target: 'tour' },
];
