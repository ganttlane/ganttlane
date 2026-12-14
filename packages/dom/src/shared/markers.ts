import { type DateInput, type HeaderContext, parseDateInput } from '@ganttlane/core';

/** A vertical line at a date, with a label: a deadline, a release. */
export interface MarkerInput {
  /** Stable id, used as the key of the marker's nodes and in `data-marker`. */
  readonly id: string;
  /** Where the line stands: a `Date`, an ISO string or epoch ms. */
  readonly date: DateInput;
  /**
   * Which edge of a date-only `date` the line stands on: `'start'` (default), where the day
   * begins, or `'end'`, where it is over, as the bar of a task that ends that day does. A `date`
   * with a time of day is a moment and ignores this.
   */
  readonly edge?: 'start' | 'end' | undefined;
  /** Text at the top of the line; inserted as text, never parsed. */
  readonly label?: string | undefined;
  /** Extra class on the marker's nodes. */
  readonly className?: string | undefined;
  /** Colour, set as `--gantt-marker-color` on the marker's nodes. */
  readonly color?: string | undefined;
}

/** A marker inside the content, with its place. */
export interface PlacedMarker {
  readonly input: MarkerInput;
  /** Content px. */
  readonly x: number;
}

/**
 * The markers of a list that lie inside the content, left to right. What cannot be read is left
 * out (`createGantt` reports it as an issue).
 */
export function placeMarkers(
  list: readonly MarkerInput[],
  { scale, adapter }: HeaderContext,
  contentWidth: number,
): readonly PlacedMarker[] {
  const placed: PlacedMarker[] = [];
  for (const input of list) {
    const raw: unknown = input;
    if (typeof raw !== 'object' || raw === null) continue;
    const parsed = parseDateInput(input.date);
    if (!parsed.ok) continue;
    const { value, precision } = parsed.value;
    const x = scale.dateToX(
      input.edge === 'end' && precision === 'day' ? adapter.add(value, 1, 'day') : value,
    );
    if (x >= 0 && x <= contentWidth) placed.push({ input, x });
  }
  return placed.sort((a, b) => a.x - b.x);
}
