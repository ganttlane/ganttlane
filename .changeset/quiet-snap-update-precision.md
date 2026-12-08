---
'@ganttlane/core': patch
---

`updateTask` with `progress` together with dates no longer loses the change of precision: with
`scheduling.keepDayPrecision: false` a day task given a time of day now becomes a timed task, as
it does without `progress`.
