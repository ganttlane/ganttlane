// Declares `starlightRoute` on `Astro.locals` (Starlight's global types).
/// <reference types="@astrojs/starlight" />
import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';

import { BRANCH_HINT_ID } from './lib/branch';

type SidebarEntry = StarlightRouteData['sidebar'][number];
type SidebarGroup = Extract<SidebarEntry, { type: 'group' }>;
type SidebarLink = Extract<SidebarEntry, { type: 'link' }>;

/**
 * Whether the entry lists the page being read as its own. A `References` group does not: what a
 * module re-exports is a page of another module.
 */
function holdsPage(entry: SidebarEntry): boolean {
  if (entry.type === 'link') return entry.isCurrent;
  return entry.label !== 'References' && entry.entries.some(holdsPage);
}

function firstLink(group: SidebarGroup): SidebarLink | undefined {
  for (const entry of group.entries) {
    const link = entry.type === 'link' ? entry : firstLink(entry);
    if (link !== undefined) return link;
  }
  return undefined;
}

/**
 * A group without its contents: one link, to its first page. It is marked as a branch, which the
 * style draws with the arrow of a closed group and the hint describes (`src/styles/sidebar.css`).
 */
function asLink(group: SidebarGroup): SidebarEntry {
  const first = firstLink(group);
  if (first === undefined) return group;
  return {
    ...first,
    label: group.label,
    badge: group.badge,
    isCurrent: false,
    attrs: { 'data-branch': true, 'aria-describedby': BRANCH_HINT_ID },
  };
}

/**
 * A module of the API reference that the page is not in is a link to the module's page. The module
 * the page is in keeps all of its kinds (Functions, Interfaces, ...), the one with the page open.
 */
function moduleBranch(entry: SidebarEntry): SidebarEntry {
  if (entry.type !== 'group' || !entry.label.startsWith('@ganttlane/')) return entry;
  return holdsPage(entry) ? entry : asLink(entry);
}

/** The page a link leads to, without the heading it points at. */
function pathOf(href: string): string {
  return href.replace(/#.*$/, '');
}

/**
 * Whether the entry links to the page at `pathname`, or to a heading of it: the examples are
 * headings of the page of their group, which no link of the sidebar marks as the page.
 */
function linksPath(entry: SidebarEntry, pathname: string): boolean {
  if (entry.type === 'link') return pathOf(entry.href) === pathname;
  return entry.entries.some((item) => linksPath(item, pathname));
}

/**
 * The Examples section on a page of it: the group of the page open, with a link to each example on
 * it, and the other groups links to their pages, with the arrow of a closed branch.
 */
function examplesBranch(section: SidebarGroup, pathname: string): SidebarEntry {
  const entries = section.entries.map((entry): SidebarEntry => {
    if (entry.type !== 'group' || linksPath(entry, pathname)) return entry;
    const link = asLink(entry);
    return link.type === 'link' ? { ...link, href: pathOf(link.href) } : link;
  });
  return { ...section, entries };
}

/**
 * Starlight renders the sidebar into every page, and the whole tree (the page of every export among
 * it) was most of the weight of the site. A page carries the branch it sits on: the other sections,
 * and the other modules of the API reference, are links to their first page, which carries theirs.
 * A group of the examples is a page of its own, so the other groups are links to their pages.
 */
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const { pathname } = context.url;
  route.sidebar = route.sidebar.map((section) => {
    if (section.type !== 'group') return section;
    if (section.label === 'Examples' && linksPath(section, pathname)) {
      return examplesBranch(section, pathname);
    }
    if (!holdsPage(section)) return asLink(section);
    return { ...section, entries: section.entries.map(moduleBranch) };
  });
});
