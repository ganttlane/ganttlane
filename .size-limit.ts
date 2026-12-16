import type { SizeLimitConfig } from 'size-limit';

/**
 * NFR-SIZE-1 budgets, min + gzip, measured on the built `dist` (run `pnpm build` first). The
 * numbers below are those after plan steps 7.9, 7.10a, 7.18, 7.12, 7.11b, 7.19, the handles of a bar and 7.10b (right-to-left charts); the budgets are the limits in the entries.
 *
 * Core budgets (plan step 3.9, ADR-019) were set at the size measured then plus about 10 %, rounded
 * up to a whole kB: the production entry with every export (65.24 kB now; `@internationalized/date`
 * and valibot included), what an app importing only `createGanttCore` ships (61.68 kB), and,
 * loosely, the development build with the full issue messages and the hints for unknown options
 * (70.62 kB). `pnpm size:report` breaks a build down by core module and dependency.
 *
 * The single-utility entries (plan step 6.2) are set the same way, but rounded up to 0.1 kB: a
 * whole kB would leave `createTimeScale` (0.43 kB) a margin of 130 %, and the point of these entries
 * is to notice module-level work that a bundler cannot drop (see the comment above them). Before
 * step 6.2 any single import cost at least 4.9 kB, `VERSION` included.
 *
 * Each JS entry is bundled and minified by Rolldown (`@size-limit/preset-small-lib`). Budgets for
 * `@ganttlane/dom` and `@ganttlane/react` are "on top of what they are built on": the packages
 * below them are marked external via `ignore` (core for dom; core, dom with all its subpaths
 * (`/facade`, `/dom-utils`) and React for react), so the number is what the package adds to an app
 * that already ships those. dom is 38.74 kB of 39.5; its subpath `task-list` is 5.75 kB of 6
 * (ADR-031, raised for the cell navigation of 7.11); react is 11.93 kB of 12 (an app that imports
 * only `<Gantt>` ships 7.23 of it, see the entry below); the stylesheet is 14.00 kB of 15. The
 * subpath `toolbar` has an entry of its own below.
 * `pnpm size:report --package dom` breaks the dom number down by layer, shared helper and file
 * (plan step 4.5); `pnpm bench` prints every entry next to its limit with the performance numbers
 * (`docs/perf.md`).
 *
 * The limits of the core, dom, the `<Gantt>` entry, the stylesheets and the script-tag file leave
 * room for the steps left before 1.0 (ADR-038). Until then they only stop a runaway: each step has
 * a ceiling of its own in the plan and stops at it. Plan step 7.15 brings them down to the sizes
 * measured then plus a small margin. The three core limits went up once more for the zoom model of
 * plan step 7.1 (ADR-039), by the owner's decision, and for plan steps 7.9 (the zoom steps,
 * ADR-046) and 7.10a (the library's week and weekend tables, ADR-048). The dom and script file limits went
 * up again for plan step 7.11b (the parts of a bar from the keyboard), the dom and toolbar ones for plan
 * step 7.19 (classes for every part), and the script file and
 * stylesheet ones for the looks of the handles and of the example themes. Plan step 7.10b (right-to-left
 * charts, ADR-052) raised the dom, `<Gantt>`, stylesheet and script file limits by what the mirrored
 * rules and the direction code cost. Plan step 7.20a (`GanttBarOverlay`, `useGanttLink`,
 * `useGanttToolbar`) raised the React one.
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
    limit: '1.4 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core: createWorkCalendar only',
    path: 'packages/core/dist/index.js',
    import: '{ createWorkCalendar }',
    limit: '7.8 kB',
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
    limit: '12 kB',
    gzip: true,
  },
  {
    name: '@ganttlane/core: patchTasks only',
    path: 'packages/core/dist/index.js',
    import: '{ patchTasks }',
    limit: '7.8 kB',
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
    limit: '2.5 kB',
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
    limit: '6 kB',
    gzip: true,
  },
  {
    // A subpath of its own (plan step 7.9, ADR-038): what an application with a toolbar adds.
    name: '@ganttlane/dom/toolbar (on top of core and dom)',
    path: 'packages/dom/dist/toolbar.js',
    ignore: ['@ganttlane/core'],
    limit: '2.6 kB',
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
    limit: '7.5 kB',
    gzip: true,
  },
  {
    // Shipped as-is (not minified), so this gzip size is an upper bound of min + gzip.
    name: '@ganttlane/dom/styles.css',
    path: 'packages/dom/dist/styles.css',
    rolldown: false,
    limit: '15 kB',
    gzip: true,
  },
  {
    // The stylesheet minified for the `<link>` of a page without a bundler (`tsdown.global.config.ts`).
    name: '@ganttlane/dom/dist/styles.min.css',
    path: 'packages/dom/dist/styles.min.css',
    rolldown: false,
    limit: '6.6 kB',
    gzip: true,
  },
  {
    // The optional look of the toolbar, as shipped (not minified). Not part of the budget above: an
    // application that styles the controls itself, or has no toolbar, does not load it.
    name: 'toolbar.css of @ganttlane/dom (optional)',
    path: 'packages/dom/dist/toolbar.css',
    rolldown: false,
    limit: '1.2 kB',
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
    limit: '15 kB',
    gzip: true,
  },
];

export default config;
