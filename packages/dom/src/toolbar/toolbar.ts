import { assertContainer } from '../container';
import { createDisposables, inlineKey, listen } from '../dom-utils';
import { createHtml, setAttrs } from '../shared';
import {
  pressToolbarItem,
  toolbarClass,
  toolbarGroups,
  type ToolbarHost,
  type ToolbarItem,
  toolbarItems,
  toolbarMove,
  type ToolbarSharedOptions,
  toolbarViewModes,
} from './model';

/** The options of {@link createToolbar}. */
export type ToolbarOptions = ToolbarSharedOptions;

/** A toolbar made by {@link createToolbar}. */
export interface Toolbar {
  /** Its root, `div.gantt-toolbar`. */
  readonly element: HTMLElement;
  /** Changes options; a key left out keeps its value, one given as `undefined` its default. */
  readonly setOptions: (patch: ToolbarOptions) => void;
  /** Removes what it added. Safe to call twice. */
  readonly destroy: () => void;
}

/**
 * Draws a toolbar for a chart in `container`: a button that scrolls to today, a switcher of the
 * view mode, buttons that zoom out and in one step and one that fits every task. It is one
 * tab stop; Left, Right, Home and End move between the controls. The text is the chart's
 * `strings`, the theme the chart's. Its look is optional (`@ganttlane/dom/toolbar.css`): without it
 * the controls are the browser's own, for the application to style.
 *
 * @typeParam TData - Type of `task.data`.
 * @param container - Element to draw into.
 * @param gantt - The chart, from `createGantt`.
 * @param options - The controls, the view modes offered and the theme.
 * @returns The toolbar.
 * @throws {TypeError} When `container` is not an element.
 *
 * @example
 * ```ts
 * import '@ganttlane/dom/styles.css';
 * import '@ganttlane/dom/toolbar.css';
 * import { createGantt } from '@ganttlane/dom';
 * import { createToolbar } from '@ganttlane/dom/toolbar';
 *
 * const gantt = createGantt(chart, { tasks });
 * createToolbar(bar, gantt, { viewModes: ['day', 'week', 'month'] });
 * ```
 */
export function createToolbar<TData = unknown>(
  container: HTMLElement,
  gantt: ToolbarHost<TData>,
  options: ToolbarOptions = {},
): Toolbar {
  assertContainer(container, 'createToolbar');
  const document = container.ownerDocument;
  const disposables = createDisposables();
  const controller = new AbortController();
  disposables.add(() => {
    controller.abort();
  });
  const { signal } = controller;
  let current = options;
  let destroyed = false;
  /** The control that is the tab stop. */
  let active: ToolbarItem | undefined;

  const root = createHtml(document, 'div', { role: 'toolbar' });
  container.append(root);
  disposables.add(() => {
    root.remove();
  });
  const controls = new Map<ToolbarItem, HTMLButtonElement | HTMLSelectElement>();
  /** What the children were built for, and the choices of the switcher. */
  let builtFor = '';
  let listedFor = '';
  /** What the controls show: a scroll or a drag publishes a snapshot that changes none of it. */
  let drawnFrom: readonly unknown[] = [];

  const control = (item: ToolbarItem): HTMLButtonElement | HTMLSelectElement =>
    item === 'viewMode'
      ? createHtml(document, 'select', { 'data-item': item })
      : createHtml(document, 'button', {
          type: 'button',
          'data-item': item,
        });

  const sync = (): void => {
    if (destroyed) return;
    const { state, viewMode, timeline } = gantt.core.getSnapshot();
    const direction = timeline.scale.direction;
    const appearance = gantt.getAppearance();
    const { strings, theme } = appearance;
    const from = [
      state.settings.viewModes.modes,
      viewMode,
      direction,
      appearance,
      current,
      gantt.canZoomIn,
      gantt.canZoomOut,
    ];
    if (from.every((value, i) => Object.is(value, drawnFrom[i]))) return;
    drawnFrom = from;
    const items = toolbarItems(current.items);
    if (builtFor !== items.join()) {
      builtFor = items.join();
      listedFor = '';
      controls.clear();
      for (const item of items) controls.set(item, control(item));
      root.replaceChildren(
        ...toolbarGroups(items).map((group) => {
          const boxed = group.flatMap((item) => controls.get(item) ?? []);
          return boxed.length === 1
            ? (boxed[0] as Element)
            : createHtml(document, 'div', undefined, ...boxed);
        }),
      );
    }
    if (active === undefined || !controls.has(active)) active = items[0];
    const { classNames } = current;
    for (const node of root.children) {
      if (node.localName === 'div') setAttrs(node, { class: toolbarClass('group', classNames) });
    }
    for (const [item, element] of controls) {
      const part = item === 'viewMode' ? 'select' : 'button';
      setAttrs(element, { class: toolbarClass(part, classNames) });
    }
    setAttrs(root, {
      class: toolbarClass('root', classNames),
      'aria-label': strings.toolbarLabel,
      'data-theme': current.theme ?? theme,
      // Only `rtl` is written: a toolbar of a chart that runs left to right reads as its page does.
      dir: direction === 'rtl' ? 'rtl' : undefined,
    });
    for (const [item, element] of controls) {
      element.tabIndex = item === active ? 0 : -1;
      if (element instanceof HTMLSelectElement) {
        element.setAttribute('aria-label', strings.viewMode);
        const modes = toolbarViewModes(
          state.settings.viewModes.modes,
          viewMode,
          current.viewModes,
          strings,
        );
        const listed = JSON.stringify(modes);
        if (listed !== listedFor) {
          listedFor = listed;
          element.replaceChildren(
            ...modes.map(({ id, label }) => createHtml(document, 'option', { value: id }, label)),
          );
        }
        if (element.value !== viewMode.id) element.value = viewMode.id;
      } else if (item === 'zoomIn' || item === 'zoomOut') {
        const name = strings[item];
        const can = item === 'zoomIn' ? gantt.canZoomIn : gantt.canZoomOut;
        // `aria-disabled`, not `disabled`: the button at an end keeps the focus it has.
        setAttrs(element, {
          'aria-label': name,
          title: name,
          'aria-disabled': can ? undefined : 'true',
        });
        const sign = item === 'zoomIn' ? '+' : '−';
        if (element.textContent !== sign) element.textContent = sign;
      } else {
        const name = strings[item as 'today' | 'zoomToFit'];
        if (element.textContent !== name) element.textContent = name;
      }
    }
  };

  const itemOf = (target: EventTarget | null): ToolbarItem | undefined =>
    [...controls].find(([, element]) => element === target)?.[0];

  listen(
    root,
    'click',
    (event) => {
      const target = event.target;
      const item = target instanceof HTMLButtonElement ? itemOf(target) : undefined;
      if (item !== undefined) pressToolbarItem(gantt, item);
    },
    { signal },
  );
  listen(
    root,
    'change',
    (event) => {
      if (event.target instanceof HTMLSelectElement) gantt.setViewMode(event.target.value);
    },
    { signal },
  );
  listen(
    root,
    'focusin',
    (event) => {
      const item = itemOf(event.target);
      if (item === undefined) return;
      active = item;
      for (const [each, element] of controls) element.tabIndex = each === item ? 0 : -1;
    },
    { signal },
  );
  listen(
    root,
    'keydown',
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const list = [...controls.values()];
      const from = list.indexOf(event.target as HTMLButtonElement);
      if (from < 0) return;
      // The arrows point the way they are drawn: the controls run right to left in a chart that
      // does, so the left arrow goes on to the next one.
      const to = toolbarMove(
        inlineKey(event.key, gantt.core.getSnapshot().timeline.scale.direction),
        from,
        list.length,
        event.target instanceof HTMLSelectElement,
      );
      if (to === undefined) return;
      event.preventDefault();
      list[to]?.focus();
    },
    { signal },
  );

  disposables.add(gantt.core.subscribe(sync));
  disposables.add(gantt.on('appearanceChange', sync));
  sync();

  return {
    element: root,
    setOptions(patch): void {
      if (destroyed) return;
      current = { ...current, ...patch };
      sync();
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      disposables.dispose();
    },
  };
}
