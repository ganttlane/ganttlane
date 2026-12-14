---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

The first day of the week and the weekend can now follow the locale, and headers can show ISO week
numbers.

- `weekStartsOn`: a new option, `0` (Sunday) … `6` (Saturday) or `'locale'`. Default `1` (Monday),
  as before.
- `calendar.weekends: 'locale'` takes the weekend of the `locale` option. Default `[0, 6]`, as
  before.
- `getLocaleWeek(locale)` returns both for your own code, such as `createWorkCalendar`.
- `formatIsoWeek` is a header format for a week row of a custom view mode.

No default changes: a chart that does not ask keeps Monday and Saturday plus Sunday in every
locale.
