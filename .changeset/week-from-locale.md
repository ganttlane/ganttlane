---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

**Breaking:** the first day of the week and the weekend now follow the `locale` option, and headers
can show ISO week numbers.

- `weekStartsOn`: a new option, `0` (Sunday) … `6` (Saturday) or `'locale'`, the default. With the
  default `locale: 'en'` **weeks now start on Sunday**, not on Monday. `'en-GB'`, `'uk'` or `'de'`
  keep Monday.
- `calendar.weekends` also takes `'locale'`, which is now the default of the chart. Saturday and
  Sunday stay in most locales. In one with another weekend (`'he-IL'`, `'ar-EG'`) shading, working
  durations and the dates derived from a task's `duration` change. No task is rewritten.
- A new `locale` can therefore change the calendar, which clears the undo history of an
  uncontrolled chart.
- **To keep what the chart did before**, give the days:
  `weekStartsOn: 1, calendar: { weekends: [0, 6] }`.
- `createWorkCalendar` and `createFloatingAdapter` have no locale and keep Saturday and Sunday, and
  Monday.
- `getLocaleWeek(locale)` returns both days for your own code.
- `formatIsoWeek` is a header format for a week row of a custom view mode.
- The store of `createStore` has a new option, `defaultWeekends`, the weekend where
  `calendar.weekends` is not given.
