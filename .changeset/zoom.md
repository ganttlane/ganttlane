---
'@ganttlane/core': minor
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

Zoom: `Ctrl` + wheel and pinch gestures, `zoomToFit`, and a scale that moves in zoom levels.

New:

- The `zoom` option: `strict`, `minBarWidth` (default `4`), `min`, `max`, and the gestures `wheel`
  and `pinch`, both off by default.
- `zoomToFit(target?, { behavior })` shows all tasks, a list of ids or a range of dates.
- `GanttSnapshot.zoom`, `BarGeometry.widened`, and the `data-widened` and `data-pinch` attributes.

What changes in a chart you already have:

- **The scale takes only zoom levels**, values at which each snap step is a whole number of pixels,
  or one pixel a whole number of steps (the whole days of a day task included). With a data step (`scheduling.granularity`) of an hour or
  finer, the `quarter-day` view is drawn at 168 px per day instead of 160, and `half-day` at 72
  instead of 80. With the default data step of a day they stay at 160 and 80.
- **A `scheduling.snap` of your own can move other presets too.** With a snap of an hour, `day` is
  drawn at 48 px per day instead of 40 and `week` at 24 instead of 20; with a snap of a minute,
  `hour` at 720 instead of 960.
- A `pxPerDay` of your own and the value given to `zoomTo` go to the nearest level. If your zoom
  buttons multiply the scale by less than 2, a step can round back to the level in use.
- **A bar of a task that takes time is at least 4 px wide.** While it is drawn wider than its time
  it has no resize or progress handle; it still moves, and keyboard editing still changes its dates.
- Bar edges are on whole pixels.
- A custom renderer that passes its own core to `mountRenderer` needs `zoomTo` and
  `scrollTo` on it (`RendererCore`).
