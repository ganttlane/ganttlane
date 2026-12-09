/**
 * The reader's place in the sidebar, on a page whose sidebar links to its own headings (a group of
 * examples: `/examples/<group>/#<slug>`). Starlight marks the link to the page itself, and such a
 * page has none; here the link of the section in view is marked (`aria-current="location"`, drawn
 * as Starlight draws the current page), and the mark follows the scroll.
 *
 * The section in view is the one "On this page" marks: Starlight's table of contents follows the
 * scroll, so the two never disagree. Of its two copies (the column of a wide screen, the dropdown
 * of a narrow one) the one on the screen is followed. Before it has looked (it starts when the
 * browser is idle), the heading the address points at is the place. At the top of the page, above
 * the first of them, no link is marked.
 */
const TOC = 'starlight-toc, mobile-starlight-toc';

const sidebar = document.getElementById('starlight__sidebar');
const links = [...(sidebar?.querySelectorAll<HTMLAnchorElement>('a[href*="#"]') ?? [])].filter(
  (link) => link.pathname === location.pathname && link.hash !== '',
);

/** Marks the link to `hash`, and no other. */
function mark(hash: string): void {
  for (const link of links) {
    if (link.hash === hash) link.setAttribute('aria-current', 'location');
    else if (link.getAttribute('aria-current') === 'location') link.removeAttribute('aria-current');
  }
}

if (links.length > 0) {
  mark(location.hash);
  const observer = new MutationObserver((records) => {
    for (const { target } of records) {
      if (
        !(target instanceof HTMLAnchorElement) ||
        target.getAttribute('aria-current') !== 'true'
      ) {
        continue;
      }
      // The copy that is not on the screen measures from other bars, and may differ at a border.
      const toc = target.closest(TOC);
      if (toc === null || toc.getClientRects().length === 0) continue;
      mark(target.hash);
      return;
    }
  });
  for (const toc of document.querySelectorAll(TOC)) {
    observer.observe(toc, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  }
}
