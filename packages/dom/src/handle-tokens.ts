import { type HandleOptions, INTERACTION_DEFAULTS } from '@ganttlane/core';

/**
 * The tokens of the sizes of the handles, in px, the option each one gives and what applies while
 * it is unset (text, for the README and the tests). The look of a handle (colour, line, corners)
 * is the stylesheet's; its place and size is also what the pointer finds, so the core needs the
 * numbers too, and the renderer reads them here.
 */
const SIZES = [
  ['gripWidth', '--gantt-handle-size', '3px'],
  ['gripGap', '--gantt-handle-gap', '3px'],
  ['resizeHeight', '--gantt-resize-handle-height', "the bar's height"],
  ['progressHeight', '--gantt-progress-handle-height', '14px'],
  ['progressOffset', '--gantt-progress-handle-offset', 'off the label'],
  ['linkOffset', '--gantt-link-handle-offset', '16px'],
] as const;

/** The token of the link handle's side (its diameter), which is `link`, a radius, in the core. */
const LINK_SIZE = '--gantt-link-handle-size';

/** Every token {@link readHandleTokens} reads, with what applies while it is unset. */
export const HANDLE_TOKENS: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries(SIZES.map(([, token, unset]) => [token, unset])),
  [LINK_SIZE]: '12px',
});

/** The tokens that say how tall a label's line is: the label's font size, else the chart's. */
const FONT_SIZES = ['--gantt-bar-label-font-size', '--gantt-font-size'] as const;

/** A line of text is this many times its font size, as the label is drawn. */
const LINE = 1.25;

/** The least px the pointer is given to find a handle by, however thin the mark is. */
const TARGET = 8;

const PX = /^(-?\d*\.?\d+)(?:px)?$/;

/** A length in px (`'3px'`, `'3'`) from the text of a custom property; `undefined` for anything else. */
const lengthOf = (text: string): number | undefined => {
  const match = PX.exec(text.trim());
  return match?.[1] === undefined ? undefined : Number(match[1]);
};

/**
 * Reads the handle tokens of a chart's root as handle sizes. A token that is not set, or not a
 * length in px, gives nothing (the default stays); the zones the pointer finds follow the marks
 * (wide enough to reach from the bar to the link handle, and at least {@link TARGET} px).
 *
 * @param root - The chart's root, where a theme sets its tokens.
 * @returns The sizes; empty fields are left out.
 */
export function readHandleTokens(root: Element): HandleOptions {
  const view = root.ownerDocument.defaultView;
  if (view === null) return {};
  const style = view.getComputedStyle(root);
  const read = (name: string): number | undefined => lengthOf(style.getPropertyValue(name));
  const defaults = INTERACTION_DEFAULTS.handles;
  const out: Record<string, number> = {};
  for (const [field, token] of SIZES) {
    const value = read(token);
    if (value !== undefined) out[field] = value;
  }
  const side = read(LINK_SIZE);
  if (side !== undefined) out.link = side / 2;
  const width = out.gripWidth ?? defaults.gripWidth;
  const gap = out.gripGap ?? defaults.gripGap;
  if ('gripWidth' in out || 'gripGap' in out) {
    out.resize = Math.max(TARGET, 2 * gap + width + 1);
  }
  if ('progressHeight' in out) {
    out.progress = Math.max(TARGET / 2, out.progressHeight / 2);
  }
  const font = FONT_SIZES.map(read).find((value) => value !== undefined);
  if (font !== undefined) out.labelHeight = font * LINE;
  return out;
}
