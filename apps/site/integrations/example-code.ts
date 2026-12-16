import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AstroIntegration } from 'astro';

/** Where the files go, in the build. Their names carry a hash of what they hold. */
const FOLDER = '_astro/code';

/** A hidden file of an example as `Demo.astro` marks it: its number of lines, then its code block. */
const MARKED = /<!--example-code (\d+)-->([\s\S]*?)<!--\/example-code-->/g;

/** The end of a code block of Expressive Code, after its `<pre>` and its copy button. */
const BLOCK_END = '</figure></div>';

/**
 * Takes the code of the files an example does not show at first (every tab but the first) out of
 * the page of its group, each into a file of its own, which `src/lib/code-client.ts` loads once its
 * tab is open and near the window. The highlighted code was most of such a page: every word of it
 * is an element, and the tabs held three quarters of them, unseen.
 *
 * The frame of the file stays, with its name, around an empty `<pre>` that knows how many lines it
 * is to have (`src/styles/examples.css`), so the page does not move when the code comes.
 *
 * The search of the site finds the code as before: Pagefind reads the whole pages, in Starlight's
 * hook, and this one comes after it. So this integration must stay below `starlight()` in
 * `astro.config.ts`; the build stops when there is no index yet. The dev server leaves the pages
 * whole.
 */
export function exampleCode(): AstroIntegration {
  let base = '/';
  return {
    name: 'example-code',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        if (!existsSync(`${root}pagefind/pagefind-entry.json`)) {
          throw new Error(
            'The search index is built from the whole pages: exampleCode() comes after starlight().',
          );
        }
        mkdirSync(`${root}${FOLDER}`, { recursive: true });
        let count = 0;
        for (const page of globSync('examples/*/index.html', { cwd: root })) {
          const html = readFileSync(`${root}${page}`, 'utf8');
          const light = html.replaceAll(MARKED, (_, lines: string, block: string) => {
            const from = block.indexOf('<pre');
            const code = block.slice(from, -BLOCK_END.length);
            if (from < 0 || !block.endsWith(BLOCK_END) || /<(?:script|link|style)\b/.test(block)) {
              throw new Error(`${page}: a code block is not what Expressive Code used to write.`);
            }
            const name = `${createHash('sha256').update(code).digest('hex').slice(0, 12)}.html`;
            writeFileSync(`${root}${FOLDER}/${name}`, code);
            count += 1;
            const empty = `<pre data-code-src="${base}${FOLDER}/${name}" style="--code-lines: ${lines}"><code></code></pre>`;
            return `${block.slice(0, from)}${empty}${BLOCK_END}`;
          });
          if (light.includes('example-code '))
            throw new Error(`${page}: a code block was left in.`);
          if (light !== html) writeFileSync(`${root}${page}`, light);
        }
        if (count === 0) throw new Error('No file of an example was found: see Demo.astro.');
        logger.info(`${count} hidden files of the examples are loaded when they are opened.`);
      },
    },
  };
}
