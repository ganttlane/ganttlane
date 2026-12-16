import { withClass } from './class-name';

/**
 * The parts of a chart that take a class of yours (`classNames`), in the order of the DOM. The name
 * of a part is the library's class of its element without `gantt__`, in camelCase
 * (`gantt__bar-progress` is `barProgress`); `root` is `div.gantt` itself.
 */
export const PARTS = [
  'root',
  'scroller',
  // The header.
  'header',
  'headerRow',
  'headerCell',
  'headerLabel',
  'headerRange',
  'todayMarker',
  'markerFlag',
  'markerLabel',
  // The grid.
  'row',
  'rowHover',
  'nonworkingDay',
  'stripesLine',
  'highlight',
  'gridline',
  'marker',
  'today',
  // Links.
  'link',
  'linkPath',
  'linkArrow',
  'linkPreview',
  'linkTarget',
  'linkLabel',
  // Bars.
  'bar',
  'barTrack',
  'barExpected',
  'barProgress',
  'barBorder',
  'barMilestone',
  'barContent',
  'barLabel',
  'toggle',
  'toggleIcon',
  'handle',
  'grip',
  'linkHandle',
  'part',
  // The tooltips and the menus.
  'popover',
  'popoverTitle',
  'popoverSubtitle',
  'popoverDetails',
  'popoverActions',
  'popoverAction',
  'popoverSeparator',
  // The "Back to tasks" button.
  'back',
  'backArrow',
] as const;

/** The name of a part of a chart, see {@link GanttClassNames}. */
export type GanttPart = (typeof PARTS)[number];

/**
 * Classes of yours for the parts of a chart, by part: one name or several, separated by spaces.
 * They are added to the library's own, which stay. The name of a part is the library's class of
 * its element without `gantt__`, in camelCase: `gantt__bar-progress` is `barProgress`. `root` is
 * the chart's own element, `div.gantt`.
 */
export type GanttClassNames = Readonly<Partial<Record<GanttPart, string | undefined>>>;

/** The library's class of a part. */
const baseOf = (part: GanttPart): string =>
  part === 'root'
    ? 'gantt'
    : `gantt__${part.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

/** The library's class of every part, by part. */
export const PART_CLASSES = /* @__PURE__ */ Object.fromEntries(
  /* @__PURE__ */ PARTS.map((part) => [part, baseOf(part)]),
) as Readonly<Record<GanttPart, string>>;

/**
 * The `class` of a part's element: the library's class, then the caller's for the part, then those
 * of the item it shows.
 *
 * @param names - `display.classNames`.
 * @param part - The part.
 * @param item - The item's own class names (`task.className`, a marker's `className`).
 * @returns The attribute value.
 */
export const partClass = (names: GanttClassNames, part: GanttPart, item?: unknown): string =>
  withClass(withClass(PART_CLASSES[part], names[part]), item);

/**
 * Merges `classNames` over the ones set before: a part left out keeps its class, one given as
 * `undefined` (or as what is not a string) loses it. What is not an object takes all away.
 *
 * @param patch - The option as given.
 * @param base - The current class names.
 * @returns The class names, `base` itself when nothing changed.
 */
export function resolveClassNames(patch: unknown, base: GanttClassNames): GanttClassNames {
  const given =
    typeof patch === 'object' && patch !== null ? (patch as Record<string, unknown>) : undefined;
  const next: Partial<Record<GanttPart, string>> = {};
  let changed = false;
  for (const part of PARTS) {
    const value = given === undefined ? undefined : part in given ? given[part] : base[part];
    // Put in one form, so that the same names in other spaces are no change.
    const names = withClass('', value).trim();
    if (names !== '') next[part] = names;
    if (names !== (base[part] ?? '')) changed = true;
  }
  return changed ? Object.freeze(next) : base;
}

/**
 * Gives nodes that are drawn already the classes of `next` in place of those of `last`, without
 * making any of them again: the library's class and the item's stay, so do the node, its focus and
 * its listeners. A chart inside the chart (in the content of a slot) is not touched.
 *
 * @param top - The element to go through, itself included.
 * @param last - The class names the nodes carry.
 * @param next - The class names they should.
 */
export function restyle(top: Element, last: GanttClassNames, next: GanttClassNames): void {
  const chart = top.closest('.gantt');
  for (const part of PARTS) {
    if (last[part] === next[part]) continue;
    const base = PART_CLASSES[part];
    const from = ` ${withClass(base, last[part])} `;
    const to = ` ${withClass(base, next[part])} `;
    for (const node of [top, ...top.querySelectorAll(`.${base}`)]) {
      if (!node.classList.contains(base) || node.closest('.gantt') !== chart) continue;
      // With a space at each end, so that a name matches whole names only.
      const names = ` ${node.getAttribute('class') ?? ''} `;
      node.setAttribute('class', names.replace(from, () => to).trim());
    }
  }
}
