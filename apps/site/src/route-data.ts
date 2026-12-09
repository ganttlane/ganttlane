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

/**
 * Starlight renders the sidebar into every page, and the whole tree (the page of every export among
 * it) was most of the weight of the site. A page carries the branch it sits on: the other sections,
 * and the other modules of the API reference, are links to their first page, which carries theirs.
 */
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  route.sidebar = route.sidebar.map((section) => {
    if (section.type !== 'group') return section;
    if (!holdsPage(section)) return asLink(section);
    return { ...section, entries: section.entries.map(moduleBranch) };
  });
});
