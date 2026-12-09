// Declares `starlightRoute` on `Astro.locals` (Starlight's global types).
/// <reference types="@astrojs/starlight" />
import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';

type SidebarEntry = StarlightRouteData['sidebar'][number];
type SidebarLink = Extract<SidebarEntry, { type: 'link' }>;

/**
 * The link of the module whose export `path` is the page of: the longest module address the path
 * is under (`dom/facade/…` is under both `dom/` and `dom/facade/`).
 */
function moduleOf(entries: SidebarEntry[], path: string): SidebarLink | undefined {
  let found: SidebarLink | undefined;
  for (const entry of entries) {
    if (entry.type !== 'link' || !entry.label.startsWith('@ganttlane/')) continue;
    if (!path.startsWith(entry.href)) continue;
    if (entry.href.length > (found?.href.length ?? 0)) found = entry;
  }
  return found;
}

/**
 * The sidebar lists the API reference by module only (`typedoc/sidebar.ts`). On the page of an
 * export, its module becomes a group with the module's page and that export, so that the sidebar
 * shows where the reader is.
 */
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  const path = context.url.pathname;

  route.sidebar = route.sidebar.map((group) => {
    if (group.type !== 'group') return group;
    // A page the group already lists is marked there: `dom/facade/` is a module of its own, though
    // its address is under `dom/`.
    if (group.entries.some((entry) => entry.type === 'link' && entry.isCurrent)) return group;
    const module = moduleOf(group.entries, path);
    if (module === undefined) return group;
    const current: SidebarEntry = {
      type: 'group',
      label: module.label,
      collapsed: false,
      badge: undefined,
      entries: [
        { ...module, label: 'Overview' },
        {
          type: 'link',
          label: route.entry.data.title,
          href: path,
          isCurrent: true,
          badge: undefined,
          attrs: {},
        },
      ],
    };
    return {
      ...group,
      entries: group.entries.map((entry) => (entry === module ? current : entry)),
    };
  });
});
