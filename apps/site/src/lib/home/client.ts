import { nameRegions } from '../region-names';
import type { Mount } from './stage';

/**
 * The client side of the home page: every `[data-home-chart]` is mounted once it comes near the
 * window, from a module that is loaded then. Until that it keeps the height it will have, so the
 * page does not move.
 */
const MOUNTS: Record<string, () => Promise<Mount>> = {
  office: async () => (await import('./office')).mountOffice,
  calendar: async () => (await import('./blocks')).mountCalendar,
  links: async () => (await import('./blocks')).mountLinks,
  large: async () => (await import('./blocks')).mountLarge,
  themes: async () => (await import('./blocks')).mountThemes,
};

async function wake(host: HTMLElement): Promise<void> {
  const load = MOUNTS[host.dataset.homeChart ?? ''];
  if (!load) return;
  const mount = await load();
  await mount(host);
  host.toggleAttribute('data-ready', true);
}

const near = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting || !(target instanceof HTMLElement)) continue;
      near.unobserve(target);
      wake(target).catch((error: unknown) => {
        console.error(error);
      });
    }
  },
  { rootMargin: '60% 0px' },
);

for (const host of document.querySelectorAll<HTMLElement>('[data-home-chart]')) near.observe(host);

// The charts and the code of a section are named after its heading: the page has several of each.
for (const section of document.querySelectorAll<HTMLElement>('.home section')) {
  const heading = section.querySelector('h2')?.textContent.trim();
  if (heading) nameRegions(section, heading);
}
