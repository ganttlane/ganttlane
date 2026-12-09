import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { expect, test } from '@playwright/test';

/**
 * The weight of the built site (`pnpm test:e2e:site`). GitHub Pages holds 1 GB a site, and the
 * builds of past major versions are meant to sit beside the current one. Starlight renders the
 * whole sidebar into every page, so a long list in it is paid for hundreds of times over: when the
 * API reference listed every export, each page weighed 360 kB and the site 295 MB.
 *
 * The limits leave about a quarter above what the build weighs. Raise one only for new content.
 */
const dist = `${import.meta.dirname}/../../apps/site/dist`;

const MAX_BUILD = 70e6;
const MAX_API = 45e6;
const MAX_API_PAGE = 350e3;
const MAX_MEDIAN_API_PAGE = 60e3;
const MAX_SIDEBAR_LINKS = 130;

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

test('NFR-DX-1: the sidebar of an API page does not list the exports', () => {
  const long: string[] = [];
  let checked = 0;
  for (const { path } of files()) {
    if (!path.startsWith('api/') || !path.endsWith('.html')) continue;
    const html = readFileSync(`${dist}/${path}`, 'utf8');
    const from = html.indexOf('<nav class="sidebar');
    const links = html.slice(from, html.indexOf('</nav>', from)).split('<a ').length - 1;
    // None would mean the sidebar is no longer found, not that it is short.
    expect(links, path).toBeGreaterThan(10);
    if (links > MAX_SIDEBAR_LINKS) long.push(`${path}: ${links} links`);
    checked += 1;
  }

  expect(checked).toBeGreaterThan(300);
  expect(long).toEqual([]);
});
