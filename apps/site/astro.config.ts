import { fileURLToPath } from 'node:url';

import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import starlightTypeDoc, { typeDocSidebarGroup } from 'starlight-typedoc';
import { defaultClientConditions, defaultServerConditions, searchForWorkspaceRoot } from 'vite';

import { readExamples } from '../../examples/discover.ts';
import { groupByCategory } from '../../examples/meta.ts';
import { exampleAliases } from '../../examples/resolve.ts';
import { devRoot } from './integrations/dev-root.ts';
import { exampleCode } from './integrations/example-code.ts';
import { exampleStyles } from './integrations/example-styles.ts';
import { migrationPage } from './integrations/migration-page.ts';
import { versionedSite } from './integrations/versions.ts';
import { groupSlug } from './src/lib/example-groups.ts';
import { variant } from './src/lib/site-variant.ts';
import { SITE_ORIGIN } from './src/lib/versions.ts';
import { typeDocOptions } from './typedoc/options.ts';
import { apiSidebar } from './typedoc/sidebar.ts';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/**
 * A page's sidebar holds the branch of that page, open (`src/route-data.ts`). Starlight saves which
 * groups the reader opened or closed and where the sidebar was scrolled, and applies both to the
 * next page. This script, run before the sidebar is drawn, drops the saved groups, which could
 * close the branch of the page. Once the page is parsed it scrolls the sidebar to the entry of the
 * page if that is out of sight, as it is far down a long branch; on a narrow screen it does so
 * when the menu is opened, as the sidebar is not laid out before. `sl-sidebar-state` and
 * `starlight__sidebar` are Starlight's names; the site tests watch the result.
 */
const SIDEBAR_SCRIPT = `
try {
  const state = JSON.parse(sessionStorage.getItem('sl-sidebar-state'));
  if (state) sessionStorage.setItem('sl-sidebar-state', JSON.stringify({ ...state, open: [] }));
} catch {}
function revealCurrent() {
  const pane = document.getElementById('starlight__sidebar');
  const link = pane?.querySelector('a[aria-current="page"]');
  // Not laid out: the closed menu of a narrow screen.
  if (!link?.offsetParent) return;
  const outer = pane.getBoundingClientRect();
  const inner = link.getBoundingClientRect();
  if (inner.top >= outer.top && inner.bottom <= outer.bottom) return;
  pane.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2;
}
addEventListener('DOMContentLoaded', () => {
  revealCurrent();
  document.getElementById('starlight__sidebar')?.addEventListener('toggle', (event) => {
    if (event.newState === 'open') revealCurrent();
  });
});
`;

/**
 * The Examples group of the sidebar: one group per `category`, with a link to each example on the
 * page of the group (`/examples/<group>/#<slug>`). The page of a group opens its own group and
 * shows the others as links to their pages (`src/route-data.ts`).
 */
function exampleSidebar() {
  const groups = groupByCategory(readExamples(here('../../examples')));
  return {
    label: 'Examples',
    items: [
      { label: 'All examples', link: '/examples/' },
      ...groups.map(({ category, examples }) => ({
        label: category,
        items: examples.map(({ slug, title }) => ({
          label: title,
          link: `/examples/${groupSlug(category)}/#${slug}`,
        })),
      })),
    ],
  };
}

/** The concept pages, in the order a reader needs them (the overview first). */
const CONCEPTS = [
  'tasks-and-records',
  'links-and-types',
  'dates-and-time',
  'granularity-and-alignment',
  'work-calendar',
  'hierarchy',
  'propagation-and-conflicts',
  'data-ownership',
  'change-sets-and-hooks',
  'edit-sessions-and-history',
  'issues',
];

/** The Guides group of the sidebar: the concepts, then one page per topic. */
const guidesSidebar = {
  label: 'Guides',
  items: [
    {
      label: 'Concepts',
      items: [
        { slug: 'guides/concepts', label: 'Overview' },
        ...CONCEPTS.map((page) => ({ slug: `guides/concepts/${page}` })),
      ],
    },
    ...[
      'options',
      'events',
      'methods',
      'theming',
      'react',
      'react-compound',
      'task-list',
      'toolbar',
      'custom-renderers',
      'performance',
      'accessibility',
      'versioning',
      'migration',
      'faq',
    ].map((page) => ({ slug: `guides/${page}` })),
  ],
};

const { archive, base } = variant;

// https://ganttlane.github.io/ganttlane/ (GitHub Pages, project site: hence the base). An archive
// of a release is the same site under `v<major>/` (`src/lib/site-variant.ts`).
export default defineConfig({
  // An archive is not indexed: without `site` it has no sitemap and no canonical links.
  ...(archive ? {} : { site: SITE_ORIGIN }),
  base,
  integrations: [
    // Writes the Migration page from `MIGRATION.md` (before Starlight reads the content).
    migrationPage(),
    // Keeps each example's stylesheets (the library's included) off the pages that do not show it.
    exampleStyles(),
    // The root of the dev server leads to the base.
    devRoot(),
    starlight({
      title: 'ganttlane',
      description:
        'An interactive Gantt chart library for the web: a framework-agnostic TypeScript core, a vanilla DOM renderer with a themable stylesheet, and React bindings.',
      logo: {
        light: './src/assets/brand/logo-light.svg',
        dark: './src/assets/brand/logo-dark.svg',
        alt: 'ganttlane',
        replacesTitle: true,
      },
      head: [
        {
          tag: 'link',
          attrs: { rel: 'apple-touch-icon', href: `${base}apple-touch-icon.png` },
        },
        { tag: 'script', content: SIDEBAR_SCRIPT },
        ...(archive
          ? [{ tag: 'meta' as const, attrs: { name: 'robots', content: 'noindex' } }]
          : []),
      ],
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/ganttlane/ganttlane' }],
      // The pages of an archive are what a release said: there is nothing to edit.
      ...(archive
        ? {}
        : { editLink: { baseUrl: 'https://github.com/ganttlane/ganttlane/edit/dev/apps/site/' } }),
      customCss: [
        './src/styles/accent.css',
        './src/styles/site.css',
        './src/styles/sidebar.css',
        './src/styles/toc.css',
        './src/styles/examples.css',
        './src/styles/home.css',
      ],
      components: {
        // Only the home page has a hero.
        Hero: './src/components/home/HomeHero.astro',
        Sidebar: './src/components/Sidebar.astro',
        // The links of "On this page" replace the history entry instead of adding one.
        PageSidebar: './src/components/PageSidebar.astro',
        // The version label (header, and the menu of a narrow screen).
        SocialIcons: './src/components/SocialIcons.astro',
        // The line of an archive that says it is an older version.
        ...(archive ? { Banner: './src/components/ArchiveBanner.astro' } : {}),
      },
      // The 404 page is `src/pages/404.astro`. Starlight's own route reads an entry `404` of the
      // docs collection, which `[...slug]` then renders a second time (a build warning).
      disable404Route: true,
      // Leaves each page the branch of the sidebar it sits on.
      routeMiddleware: './src/route-data.ts',
      // The API sidebar is finished by `apiSidebar`, so it must come after TypeDoc's plugin.
      plugins: [starlightTypeDoc(typeDocOptions), apiSidebar()],
      sidebar: [
        {
          label: 'Getting started',
          items: ['introduction', 'installation', 'quick-start'].map((page) => ({
            slug: `getting-started/${page}`,
          })),
        },
        guidesSidebar,
        exampleSidebar(),
        // Replaced by the groups `starlight-typedoc` generates (`typedoc/options.ts`).
        typeDocSidebarGroup,
      ],
    }),
    // Loads the hidden files of the examples when they are opened. After Starlight, whose search
    // index is built from the whole pages.
    exampleCode(),
    // The islands of the live demos (`src/components/ReactDemo.tsx`).
    react(),
    // The list of versions, or the links of an archive. Last: it reads the finished pages.
    versionedSite(),
  ],
  vite: {
    // For the `tailwind` example alone: it leaves a stylesheet that has no rule of Tailwind as it is.
    plugins: [tailwindcss()],
    resolve: {
      // The packages from source, as the playground has them: no build step, and the examples
      // (which the site imports) are exactly what the tests run.
      conditions: ['@ganttlane/source', ...defaultClientConditions],
      dedupe: ['react', 'react-dom'],
      alias: exampleAliases(),
    },
    ssr: {
      resolve: { conditions: ['@ganttlane/source', ...defaultServerConditions] },
    },
    environments: {
      // The pages are prerendered (the site is static) from a bundle that has every dependency
      // inside it. Left to Vite, a dependency of Astro (`cookie`, …) stays an `import` when a
      // `node_modules` of a parent directory happens to have a package of that name, and Node
      // then loads that one from `dist/.prerender`, whatever version it is.
      prerender: { resolve: { noExternal: true } },
    },
    server: {
      fs: {
        // The examples and the packages are outside the site's folder.
        allow: [searchForWorkspaceRoot(here('.')), here('../../examples'), here('../../packages')],
      },
    },
  },
});
