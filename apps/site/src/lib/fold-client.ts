/**
 * What is folded on the page of a group of examples, in the browser.
 *
 * - A long file of an example shows its first lines (`Demo.astro`, `src/styles/examples.css`), and
 *   its button opens and closes the rest. Closing it keeps the button where it was on the screen,
 *   so the reader is not left far down the page. A folded file that scrolls from inside (find in
 *   page, a selection made with the keyboard) opens, with the line it showed kept in its place.
 * - The rest of an example's README is in a `details`. An address that points at a heading inside
 *   it opens it, as not every browser does that by itself.
 */

/** Opens or closes a folded file. */
function setOpen(fold: HTMLElement, open: boolean): void {
  fold.toggleAttribute('data-open', open);
  const button = fold.querySelector<HTMLButtonElement>('.fold__toggle');
  if (!button) return;
  button.setAttribute('aria-expanded', String(open));
  const label = button.querySelector('.fold__label');
  if (label)
    label.textContent = (open ? button.dataset.labelOpen : button.dataset.labelClosed) ?? '';
}

for (const fold of document.querySelectorAll<HTMLElement>('[data-fold]')) {
  const button = fold.querySelector<HTMLButtonElement>('.fold__toggle');
  button?.addEventListener('click', () => {
    const open = !fold.hasAttribute('data-open');
    const before = button.getBoundingClientRect().top;
    setOpen(fold, open);
    if (!open)
      window.scrollBy({ top: button.getBoundingClientRect().top - before, behavior: 'instant' });
  });

  // On the fold, as the `<pre>` may come later (`code-client.ts`); `scroll` does not bubble.
  fold.addEventListener(
    'scroll',
    ({ target }) => {
      if (!(target instanceof HTMLPreElement)) return;
      const shift = target.scrollTop;
      if (shift === 0 || fold.hasAttribute('data-open')) return;
      setOpen(fold, true);
      window.scrollBy({ top: shift, behavior: 'instant' });
    },
    { capture: true },
  );
}

/** The id the address points at: its hash, decoded when it can be. */
function targetId(): string {
  const hash = location.hash.slice(1);
  try {
    return decodeURIComponent(hash);
  } catch {
    return hash; // a `%` that starts no escape
  }
}

/** Opens the folded README that holds the heading the address points at, and shows the heading. */
function revealTarget(): void {
  const id = targetId();
  if (id === '') return;
  const target = document.getElementById(id);
  const details = target?.closest('details');
  if (!target || !details || details.open) return;
  details.open = true;
  target.scrollIntoView();
}

revealTarget();
addEventListener('hashchange', revealTarget);
