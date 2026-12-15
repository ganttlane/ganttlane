import type { HeaderContext } from '@ganttlane/core';

import {
  createReconciler,
  createSvg,
  type GanttClassNames,
  partClass,
  setAttrs,
  setCssVar,
} from '../../shared';
import { type MarkerInput, type PlacedMarker, placeMarkers } from '../../shared/markers';

/** The lines of the markers (`g.gantt__markers`). */
export interface MarkerLines {
  /** Draws a line for every marker inside the content, as tall as the body. */
  sync(
    markers: readonly MarkerInput[],
    header: HeaderContext,
    contentWidth: number,
    height: number,
  ): void;
  /** Removes every line. */
  clear(): void;
}

/**
 * Creates the markers' section: one `line.gantt__marker[data-marker]` per marker, keyed by id.
 *
 * @param document - Document that owns the nodes.
 * @param container - The group the lines go into; the section owns it.
 * @param classNames - `display.classNames` now.
 * @returns The section.
 */
export function createMarkerLines(
  document: Document,
  container: SVGGElement,
  classNames: () => GanttClassNames,
): MarkerLines {
  let height = 0;
  const lines = createReconciler<PlacedMarker, string, SVGLineElement>(container, {
    key: ({ input }) => input.id,
    create: () => createSvg(document, 'line'),
    update: (line, { input, x }) => {
      setAttrs(line, {
        class: partClass(classNames(), 'marker', input.className),
        'data-marker': input.id,
        x1: x,
        y1: 0,
        x2: x,
        y2: height,
      });
      setCssVar(line, '--gantt-marker-color', input.color);
    },
    node: (line) => line,
  });
  return {
    sync(markers, header, contentWidth, bodyHeight): void {
      height = bodyHeight;
      lines.sync(placeMarkers(markers, header, contentWidth));
    },
    clear(): void {
      lines.clear();
    },
  };
}
