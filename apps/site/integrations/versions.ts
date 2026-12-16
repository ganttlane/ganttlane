import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AstroIntegration } from 'astro';

import { unpinnedCommands } from '../src/lib/install-commands.ts';
import { variant } from '../src/lib/site-variant.ts';
import { archiveHref, BRANCH_LINK, VERSIONS_FILE } from '../src/lib/versions.ts';

/** The start of a link or an image, and its address. */
const LINK = /(<(?:a\b[^>]*?\shref|img\b[^>]*?\ssrc)=)"([^"]*)"/g;
/** The address of any element. */
const ADDRESS = /\s(?:href|src)="([^"]*)"/g;

/**
 * Finishes the build for its place among the versions of the documentation (`src/lib/versions.ts`).
 *
 * The current site gets the list of versions at its root, `versions.json`, which the archives of
 * older releases read to offer the versions that came after them.
 *
 * An archive keeps its reader in its version: the pages link to files of the repository on `main`
 * and here and there name the public site in full, both by hand (the guides, the READMEs of the
 * examples) and from code (TypeDoc's source links, `readme.ts`, the migration page). Changing them
 * in the built pages covers every one of them, those written later included.
 *
 * Its install commands name its major version, which `ec.config.mjs` writes into the code blocks.
 *
 * The build stops if a link to a branch or an install command without a version is left, as an
 * archive cannot be mended after it is published.
 */
export function versionedSite(): AstroIntegration {
  return {
    name: 'versioned-site',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        if (!variant.archive) {
          writeFileSync(`${root}${VERSIONS_FILE}`, `${JSON.stringify(variant.versions)}\n`);
          return;
        }
        let count = 0;
        for (const page of globSync('**/*.html', { cwd: root })) {
          const html = readFileSync(`${root}${page}`, 'utf8');
          const kept = html.replaceAll(LINK, (_, start: string, href: string) => {
            const to = archiveHref(href, variant);
            if (to !== href) count += 1;
            return `${start}"${to}"`;
          });
          for (const [, address = ''] of kept.matchAll(ADDRESS)) {
            if (BRANCH_LINK.test(address))
              throw new Error(`${page}: a link to a branch, ${address}`);
          }
          const [command] = unpinnedCommands(kept);
          if (command !== undefined) {
            throw new Error(`${page}: an install command with no version, "${command}"`);
          }
          if (kept !== html) writeFileSync(`${root}${page}`, kept);
        }
        logger.info(`${count} links point into the archive or at the tag of ${variant.version}.`);
      },
    },
  };
}
