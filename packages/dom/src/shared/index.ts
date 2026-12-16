/**
 * Helpers every renderer layer uses: element creation with attribute setting, keyed
 * reconciliation, CSS custom property setters and the virtualization window checks. Layers import this folder (and
 * `@ganttlane/core`), never each other (`.dependency-cruiser.ts`, rule `dom-layers-isolated`).
 *
 * @module
 */

export { withClass } from './class-name';
export type { CssVarName, CssVarValue, StyledElement } from './css-vars';
export { px, setCssVar, setCssVars } from './css-vars';
export type { CustomContent } from './custom-content';
export { customContentOf, isNode } from './custom-content';
export type { StartEdge } from './direction';
export { startEdgeOf } from './direction';
export type { Attrs, AttrValue, DisposableNode } from './elements';
export {
  CONTROLS,
  createHtml,
  createSvg,
  disposableOf,
  setAttr,
  setAttrs,
  SVG_NS,
} from './elements';
export type { ExpectedProgress } from './expected-progress';
export { expectedProgressOf } from './expected-progress';
export type { GanttClassNames, GanttPart } from './part-classes';
export { PART_CLASSES, partClass, PARTS, resolveClassNames, restyle } from './part-classes';
export type { Reconciler, ReconcilerSpec } from './reconcile';
export { createReconciler } from './reconcile';
export { inLabelControl, TAP_SLOP, taskIdIn } from './targets';
export type { SummaryPreview, SummaryStrings, TaskTexts } from './task-summary';
export { previewOf, taskSummary, taskTexts } from './task-summary';
export type { DrawnSpan } from './window';
export { covers, same, spanOf, visibleTime } from './window';
