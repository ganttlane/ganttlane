// A TypeDoc plugin of the documentation site (loaded through `typedoc/options.ts`).
//
// 1. TypeDoc names a module after its entry point's path (`core/src`, `dom/src/facade`, …). The
//    API reference should name them as they are imported, so this renames each one to the
//    specifier of its package entry (`@ganttlane/core`, `@ganttlane/dom/facade`, …). It runs
//    before the renderer derives the output paths from the names.
// 2. The output folder (`src/content/docs/api/`) holds the hand-written `index.mdx` and nothing
//    else that is not generated, so a run starts by removing everything but that file (a page of
//    an export that was removed must not outlive it), and ends by removing the page that lists the
//    modules, which `index.mdx` replaces.
// 3. A module page shows what it re-exports as a heading, a sentence and a rule for each name:
//    hundreds of headings, listed again in the table of contents, made those pages the heaviest of
//    the site. This turns the section into one list.

import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { Converter, PageEvent, RendererEvent } from 'typedoc';

/** The hand-written page of the output folder: the only file that is not generated. */
const OVERVIEW = 'index.mdx';

/** Module name by the entry point's path relative to `packages/` (no extension). */
const MODULE_NAMES = new Map([
  ['core/src', '@ganttlane/core'],
  ['core/src/schema', '@ganttlane/core/schema'],
  ['core/src/migrate', '@ganttlane/core/migrate'],
  ['dom/src', '@ganttlane/dom'],
  ['dom/src/facade', '@ganttlane/dom/facade'],
  ['dom/src/dom-utils', '@ganttlane/dom/dom-utils'],
  ['dom/src/task-list', '@ganttlane/dom/task-list'],
  ['dom/src/toolbar', '@ganttlane/dom/toolbar'],
  ['react/src', '@ganttlane/react'],
  ['react/src/core', '@ganttlane/react/core'],
]);

/** The heading of the section of a module page that holds what it re-exports. */
const REFERENCES = '\n## References\n';

/** One entry of that section: the exported name, what happened to it, and where it is defined. */
const REFERENCE = /^### (.+)\n\n(Re-exports|Renames and re-exports) \[(.+)\]\((.+)\)$/gm;

/**
 * Turns the `References` section of a page into a list. A section with anything but the entries
 * above (another shape of `typedoc-plugin-markdown`) is left as it is and reported, so that no
 * text is lost.
 *
 * @param {string} contents The Markdown of a page.
 * @param {(message: string) => void} warn
 * @returns {string} The Markdown with the section as a list.
 */
function listReferences(contents, warn) {
  const start = contents.indexOf(REFERENCES);
  if (start < 0) return contents;
  const body = start + REFERENCES.length;
  const next = contents.indexOf('\n## ', body);
  const end = next < 0 ? contents.length : next;
  const section = contents.slice(body, end);

  const rest = section.replace(REFERENCE, '').replace(/^\*\*\*$/gm, '');
  if (rest.trim() !== '') {
    warn(
      `typedoc/plugin.mjs: a "References" section has another shape, left as it is: ${rest.trim().slice(0, 80)}`,
    );
    return contents;
  }

  const items = [...section.matchAll(REFERENCE)].map(([, name, verb, target, url]) =>
    verb === 'Re-exports' ? `- [${name}](${url})` : `- [${name}](${url}), renamed from ${target}`,
  );
  const intro = 'Each name links to the page where it is documented.';
  return `${contents.slice(0, body)}\n${intro}\n\n${items.join('\n')}\n${contents.slice(end)}`;
}

/** @param {import('typedoc').Application} app */
export function load(app) {
  app.renderer.on(PageEvent.END, (page) => {
    if (page.contents !== undefined) {
      page.contents = listReferences(page.contents, (message) => app.logger.warn(message));
    }
  });

  app.converter.on(Converter.EVENT_RESOLVE_BEGIN, (context) => {
    const seen = new Set();
    for (const module of context.project.children ?? []) {
      const name = MODULE_NAMES.get(module.name);
      if (name === undefined) {
        app.logger.warn(
          `typedoc/plugin.mjs: no public name for the module "${module.name}"; add it to MODULE_NAMES.`,
        );
        continue;
      }
      module.name = name;
      seen.add(module.name);
    }
    for (const name of MODULE_NAMES.values()) {
      if (!seen.has(name)) app.logger.warn(`typedoc/plugin.mjs: the module "${name}" is missing.`);
    }
  });

  app.renderer.on(RendererEvent.BEGIN, (event) => {
    if (!existsSync(event.outputDirectory)) return;
    for (const entry of readdirSync(event.outputDirectory)) {
      if (entry !== OVERVIEW) {
        rmSync(join(event.outputDirectory, entry), { recursive: true, force: true });
      }
    }
  });

  app.renderer.on(RendererEvent.END, (event) => {
    rmSync(join(event.outputDirectory, 'index.md'), { force: true });
  });
}
