import type { Link, Task } from '@ganttlane/core';

// The film shoot of `locale-and-strings`, with names in Arabic. The dates are what they are in any
// language: ISO strings, and a task that starts later has a later date, whichever way the chart
// runs. 2026-03-02 is a Monday. The weekend of the locale is shaded (Friday and Saturday for `ar`
// and `he`, Saturday and Sunday for `en`), and no task starts or ends on a weekend of any of them,
// so a few of the dates are moved.
export const tasks: Task[] = [
  { id: 'script', name: 'إقرار النص', start: '2026-03-02', end: '2026-03-02', progress: 100 },
  { id: 'casting', name: 'اختيار الممثلين', start: '2026-03-03', end: '2026-03-05', progress: 100 },
  { id: 'sets', name: 'بناء الديكور', start: '2026-03-09', end: '2026-03-12', progress: 90 },
  { id: 'shoot', name: 'التصوير الرئيسي', start: '2026-03-09', end: '2026-03-24', progress: 35 },
  {
    id: 'second-unit',
    name: 'الوحدة الثانية',
    start: '2026-03-16',
    end: '2026-03-19',
    progress: 60,
  },
  { id: 'score', name: 'الموسيقى التصويرية', start: '2026-03-16', end: '2026-03-26', progress: 20 },
  { id: 'rough-cut', name: 'المونتاج الأولي', start: '2026-03-25', end: '2026-03-26', progress: 0 },
  { id: 'screening', name: 'عرض للممثلين', type: 'milestone', start: '2026-03-30' },
  { id: 'trailer', name: 'الإعلان التشويقي', start: '2026-03-25', end: '2026-03-31', progress: 0 },
];

export const links: Link[] = [
  { source: 'script', target: 'casting' },
  { source: 'casting', target: 'shoot' },
  { source: 'shoot', target: 'second-unit', type: 'SS' },
  { source: 'shoot', target: 'rough-cut' },
  { source: 'rough-cut', target: 'screening' },
];
