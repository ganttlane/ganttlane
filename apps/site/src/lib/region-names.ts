/**
 * Names the regions of one example after it. A page shows every example of a group, and each of
 * them has regions of the same name: the chart's (`strings.chartLabel`, "Gantt chart") and those of
 * its files, which Expressive Code makes focusable regions, without a name, when they scroll
 * sideways. A list of the page's landmarks could not tell them apart.
 *
 * - A chart keeps its name, after the example's title ("Theming: Gantt chart"); the charts of one
 *   example are numbered when it has several.
 * - A file that is a region is named after the example and the file ("Theming: vanilla.ts"), and
 *   loses that name when it is no longer a region.
 *
 * @param scope - The element that holds the example: its section.
 * @param title - The title of the example.
 */
export function nameRegions(scope: HTMLElement, title: string): void {
  const prefix = `${title}: `;
  const named = new WeakSet<Element>();
  /** Of each chart: its own name, and the one given to it here. */
  const charts = new WeakMap<Element, { own: string; given: string }>();

  const nameCharts = (): void => {
    const scrollers = [...scope.querySelectorAll('.gantt__scroller[aria-label]')];
    scrollers.forEach((scroller, index) => {
      const label = scroller.getAttribute('aria-label') ?? '';
      const known = charts.get(scroller);
      // A name other than the one given here is the chart's own: its strings changed.
      const own = known?.given === label ? known.own : label;
      const number = scrollers.length > 1 ? ` ${String(index + 1)}` : '';
      const given = `${prefix}${own}${number}`;
      charts.set(scroller, { own, given });
      if (label !== given) scroller.setAttribute('aria-label', given);
    });
  };

  const nameFiles = (): void => {
    const regions = [...scope.querySelectorAll('.expressive-code pre[role="region"]')];
    const names = regions.map((pre) => {
      const caption = pre.closest('figure')?.querySelector('.title')?.textContent.trim() ?? '';
      return `${prefix}${caption === '' ? 'code' : caption}`;
    });
    regions.forEach((pre, index) => {
      const name = names[index] ?? prefix;
      const same = names.filter((other) => other === name).length;
      const nth = names.slice(0, index + 1).filter((other) => other === name).length;
      const label = same > 1 ? `${name} ${String(nth)}` : name;
      if (pre.getAttribute('aria-label') !== label) pre.setAttribute('aria-label', label);
      named.add(pre);
    });
    for (const pre of scope.querySelectorAll('.expressive-code pre[aria-label]')) {
      if (named.has(pre) && pre.getAttribute('role') !== 'region') {
        pre.removeAttribute('aria-label');
        named.delete(pre);
      }
    }
  };

  const apply = (): void => {
    nameCharts();
    nameFiles();
  };

  /** Whether `node` is, or holds, a chart or a file. */
  const holds = (node: Node): boolean =>
    node instanceof Element &&
    (node.matches('.gantt__scroller, pre') || node.querySelector('.gantt__scroller, pre') !== null);

  apply();
  // A chart appears when the example mounts and gets its name again when its strings change;
  // Expressive Code makes a file a region, or no longer one, when its width changes. A chart's own
  // drawing (its bars) is none of these, and is passed over at once.
  new MutationObserver((records) => {
    if (
      records.some((record) => record.type === 'attributes' || [...record.addedNodes].some(holds))
    ) {
      apply();
    }
  }).observe(scope, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-label', 'role'],
  });
}
