---
'@ganttlane/dom': patch
---

Bars that take the keyboard focus, on by default since 1.0, are drawn as fast as before. Each one is named for a screen reader with its dates, progress and length, and every name made a new `Intl` formatter for each date and number in it, which made a scroll to rows not drawn yet about a third slower. The formatters are now made once for each locale and kind of text. The words do not change.
