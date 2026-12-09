/**
 * The links of "On this page" (Starlight's table of contents: the column of a wide screen and the
 * dropdown of a narrow one) move the page to a heading without a new entry in the history.
 *
 * A link to `#heading` is a navigation: the browser pushes an entry, so a reader who has used the
 * contents to find a section needs one Back for each click before the page they came from. Here
 * the click is taken over and does what the browser would, but replaces the entry (the hash in
 * the address bar is the heading, and a reload or a shared link lands on it):
 *
 * - `scrollIntoView` puts the heading where a link would: below the sticky bars, by the
 *   `scroll-padding-top` Starlight sets on `<html>` (and the `scroll-margin` of the heading, if it
 *   has one), jumping, since no `scroll-behavior` is set;
 * - focus goes to the heading, as the browser's sequential focus navigation starting point goes,
 *   so that the next Tab continues from there and a screen reader reads the heading. A heading is
 *   not focusable, so it is made so (`tabindex="-1"`) until focus leaves it.
 *
 * Only the two tables of contents are changed. The anchor links of the content (the `#` beside a
 * heading) and every other link keep what the browser does with them. A modified click (to open
 * in a tab, to download) and a click on a link that points nowhere on the page are left to the
 * browser. Starlight's own handling of the links keeps working: the highlight of the section in
 * view follows the scroll (it is no click handler), and the dropdown that closes on a click still
 * hears it, as nothing is stopped.
 */
const TOC_LINK = 'starlight-toc a[href^="#"], mobile-starlight-toc a[href^="#"]';

/** The element a link of the contents points at, or `undefined` if there is none. */
function headingOf(link: HTMLAnchorElement): HTMLElement | undefined {
  try {
    return document.getElementById(decodeURIComponent(link.hash.slice(1))) ?? undefined;
  } catch {
    return undefined; // a malformed escape: the browser deals with it
  }
}

/** Moves focus to the heading (and the point the next Tab continues from), leaving no trace. */
function focusHeading(heading: HTMLElement): void {
  const made = !heading.hasAttribute('tabindex');
  if (made) {
    heading.setAttribute('tabindex', '-1');
    heading.dataset.tocFocus = '';
  }
  // The page is scrolled by `scrollIntoView`, with the padding under the bars.
  heading.focus({ preventScroll: true });
  if (!made) return;
  const clear = (): void => {
    heading.removeAttribute('tabindex');
    delete heading.dataset.tocFocus;
  };
  // Until focus leaves; at once if it never came (a heading that is not shown cannot take it).
  if (document.activeElement === heading) heading.addEventListener('blur', clear, { once: true });
  else clear();
}

function onClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest(TOC_LINK) : null;
  if (!(link instanceof HTMLAnchorElement)) return;
  const heading = headingOf(link);
  if (heading === undefined) return;

  event.preventDefault();
  history.replaceState(history.state, '', link.hash);
  heading.scrollIntoView();
  focusHeading(heading);
}

// One listener on the document serves both contents, which Starlight draws on every page that has
// one; this module is loaded once per page, whatever the number of components that ask for it.
document.addEventListener('click', onClick);
