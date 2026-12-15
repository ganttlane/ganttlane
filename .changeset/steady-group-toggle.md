---
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

The chevron of a group no longer shakes at the start edge of the view while the chart scrolls, and
stands right at the edge, without the gap of 3 px. The browser holds it there with a scroll-driven
animation; a browser without them (Firefox for now) keeps the old way, where the chevron can trail a
fast scroll. Nothing of the DOM changes: a stylesheet of your own needs no rule for it.
