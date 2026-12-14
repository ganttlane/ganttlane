/**
 * The keyboard of a menu (`role="menu"`): the arrow keys, Home, End and Tab. It knows nothing
 * about what opened the menu, so any menu of the chart can use it.
 */

/** What is an item of a menu, also in content an application drew itself. */
export const MENU_ITEMS = '[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]';

/**
 * Handles a key pressed in a menu. Up and Down move to the previous and next item and go around,
 * Home and End to the first and last; an item with `aria-disabled` is reached like any other, one
 * with the `disabled` attribute cannot take the focus and is skipped. Keys that move are
 * prevented, so that they scroll nothing.
 *
 * @param event - A `keydown` inside the menu.
 * @param menu - The menu.
 * @returns `'close'` for Tab, which leaves a menu: the caller closes it and lets the browser move
 * the focus on from where it put it back.
 */
export function menuKey(event: KeyboardEvent, menu: Element): 'close' | undefined {
  const { key } = event;
  if (key === 'Tab') return 'close';
  if (event.altKey || event.ctrlKey || event.metaKey) return undefined;
  const items = [...menu.querySelectorAll<HTMLElement>(MENU_ITEMS)].filter(
    (item) => !item.matches(':disabled'),
  );
  const at = items.findIndex((item) => item.contains(event.target as Node));
  const to =
    key === 'ArrowDown'
      ? (at + 1) % items.length
      : key === 'ArrowUp'
        ? (at <= 0 ? items.length : at) - 1
        : key === 'Home'
          ? 0
          : key === 'End'
            ? items.length - 1
            : undefined;
  // Without items the keys stay what they are.
  if (to === undefined || items.length === 0) return undefined;
  event.preventDefault();
  items[to]?.focus({ preventScroll: true });
  return undefined;
}
