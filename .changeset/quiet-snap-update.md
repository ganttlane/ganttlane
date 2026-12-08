---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

`updateTask(id, update, { snap: true })` snaps a change from code like the drag it stands for:
`start` alone (or both edges shifted by the same amount) with the move step, `end` alone with the
resize step, edges that change by different amounts as two edge drags, and `progress` with the
progress step. The snap mode, `keepDayPrecision` and `skipNonWorkingDays` apply as they do to a
drag. A value off the granularity is then rounded by the snap, without a `misaligned` issue and
without being refused by `alignInput: 'reject'`. The new type is `UpdateTaskOptions`. Without the
option nothing changes.
