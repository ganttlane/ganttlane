import sheets from 'virtual:example-css';

import type { Mode } from './demo-mode';

/**
 * The stylesheets of an example (`import '@ganttlane/dom/styles.css'`, `import './styles.css'`),
 * put on the page while its demo is shown.
 *
 * An example imports its stylesheets the way an application does, and that is what the examples'
 * tests and the code tabs show. On the site the same imports would be linked into the head of
 * every page that can reach a demo (the build follows dynamic imports), so the default stylesheet
 * would be on every example's page, `unstyled` included. `integrations/example-styles.ts` therefore
 * turns those imports into nothing and lists them instead (`virtual:example-css`: per example and
 * mode, the texts of the stylesheets in import order). This adds their text as `<style>` elements
 * and takes them away again when the demo is unmounted: the rules of one example, and the library's
 * own, never reach a chart that does not import them.
 *
 * A page shows several examples at once, so each text is wrapped in `@scope` of its demo: the
 * library's stylesheet, which the demo next to it adds, does not reach `unstyled`, and one example's
 * rules do not reach another's chart. A browser without `@scope` gets the text as it is.
 */

/** Whether the browser has `@scope`: without it the wrapped text would be dropped whole. */
const SCOPE = typeof CSSScopeRule !== 'undefined';

/** An `@property` rule (its block holds no other block). */
const PROPERTY_RULE = /@property\s+--[\w-]+\s*\{[^{}]*\}/g;

/**
 * The text of a stylesheet, for the demo of one example only.
 *
 * Two things a stylesheet may hold mean nothing inside `@scope`, and what Tailwind writes has both:
 * `@property`, which must be at the top, so it is taken out of the block (it only registers a name),
 * and the variables on `:root`, which is outside the scope, so they go on the demo itself.
 *
 * @param text - The stylesheet.
 * @param slug - The folder of the example: `[a-z0-9-]`, safe in a selector.
 * @returns The text.
 */
function scoped(text: string, slug: string): string {
  if (!SCOPE) return text;
  const registered = (text.match(PROPERTY_RULE) ?? []).join('\n');
  const rules = text.replace(PROPERTY_RULE, '').replace(/:root\b/g, ':scope');
  return `${registered}\n@scope ([data-demo][data-slug="${slug}"]) {\n${rules}\n}`;
}

/**
 * Adds the stylesheets the code of one mode of an example imports to the document, in import order.
 *
 * @param slug - The folder of the example.
 * @param mode - Which of its two codes the demo runs: `vanilla.ts` or `react.tsx`.
 * @returns A function that removes them.
 */
export async function addExampleCss(slug: string, mode: Mode): Promise<() => void> {
  const loaders = sheets[slug]?.[mode] ?? [];
  const texts = await Promise.all(loaders.map(async (load) => (await load()).default));
  const added = texts.map((text) => {
    const style = document.createElement('style');
    style.dataset.exampleCss = slug;
    style.textContent = scoped(text, slug);
    document.head.append(style);
    return style;
  });
  return () => {
    for (const style of added) style.remove();
  };
}
