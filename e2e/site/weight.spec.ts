import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { expect, test } from '@playwright/test';

/**
 * The weight of the built site (`pnpm test:e2e:site`). GitHub Pages holds 1 GB a site, and the
 * builds of past major versions are meant to sit beside the current one. Starlight renders the
 * whole sidebar into every page, so a long list in it is paid for hundreds of times over: when the
 * API reference listed every export, each page weighed 360 kB and the site 295 MB. A page now
 * carries the branch of the tree it sits on (`apps/site/src/route-data.ts`): the largest, that of
 * `@ganttlane/core`, lists its 520 exports under their kinds, and a page of it weighs 120 kB.
 *
 * The limits leave a fifth to a third above what the build weighs. Raise one only for new content.
 */
const dist = `${import.meta.dirname}/../../apps/site/dist`;

const MAX_BUILD = 120e6;
const MAX_API = 100e6;
const MAX_API_PAGE = 400e3;
const MAX_MEDIAN_API_PAGE = 150e3;
/** The links in the sidebar of the page of an export, at most: the branch of `@ganttlane/core`. */
const MAX_SIDEBAR_LINKS_EXPORT = 700;
/** The links in the sidebar of any other page: one group of the tree, the rest are one link each. */
const MAX_SIDEBAR_LINKS = 80;

/** Every file of the build: its path from the root of the build, and its size. */
function files(): { path: string; bytes: number }[] {
  return readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = join(entry.parentPath, entry.name);
      return { path: relative(dist, file).split(sep).join('/'), bytes: statSync(file).size };
    });
}

const total = (list: { bytes: number }[]): number =>
  list.reduce((sum, { bytes }) => sum + bytes, 0);

test('NFR-DX-1: the built site stays within its weight', () => {
  const all = files();
  const api = all.filter(({ path }) => path.startsWith('api/'));
  const pages = api.filter(({ path }) => path.endsWith('.html')).sort((a, b) => a.bytes - b.bytes);

  expect(pages.length).toBeGreaterThan(300);
  expect(total(all), 'the whole build, bytes').toBeLessThan(MAX_BUILD);
  expect(total(api), 'api/, bytes').toBeLessThan(MAX_API);
  expect(pages[Math.floor(pages.length / 2)]?.bytes, 'the median API page, bytes').toBeLessThan(
    MAX_MEDIAN_API_PAGE,
  );
  expect(
    pages.filter(({ bytes }) => bytes >= MAX_API_PAGE),
    'API pages over the limit',
  ).toEqual([]);
});

test('NFR-DX-1: the sidebar of a page lists the branch of the page and no other', () => {
  const long: string[] = [];
  let exports = 0;
  let others = 0;
  for (const { path } of files()) {
    if (!path.endsWith('.html')) continue;
    const html = readFileSync(`${dist}/${path}`, 'utf8');
    const from = html.indexOf('<nav class="sidebar');
    const isExport = path.startsWith('api/ganttlane/');
    // A page without a sidebar (the home page, the 404 page) has no branch to weigh.
    if (from < 0 && !isExport) continue;

    const links = html.slice(from, html.indexOf('</nav>', from)).split('<a ').length - 1;
    // None would mean the sidebar is no longer found, not that it is short.
    expect(links, path).toBeGreaterThan(isExport ? 10 : 3);
    if (links > (isExport ? MAX_SIDEBAR_LINKS_EXPORT : MAX_SIDEBAR_LINKS)) {
      long.push(`${path}: ${links} links`);
    }
    if (isExport) exports += 1;
    else others += 1;
  }

  expect(exports).toBeGreaterThan(300);
  // The getting started pages, the guides, the gallery and a page per group of the examples (37).
  expect(others).toBeGreaterThan(30);
  expect(long).toEqual([]);
});
