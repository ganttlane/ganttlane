import { type DisposableNode, disposableOf } from './elements';

/**
 * What `@ganttlane/react` puts on the `DisposableNode` of a bar and of a header cell, under this
 * symbol: a way to learn that what it renders later is nothing at all (`null`), for which the
 * chart draws its own bar or label. It is private to the two packages, which are released
 * together; the React package declares the same symbol.
 */
const CONTENT_EMPTY = Symbol.for('ganttlane.content-empty');

/**
 * Takes the function to call when what is rendered turns into nothing, or into something, in place
 * of the one given before, and returns whether it is nothing now.
 */
type EmptySource = (listener: (empty: boolean) => void) => boolean;

/** A node a render function gave in place of something the chart draws. */
export interface CustomContent {
  /** What is shown. */
  readonly node: Node;
  /** Ends the life of {@link CustomContent.node} when it came as a `DisposableNode`. */
  readonly dispose: (() => void) | undefined;
  /** Whether its owner says that there is nothing in the node: the chart's own look is shown. */
  empty: boolean;
}

/**
 * Whether a value looks like a DOM node (works across documents, unlike `instanceof`).
 *
 * @param value - Anything.
 * @returns `true` for a node.
 */
export function isNode(value: unknown): value is Node {
  return (
    typeof value === 'object' && value !== null && typeof (value as Node).nodeType === 'number'
  );
}

/**
 * Reads a render function's answer as content that replaces what the chart draws.
 *
 * @param value - What the function returned.
 * @param changed - Called when {@link CustomContent.empty} of the returned content changed.
 * @returns The content, `undefined` for every answer that is no node.
 */
export function customContentOf(
  value: unknown,
  changed: (content: CustomContent) => void,
): CustomContent | undefined {
  const hosted = disposableOf(value);
  const node = isNode(value) ? value : hosted?.node;
  if (node === undefined) return undefined;
  const content: CustomContent = { node, dispose: hosted?.dispose, empty: false };
  const source = (
    hosted as (DisposableNode & { readonly [CONTENT_EMPTY]?: EmptySource }) | undefined
  )?.[CONTENT_EMPTY];
  if (source !== undefined) {
    content.empty = source((empty) => {
      content.empty = empty;
      changed(content);
    });
  }
  return content;
}
