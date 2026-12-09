/** The two elements of a custom label a measurement touches. */
export interface MeteredBox {
  /** The label's `foreignObject`. */
  readonly box: Element;
  /** `div.gantt__bar-label-content` in it. */
  readonly wrapper: HTMLElement;
}

/** Reads how wide custom labels are, see {@link createLabelMeter}. */
export interface LabelMeter<T> {
  /**
   * Measures the label before the next paint, and again whenever what is in it changes size.
   * Asking again for the same `content` does nothing; another one is measured anew.
   */
  watch(item: T, content: unknown): void;
  /** Forgets the label: it is gone, or its width no longer matters. */
  unwatch(item: T): void;
  /** Stops observing. */
  destroy(): void;
}

/**
 * The widest a label may read and still count as not laid out: a chart that is not displayed, or a
 * stylesheet without the rule for `data-measure`, whose wrapper is as wide as the box.
 */
const UNKNOWN_WIDTH = 1;

/**
 * How wide each label is by itself, whatever room it has now: its wrapper is given its content's
 * width (`data-measure`) in a box of 1 px, drawn as a label inside a bar would be, so the answer
 * does not depend on where the label is and its placement cannot go back and forth. All labels of
 * one report are written, then read, then put back: one layout for the lot.
 */
function widthsOf<T>(labels: readonly (readonly [T, MeteredBox])[]): (readonly [T, number])[] {
  const written = labels.map(([item, { box, wrapper }]) => {
    const placement = box.getAttribute('data-placement') ?? 'inside';
    const width = box.getAttribute('width') ?? '0';
    box.setAttribute('data-placement', 'inside');
    box.setAttribute('width', '1');
    wrapper.setAttribute('data-measure', '');
    return { item, box, wrapper, placement, width };
  });
  try {
    return written.map(({ item, wrapper }) => [item, wrapper.offsetWidth] as const);
  } finally {
    // Whatever happens in the read, a label is never left in the box of a measurement.
    for (const { box, wrapper, placement, width } of written) {
      box.setAttribute('data-placement', placement);
      box.setAttribute('width', width);
      wrapper.removeAttribute('data-measure');
    }
  }
}

/** What to observe in a label: its content, or its wrapper when the content is bare text. */
function observedIn({ wrapper }: MeteredBox): { targets: readonly Element[]; once: boolean } {
  // The wrapper of bare text is as wide as its box, so it would report every time the bar
  // resizes (a zoom, an edge drag): it is read once, and again only for new content.
  return wrapper.childElementCount === 0
    ? { targets: [wrapper], once: true }
    : { targets: Array.from(wrapper.children), once: false };
}

/**
 * Measures custom bar labels with a `ResizeObserver` of the chart's own window: it says when
 * something in a label has a size to read, or a new one, so nothing is read while the chart only
 * scrolls, zooms or draws the same labels again. Its reports come after layout and before paint,
 * so a label is never seen where it does not fit. Without a `ResizeObserver` nothing is measured.
 *
 * @param view - The chart's window.
 * @param boxOf - The elements of a label that is watched.
 * @param measured - Takes a label's width and returns the writes it calls for, if any.
 * @param later - Runs a task in the next frame.
 * @returns The meter, one per bars layer.
 */
export function createLabelMeter<T>(
  view: (Window & Partial<Pick<typeof globalThis, 'ResizeObserver'>>) | null,
  boxOf: (item: T) => MeteredBox | undefined,
  measured: (item: T, width: number) => (() => void) | undefined,
  later: (task: () => void) => void,
): LabelMeter<T> {
  const Observer = view?.ResizeObserver;
  const watched = new Map<
    T,
    { content: unknown; targets: readonly Element[]; readonly once: boolean }
  >();
  const owners = new Map<Element, T>();
  /** Labels whose drawing changed, to be observed again once it is laid out. */
  const again = new Set<T>();
  let observer: ResizeObserver | undefined;

  const stop = (item: T): void => {
    for (const target of watched.get(item)?.targets ?? []) {
      observer?.unobserve(target);
      owners.delete(target);
    }
  };

  /** Observes what is in the label now: a new observation reports at once, size changed or not. */
  const start = (item: T, content: unknown): void => {
    const parts = boxOf(item);
    if (observer === undefined || parts === undefined) return;
    const { targets, once } = observedIn(parts);
    watched.set(item, { content, targets, once });
    for (const target of targets) {
      owners.set(target, item);
      observer.observe(target);
    }
  };

  const observeAgain = (): void => {
    for (const item of again) {
      const known = watched.get(item);
      if (known !== undefined) start(item, known.content);
    }
    again.clear();
  };

  const report: ResizeObserverCallback = (entries) => {
    const items = new Set<T>();
    for (const { target } of entries) {
      const item = owners.get(target);
      if (item !== undefined) items.add(item);
    }
    const labels: (readonly [T, MeteredBox])[] = [];
    for (const item of items) {
      const parts = boxOf(item);
      if (parts !== undefined) labels.push([item, parts]);
    }
    for (const [item, width] of widthsOf(labels)) {
      const write = width > UNKNOWN_WIDTH ? measured(item, width) : undefined;
      const once = watched.get(item)?.once === true;
      // Bare text is read once: its wrapper is not observed again until its content is new.
      if (write === undefined) {
        if (once) stop(item);
        continue;
      }
      // The writes may resize what is observed, which a report must not do (the browser would
      // raise "ResizeObserver loop" errors): observe it again in the next frame.
      stop(item);
      if (!once) {
        again.add(item);
        later(observeAgain);
      }
      write();
    }
  };

  return {
    watch(item, content): void {
      if (Observer === undefined) return;
      const known = watched.get(item);
      if (known !== undefined && known.content === content) return;
      observer ??= new Observer(report);
      const parts = boxOf(item);
      if (known !== undefined && !known.once && parts !== undefined) {
        // The same elements are laid out as before (a framework's host drawn again with a new
        // content): they report any change of size by themselves, so nothing is read for it.
        const { targets } = observedIn(parts);
        if (
          targets.length === known.targets.length &&
          targets.every((t, i) => t === known.targets[i])
        ) {
          known.content = content;
          return;
        }
      }
      stop(item);
      again.delete(item);
      start(item, content);
    },
    unwatch(item): void {
      stop(item);
      again.delete(item);
      watched.delete(item);
    },
    destroy(): void {
      observer?.disconnect();
      watched.clear();
      owners.clear();
      again.clear();
    },
  };
}
