import type { GanttStringsInput } from '@ganttlane/dom';

// The grammar belongs to the words, so the plural rules are Arabic whatever the chart's `locale` is.
const arPlural = new Intl.PluralRules('ar');

const WORKING_DAYS: Record<Intl.LDMLPluralRule, string> = {
  zero: 'أيام عمل',
  one: 'يوم عمل',
  two: 'يوما عمل',
  few: 'أيام عمل', // 3–10
  many: 'يوم عمل', // 11–99
  other: 'أيام عمل',
};

/** The texts the chart writes itself, in Arabic. */
export const ar: GanttStringsInput = {
  chartLabel: 'مخطط غانت',
  progress: (percent, locale) => `${percent.toLocaleString(locale)}٪ منجز`,
  workingDays: (days, locale) =>
    `${days.toLocaleString(locale)} ${WORKING_DAYS[arPlural.select(days)]}`,
  dateRange: (from, to) => `${from} — ${to}`,
  linkTitle: (source, target) => `${source} ← ${target}`,
  removeLink: 'إزالة الاعتماد',
  backToTasks: 'العودة إلى المهام',
};
