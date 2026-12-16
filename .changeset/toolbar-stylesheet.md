---
'@ganttlane/dom': minor
'@ganttlane/react': minor
---

**Breaking:** the look of the toolbar is a stylesheet of its own, and optional.

- `styles.css` no longer styles `createToolbar` and `<Toolbar>`. Add one import to keep their look:
  `import '@ganttlane/dom/toolbar.css'`, or `import '@ganttlane/react/toolbar.css'` in React. On a page
  without a bundler it is `dist/toolbar.min.css`, beside `dist/styles.min.css`. With it the toolbar is
  drawn exactly as before.
- An application with buttons and selects of its own leaves the file out. The toolbar works the same
  and has the same classes, attributes and `classNames`; its controls are the browser's until you style
  them.
