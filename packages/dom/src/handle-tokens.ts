import { type HandleOptions, INTERACTION_DEFAULTS } from '@ganttlane/core';

/**
 * The tokens of the sizes of the handles that are a size of the core as they are, in px, the option
 * each one gives and what applies while it is unset (text, for the README and the tests). The look
 * of a handle (colour, line, corners) is the stylesheet's; its place and size is also what the
 * pointer finds, so the core needs the numbers too, and the renderer reads them here.
 */
const SIZES = [
  ['gripWidth', '--gantt-handle-size', '3px'],
  ['resizeHeight', '--gantt-resize-handle-height', "the bar's height"],
  ['progressHeight', '--gantt-progress-handle-height', '14px'],
  ['progressOffset', '--gantt-progress-handle-offset', 'off the label'],
] as const;

/** The token of the link handle's side (its diameter), which is `link`, a radius, in the core. */
const LINK_SIZE = '--gantt-link-handle-size';

/**
 * The tokens of the space between what is seen: from the bar to the resize handle, and from that to
 * the link handle. The lines are drawn half outside their boxes, so the places the core gets are
 * worked out from these, the sizes and the lines.
 */
const GAP = '--gantt-handle-gap';
const LINK_GAP = '--gantt-link-handle-gap';

/** Every token {@link readHandleTokens} reads as a size, with what applies while it is unset. */
export const HANDLE_TOKENS: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries(SIZES.map(([, token, unset]) => [token, unset])),
  [LINK_SIZE]: '12px',
  [GAP]: '3px',
  [LINK_GAP]: `var(${GAP}, 3px)`,
});

/**
 * The widths of the lines, each the first of these that is set, as the stylesheet draws them: the
 * outline of a hovered bar (the handles are shown then) and the lines of the two kinds of handle.
 */
const LINKS_LINE = ['--gantt-link-handle-width', '--gantt-bar-selected-width'] as const;
const GRIPS_LINE = ['--gantt-handle-width', ...LINKS_LINE] as const;
const BAR_LINE = [
  '--gantt-bar-hover-width',
  '--gantt-bar-border-width',
  '--gantt-border-width',
] as const;

/** The tokens that say how tall a label's line is: the label's font size, else the chart's. */
const FONT_SIZES = ['--gantt-bar-label-font-size', '--gantt-font-size'] as const;

/** A line of text is this many times its font size, as the label is drawn. */
const LINE = 1.25;

/** The least px the pointer is given to find a handle by, however thin the mark is. */
const TARGET = 8;

/** The space of {@link GAP} while it is unset, in px. */
const DEFAULT_GAP = 3;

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
  /** The first of the tokens that is set. */
  const first = (names: readonly string[]): number | undefined => {
    for (const name of names) {
      const value = read(name);
      if (value !== undefined) return value;
    }
    return undefined;
  };
  const defaults = INTERACTION_DEFAULTS.handles;
  const out: Record<string, number> = {};
  for (const [field, token] of SIZES) {
    const value = read(token);
    if (value !== undefined) out[field] = value;
  }
  const side = read(LINK_SIZE);
  if (side !== undefined) out.link = side / 2;
  const gap = read(GAP);
  const linkGap = read(LINK_GAP);
  const barLine = first(BAR_LINE);
  const gripLine = first(GRIPS_LINE);
  const linkLine = first(LINKS_LINE);
  if (gripLine !== undefined) out.gripLine = gripLine;
  const placed = [out.gripWidth, side, gap, linkGap, barLine, gripLine, linkLine];
  if (placed.some((value) => value !== undefined)) {
    const width = out.gripWidth ?? defaults.gripWidth;
    const radius = out.link ?? defaults.link;
    const line = gripLine ?? defaults.gripLine;
    const space = gap ?? DEFAULT_GAP;
    out.gripGap = space + (barLine ?? 0) / 2 + line / 2;
    out.linkOffset =
      out.gripGap +
      width +
      line / 2 +
      (linkGap ?? space) +
      (linkLine ?? defaults.gripLine) / 2 +
      radius;
    out.resize = Math.max(TARGET, out.linkOffset - radius);
  }
  if ('progressHeight' in out) {
    out.progress = Math.max(TARGET / 2, out.progressHeight / 2);
  }
  const font = first(FONT_SIZES);
  if (font !== undefined) out.labelHeight = font * LINE;
  return out;
}
