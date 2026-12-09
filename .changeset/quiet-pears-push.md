---
'@ganttlane/core': minor
---

`scheduling.propagation: 'push-forward'` is available (it was reported as `unsupported-option`). A
link is a minimum, the one a `link-violated` conflict checks: a task moves only when an edit would
leave a link short, only later and only that far, and the edited task cannot be put before what its
own links allow, whether it is dragged, nudged or changed with `updateTask`. A task held at both
edges stretches (a milestone or `fixedDuration` task only moves), and a start picked this way leaves
days off with `skipNonWorkingDays.move`. `'preserve-lag'` (the default) and `'none'` are unchanged.
`PropagationPolicy` has the new value, so an exhaustive `switch` over it needs one more case.
