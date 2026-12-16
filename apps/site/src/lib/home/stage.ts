import type { Gantt } from '@ganttlane/dom';

/**
 * What every chart of the home page shares: the stylesheet of the library, and the theme of the
 * site.
 *
 * The stylesheet is added as text inside `@scope` of one chart, as the demos of the examples have
 * theirs (`src/lib/example-css.ts` says why): imported the usual way it would be linked into every
 * page of the documentation.
 */

/** Takes away what a chart added to the page. */
export type CleanUp = () => void;

/** Mounts the chart of one block of the page into it. */
export type Mount = (host: HTMLElement) => Promise<CleanUp> | CleanUp;

/**
 * Adds a stylesheet for the elements inside `scope` only.
 *
 * @param text - The stylesheet.
 * @param scope - The selector of the element it is for.
 * @returns A function that removes it.
 */
export function addScopedCss(text: string, scope: string): CleanUp {
  const style = document.createElement('style');
  style.textContent =
    typeof CSSScopeRule === 'undefined' ? text : `@scope (${scope}) {\n${text}\n}`;
  document.head.append(style);
  return () => {
    style.remove();
  };
}

/** The library's stylesheet and the one of its toolbar, once for all the charts of the page. */
let library: Promise<CleanUp> | undefined;
export function addLibraryCss(): Promise<CleanUp> {
  library ??= Promise.all([
    import('@ganttlane/dom/styles.css?inline'),
    import('@ganttlane/dom/toolbar.css?inline'),
  ]).then((sheets) =>
    addScopedCss(sheets.map((sheet) => sheet.default).join('\n'), '[data-home-chart]'),
  );
  return library;
}

/** The theme the visitor chose for the site. */
export const siteTheme = (): 'dark' | 'light' =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

/**
 * Keeps a chart, and the task list and toolbar that follow its options, in the theme of the site.
 *
 * @param gantt - The chart.
 * @returns A function that stops it.
 */
export function followSiteTheme(gantt: Gantt): CleanUp {
  const observer = new MutationObserver(() => {
    gantt.setOptions({ theme: siteTheme() });
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => {
    observer.disconnect();
  };
}

/**
 * Finds an element the block is drawn with.
 *
 * @param host - The block.
 * @param name - Its `data-part`.
 * @param type - What it must be: `HTMLInputElement`, …
 * @returns The element.
 * @throws If the block has none: the markup and the script do not match.
 */
export function part<T extends HTMLElement>(host: HTMLElement, name: string, type: new () => T): T {
  const found = host.querySelector(`[data-part="${name}"]`);
  if (!(found instanceof type)) throw new Error(`The block has no part "${name}".`);
  return found;
}

/** Creates an element with a class and a text (never markup). */
export function element(tag: string, className: string, text = ''): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
