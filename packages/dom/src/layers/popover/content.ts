import { showsNothing } from '../../dom-utils';
import {
  createHtml,
  disposableOf,
  type GanttClassNames,
  type GanttPart,
  partClass,
} from '../../shared';
import type { DisposableNode, TooltipAction, TooltipContent } from './types';

const NO_ACTIONS: readonly never[] = Object.freeze([]);

/** The texts of the structured form, and the part each is. */
const TEXTS = [
  ['title', 'popoverTitle'],
  ['subtitle', 'popoverSubtitle'],
  ['details', 'popoverDetails'],
] as const;

/**
 * Renders popover content into `host`, replacing what is there. Safe by type: a
 * string and every part of the structured form is a text node, a `Node` (or the `node` of a
 * `DisposableNode`) is appended as it is, and markup is parsed only for the explicit `{ html }`
 * form, which is the caller's responsibility (see {@link TooltipContent}). A node that is already
 * the only child of `host` stays where it is: taking it out and putting it back would lose the
 * focus and the selection in it. Disposing a `DisposableNode` is the caller's business, not this
 * function's.
 *
 * @param document - The chart's document.
 * @param host - The popover element.
 * @param content - What to show; `null` and `undefined` leave `host` empty.
 * @param menu - `true` for a menu: its buttons are `role="menuitem"`.
 * @param classNames - `display.classNames`; default none.
 * @returns The actions in the content, in order; a button's `data-action` is its index.
 */
export function fillContent<TContext>(
  document: Document,
  host: HTMLElement,
  content: TooltipContent<TContext> | null | undefined,
  menu: boolean,
  classNames: GanttClassNames = {},
): readonly TooltipAction<TContext>[] {
  if (content == null) {
    host.replaceChildren();
    return NO_ACTIONS;
  }
  const hosted = disposableOf(content);
  const form = content as Exclude<TooltipContent<TContext>, DisposableNode>;
  if (hosted !== undefined || (typeof form !== 'string' && 'nodeType' in form)) {
    const node = hosted?.node ?? (form as Node);
    // The same node as before (a framework's host, made again for new inputs) is not moved.
    if (host.firstChild !== node || host.childNodes.length !== 1) host.replaceChildren(node);
    return NO_ACTIONS;
  }
  host.replaceChildren();
  if (typeof form === 'string') {
    host.append(form);
    return NO_ACTIONS;
  }
  if ('html' in form) {
    // The one sanctioned HTML sink: explicit `{ html }`, never a string or a field.
    // eslint-disable-next-line no-restricted-properties -- caller-supplied markup by design
    host.innerHTML = form.html;
    // Elements around nothing but whitespace show nothing: the popover is empty.
    if (showsNothing(host)) host.replaceChildren();
    return NO_ACTIONS;
  }
  const cls = (part: GanttPart): string => partClass(classNames, part);
  for (const [key, part] of TEXTS) {
    const text = form[key];
    if (text?.trim()) {
      host.append(createHtml(document, 'div', { class: cls(part) }, text));
    }
  }
  const actions = form.actions ?? NO_ACTIONS;
  if (actions.length > 0) {
    const role = menu ? 'menuitem' : undefined;
    const list = createHtml(document, 'div', { class: cls('popoverActions') });
    actions.forEach(({ label, disabled, destructive, group }, index) => {
      if (menu && index > 0 && group !== actions[index - 1]?.group) {
        list.append(
          createHtml(document, 'div', { class: cls('popoverSeparator'), role: 'separator' }),
        );
      }
      list.append(
        createHtml(
          document,
          'button',
          {
            type: 'button',
            class: cls('popoverAction'),
            role,
            'data-action': index,
            // Not `disabled`: the arrow keys still reach it, and a screen reader says what it is.
            'aria-disabled': disabled === true ? 'true' : undefined,
            'data-destructive': destructive === true,
          },
          label,
        ),
      );
    });
    host.append(list);
  }
  return actions;
}

/**
 * Whether filled content shows nothing: no element and no text but whitespace. An
 * empty popover is not shown at all.
 *
 * @param host - The popover element, after {@link fillContent}.
 * @returns `true` for nothing to show.
 */
export function isEmptyContent(host: HTMLElement): boolean {
  return host.firstElementChild === null && host.textContent.trim() === '';
}
