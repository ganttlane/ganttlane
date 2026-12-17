import type { SizeLimitConfig } from 'size-limit';

/**
 * NFR-SIZE-1 budgets, min + gzip, measured on the built `dist` (run `pnpm build` first). The
 * budgets are the limits in the entries.
 *
 * Core budgets (plan step 3.9, ADR-019): the production entry with every export (65.24 kB now;
 * `@internationalized/date` and valibot included), what an app importing only `createGanttCore`
 * ships (61.68 kB), and, loosely, the development build with the full issue messages and the hints
 * for unknown options (70.62 kB). `pnpm size:report` breaks a build down by core module and
 * dependency.
 *
 * The point of the single-utility entries (plan step 6.2) is to notice module-level work that a
 * bundler cannot drop (see the comment above them). Before step 6.2 any single import cost at least
 * 4.9 kB, `VERSION` included.
 *
 * Each JS entry is bundled and minified by Rolldown (`@size-limit/preset-small-lib`). Budgets for
 * `@ganttlane/dom` and `@ganttlane/react` are "on top of what they are built on": the packages
 * below them are marked external via `ignore` (core for dom; core, dom with all its subpaths
 * (`/facade`, `/dom-utils`) and React for react), so the number is what the package adds to an app
 * that already ships those. dom is 38.78 kB of 39.5; its subpath `task-list` is 5.75 kB of 5.9
 * (ADR-031); react is 11.93 kB of 12 (an app that imports only `<Gantt>` ships 7.23 of it, see the
 * entry below); the stylesheet is 14.00 kB of 14.4. The subpath `toolbar` has an entry of its own
 * below. `pnpm size:report --package dom` breaks the dom number down by layer, shared helper and
 * file (plan step 4.5); `pnpm bench` prints every entry next to its limit with the performance
 * numbers (`docs/perf.md`).
 *
 * Since 1.0 (plan step 7.15, ADR-038) a limit is the measured size plus a small margin.
 * A change that does not fit raises the limit of its entry in the same commit, so that the cost is
 * a decision one can read in the history.
 */
const REACT_EXTERNALS = ['react', 'react-dom'];

const config: SizeLimitConfig = [
  {
    name: '@ganttlane/core',
    path: 'packages/core/dist/index.js',
    limit: '66 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core: createGanttCore only',
    path: 'packages/core/dist/index.js',
    import: '{ createGanttCore }',
    limit: '62 kB',
    gzip: true,
  },
  // Single utilities (plan step 6.2, ADR-019): what an app pays for importing one function of the
  // core. `dist/index.js` is one flat module, so a bundler keeps or drops its module-level
  // statements one by one: a `new GregorianCalendar()`, an `Object.freeze({ … })` or a table built
  // by a helper stays unless it is marked `/* @__PURE__ */` (or built lazily). These byte ceilings
  // are a backstop, not the guard: they only fail when what leaks is larger than the margin of the
  // ceiling, and a small leak (a `new Set([…])`, a frozen constant) slips under it. The guard is
  // `src/pure-annotations.test.ts`, which reads the sources and fails on every call or `new` that
  // runs at import time without the mark. `src/tree-shaking.test.ts` repeats the byte check in
  // minified bytes and names the subsystem that leaked. The numbers (kB gzip):
  // parseDuration 1.20, createWorkCalendar 7.06, createTimeScale 0.43, normalizeModel 10.91,
  // patchTasks 7.08. What is left in them is what the function needs: the date library (about
  // 3.4 kB of the 7) and the core modules it calls.
  {
    name: '@ganttlane/core: parseDuration only',
    path: 'packages/core/dist/index.js',
    import: '{ parseDuration }',
    limit: '1.3 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core: createWorkCalendar only',
    path: 'packages/core/dist/index.js',
    import: '{ createWorkCalendar }',
    limit: '7.3 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core: createTimeScale only',
    path: 'packages/core/dist/index.js',
    import: '{ createTimeScale }',
    limit: '0.5 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core: normalizeModel only',
    path: 'packages/core/dist/index.js',
    import: '{ normalizeModel }',
    limit: '11.2 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core: patchTasks only',
    path: 'packages/core/dist/index.js',
    import: '{ patchTasks }',
    limit: '7.3 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core development build (export condition `development`)',
    path: 'packages/core/dist/index.development.js',
    limit: '71 kB',
    gzip: true,
  },
  // Subpaths of their own (plan step 7.6): what an app pays for them, valibot included (schema
  // 2.02 kB, migrate 3.24 kB). Neither is in `createGanttCore` or in the main entry of the
  // production build; the development build of the main entry holds the hints for unknown options
  // (the table of old names), which is why its limit is above.
  {
    name: '@ganttlane/core/schema (TaskSchema, LinkSchema)',
    path: 'packages/core/dist/schema.js',
    limit: '2.1 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core/migrate (fromFrappeGanttOptions)',
    path: 'packages/core/dist/migrate.js',
    limit: '3.3 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/dom (on top of core)',
    path: 'packages/dom/dist/index.js',
    ignore: ['@ganttlane/core'],
    limit: '39.5 kB',
    gzip: true,
  },
  {
    // A subpath of its own (plan step 7.2, ADR-031): what an application with a task list adds.
    name: '@ganttlane/dom/task-list (on top of core and dom)',
    path: 'packages/dom/dist/task-list.js',
    ignore: ['@ganttlane/core'],
    limit: '5.9 kB',
    gzip: true,
  },
  {
    // A subpath of its own (plan step 7.9, ADR-038): what an application with a toolbar adds.
    name: '@ganttlane/dom/toolbar (on top of core and dom)',
    path: 'packages/dom/dist/toolbar.js',
    ignore: ['@ganttlane/core'],
    limit: '2.55 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/react (on top of core and dom, without React)',
    path: 'packages/react/dist/index.js',
    ignore: ['@ganttlane/core', '@ganttlane/dom', ...REACT_EXTERNALS],
    limit: '12 kB',
    gzip: true,
  },
  {
    // What an app that imports only `<Gantt>` pays: the compound components, `useGanttBar` and the
    // context must not reach it. 7.23 kB measured; the limit is this entry's own.
    name: '@ganttlane/react: Gantt only (on top of core and dom, without React)',
    path: 'packages/react/dist/index.js',
    import: '{ Gantt }',
    ignore: ['@ganttlane/core', '@ganttlane/dom', ...REACT_EXTERNALS],
    limit: '7.4 kB',
    gzip: true,
  },
  {
    // Shipped as-is (not minified), so this gzip size is an upper bound of min + gzip.
    name: '@ganttlane/dom/styles.css',
    path: 'packages/dom/dist/styles.css',
    rolldown: false,
    limit: '14.4 kB',
    gzip: true,
  },
  {
    // The stylesheet minified for the `<link>` of a page without a bundler (`tsdown.global.config.ts`).
    name: '@ganttlane/dom/dist/styles.min.css',
    path: 'packages/dom/dist/styles.min.css',
    rolldown: false,
    limit: '6.5 kB',
    gzip: true,
  },
  {
    // The optional look of the toolbar, as shipped (not minified). Not part of the budget above: an
    // application that styles the controls itself, or has no toolbar, does not load it.
    name: 'toolbar.css of @ganttlane/dom (optional)',
    path: 'packages/dom/dist/toolbar.css',
    rolldown: false,
    limit: '1 kB',
    gzip: true,
  },
  {
    // The file for a `<script src>` (`tsdown.global.config.ts`): core, dom, `task-list`, `toolbar`, `migrate`, the
    // date library and valibot in one IIFE, measured as shipped. It is not part of any
    // budget above: nobody who has a bundler loads it.
    name: '@ganttlane/dom/dist/ganttlane.global.prod.js (everything, for a <script> tag)',
    path: 'packages/dom/dist/ganttlane.global.prod.js',
    rolldown: false,
    limit: '112 kB',
    gzip: true,
  },
  {
    // The same file, copied into the React package at build time (`copy` in its tsdown config),
    // for apps that installed only `@ganttlane/react`. Same CSS budget: it is one stylesheet.
    name: '@ganttlane/react/styles.css (a copy of the one above)',
    path: 'packages/react/dist/styles.css',
    rolldown: false,
    limit: '14.4 kB',
    gzip: true,
  },
];

export default config;
