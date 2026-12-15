import type { HeaderContext } from '@ganttlane/core';

import {
  createHtml,
  createReconciler,
  type GanttClassNames,
  partClass,
  px,
  setAttrs,
  setCssVar,
  type StartEdge,
  startEdgeOf,
} from '../../shared';
import { type MarkerInput, type PlacedMarker, placeMarkers } from '../../shared/markers';

/** A label closer than this to the one after it goes up a lane, so that both can be read. */
const ROOM = 88;

/** The rows above the last one need this height in px to take a second lane of labels. */
const UPPER_LANE = 32;

/** Narrower than this a label says nothing, so it is not shown. */
const MIN_LABEL = 20;

/** One label to draw. */
interface LabelItem extends PlacedMarker {
  readonly label: string;
  /** `0`: just above the last header row; `1`: above that. */
  readonly lane: number;
  /** Which side of the line the label stands on. */
  readonly side: 'start' | 'end';
  /** The room it has, in px. */
  readonly width: number;
}

/**
 * Places the labels from the x positions alone (no layout is read). Right to left, a label with
 * no room before the next one goes to the upper lane, where no lower line crosses it; then each
 * is clipped at the next line that does: any line for the lower lane, the next label of the
 * upper lane for the upper one. A label with no room to the right of its line and room to the
 * left stands there.
 */
function placeLabels(
  placed: readonly PlacedMarker[],
  contentWidth: number,
  twoLanes: boolean,
): LabelItem[] {
  const items: LabelItem[] = [];
  /** The next line to the right, and the next label of the upper lane. */
  let nextLine = contentWidth;
  let nextUpper = contentWidth;
  for (const [at, marker] of [...placed.entries()].reverse()) {
    const { label } = marker.input;
    if (typeof label !== 'string' || label === '') continue;
    const lower = nextLine - marker.x;
    const upper = nextUpper - marker.x;
    const lane = twoLanes && lower < ROOM && upper > lower ? 1 : 0;
    const room = lane === 0 ? lower : upper;
    const before = marker.x - (placed[at - 1]?.x ?? 0);
    const side = at === placed.length - 1 && room < ROOM && before > room ? 'start' : 'end';
    items.push({ ...marker, label, lane, side, width: (side === 'start' ? before : room) - 2 });
    if (lane === 1) nextUpper = marker.x;
    nextLine = marker.x;
  }
  return items.reverse();
}

/** The labels of the markers in the header. */
export interface MarkerLabels {
  /**
   * Draws the labels.
   *
   * @param rows - The header row heights. The labels stand above the last row; a header with no
   * room there keeps them inside itself, in one lane.
   */
  sync(
    markers: readonly MarkerInput[],
    header: HeaderContext,
    contentWidth: number,
    rows: readonly number[],
  ): void;
  /** Removes every label. */
  clear(): void;
}

/**
 * Creates the markers' labels: `div.gantt__marker-flag[data-marker][data-lane][data-side]` (the
 * stem from the label down to the line) with a `span.gantt__marker-label` in it.
 *
 * @param document - Document that owns the nodes.
 * @param root - The header; the flags go after its rows.
 * @param classNames - `display.classNames` now.
 * @returns The labels.
 */
export function createMarkerLabels(
  document: Document,
  root: HTMLElement,
  classNames: () => GanttClassNames,
): MarkerLabels {
  // A box of its own, so that the flags stay together and after the rows.
  let box: HTMLDivElement | undefined;
  let edge: StartEdge = 'left';
  let flags: ReturnType<typeof createReconciler<LabelItem, string, HTMLDivElement>> | undefined;
  const clear = (): void => {
    flags?.clear();
    box?.remove();
    flags = undefined;
    box = undefined;
  };
  return {
    sync(markers, header, contentWidth, rows): void {
      edge = startEdgeOf(header.scale.direction);
      const bottom = rows.at(-1) ?? 0;
      const above = rows.reduce((sum, height) => sum + height, 0) - bottom;
      const items = placeLabels(
        placeMarkers(markers, header, contentWidth),
        contentWidth,
        above >= UPPER_LANE,
      );
      if (items.length === 0) {
        clear();
        return;
      }
      if (box === undefined) {
        box = createHtml(document, 'div', { class: 'gantt__marker-flags' });
        root.append(box);
        flags = createReconciler<LabelItem, string, HTMLDivElement>(box, {
          key: ({ input }) => input.id,
          create: () =>
            createHtml(
              document,
              'div',
              undefined,
              createHtml(document, 'span', { class: partClass(classNames(), 'markerLabel') }),
            ),
          update: (flag, item) => {
            const { input, x, lane, side, width, label } = item;
            setAttrs(flag, {
              class: partClass(classNames(), 'markerFlag', input.className),
              'data-marker': input.id,
              'data-lane': lane,
              'data-side': side,
              'data-clipped': width < MIN_LABEL,
            });
            setCssVar(flag, '--gantt-marker-color', input.color);
            flag.style.removeProperty(edge === 'left' ? 'right' : 'left');
            flag.style.setProperty(edge, px(x));
            flag.style.setProperty('--gantt-marker-room', px(Math.max(width, 0)));
            const text = flag.firstElementChild as HTMLElement;
            if (text.textContent !== label) text.textContent = label;
          },
          node: (flag) => flag,
        });
      }
      box.style.setProperty('--gantt-marker-base', px(bottom));
      flags?.sync(items);
    },
    clear,
  };
}
