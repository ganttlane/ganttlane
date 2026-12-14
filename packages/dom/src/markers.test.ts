import { deepFreeze } from '@ganttlane/fixtures';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createGantt, type Gantt } from './create-gantt';
import type { MarkerInput } from './index';
import type { ManualFrames } from './testing';
import { createContainer, createManualFrames, stubScrollerSize } from './testing';

// 2026-03-02 is a Monday; the day mode draws 40 px per day, from the start of the range.
const TASKS = [{ id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-06' }];
const RANGE = { start: '2026-03-02', end: '2026-04-02' };

beforeEach(() => {
  vi.useFakeTimers();
  stubScrollerSize(800, 400);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

interface Fixture {
  readonly gantt: Gantt;
  readonly frames: ManualFrames;
  readonly container: HTMLElement;
  readonly lines: () => SVGLineElement[];
  readonly flags: () => HTMLElement[];
}

function create(
  markers: readonly MarkerInput[],
  options: Partial<Parameters<typeof createGantt>[1]> = {},
): Fixture {
  const frames = createManualFrames();
  const container = createContainer();
  const gantt = createGantt(container, {
    tasks: TASKS,
    markers,
    now: () => '2026-03-04',
    timeline: { range: RANGE },
    renderer: { frames },
    ...options,
  });
  frames.step();
  return {
    gantt,
    frames,
    container,
    lines: () => [...container.querySelectorAll<SVGLineElement>('line.gantt__marker')],
    flags: () => [...container.querySelectorAll<HTMLElement>('.gantt__marker-flag')],
  };
}

const at = (id: string, date: string, extra: Partial<MarkerInput> = {}): MarkerInput => ({
  id,
  date,
  label: id,
  ...extra,
});

const attributes = (flag: HTMLElement): (string | null)[] => [
  flag.getAttribute('data-marker'),
  flag.getAttribute('data-lane'),
  flag.getAttribute('data-side'),
];

describe('createGantt: markers', () => {
  it('FR-UI-6: draws a line and a label at each date, left to right', () => {
    const { lines, flags } = create([at('release', '2026-03-12'), at('beta', '2026-03-05')]);

    expect(lines().map((line) => [line.dataset.marker, line.getAttribute('x1')])).toEqual([
      ['beta', '120'],
      ['release', '400'],
    ]);
    expect(flags().map((flag) => [flag.style.left, flag.textContent])).toEqual([
      ['120px', 'beta'],
      ['400px', 'release'],
    ]);
  });

  it('FR-UI-6: a date-only marker starts the day, or ends it with edge "end"; a time is a moment', () => {
    const { lines } = create([
      at('start', '2026-03-05'),
      at('end', '2026-03-09', { edge: 'end' }),
      at('noon', '2026-03-12T12:00', { edge: 'end' }),
    ]);

    expect(lines().map((line) => line.getAttribute('x1'))).toEqual(['120', '320', '420']);
  });

  it('FR-UI-6: carries the class and the colour of a marker on its line and its flag', () => {
    const { lines, flags } = create([
      at('freeze', '2026-03-05', { className: 'hard', color: '#c2410c' }),
    ]);

    for (const node of [lines()[0]!, flags()[0]!]) {
      expect(node.classList.contains('hard')).toBe(true);
      expect(node.style.getPropertyValue('--gantt-marker-color')).toBe('#c2410c');
    }
  });

  it('FR-UI-6: writes a label as text, and draws a line alone without one', () => {
    const { lines, flags, container } = create([
      at('html', '2026-03-05', { label: '<img src=x onerror=alert(1)>' }),
      { id: 'bare', date: '2026-03-12' },
    ]);

    expect(lines()).toHaveLength(2);
    expect(flags()).toHaveLength(1);
    expect(flags()[0]!.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(container.querySelector('img')).toBeNull();
  });

  it('FR-UI-6: of two labels close together one goes up a lane, the other is clipped at it', () => {
    const { flags } = create([at('beta', '2026-03-10'), at('code', '2026-03-12')]);

    expect(flags().map(attributes)).toEqual([
      ['beta', '1', 'end'],
      ['code', '0', 'end'],
    ]);
  });

  it('FR-UI-6: the last label turns to the left when there is no room to the right', () => {
    const { flags } = create([at('end', '2026-04-01')]);

    expect(flags().map(attributes)).toEqual([['end', '0', 'start']]);
  });

  it('FR-UI-6: a header with no room above its last row keeps one lane', () => {
    const { flags } = create([at('beta', '2026-03-10'), at('code', '2026-03-12')], {
      layout: { headerRowHeight: 20 },
    });

    expect(flags().map((flag) => flag.getAttribute('data-lane'))).toEqual(['0', '0']);
    // 2 days of 40 px, less the gap before the next line.
    expect(flags()[0]!.style.getPropertyValue('--gantt-marker-room')).toBe('78px');
    expect(flags()[0]!.hasAttribute('data-clipped')).toBe(false);
  });

  it('FR-UI-6: a label with no room for a word is marked clipped and keeps its text', () => {
    const { flags } = create(
      [at('a', '2026-03-05T00:00'), at('b', '2026-03-05T06:00'), at('c', '2026-03-05T12:00')],
      { layout: { headerRowHeight: 20 } },
    );

    expect(flags().map((flag) => flag.hasAttribute('data-clipped'))).toEqual([true, true, false]);
    expect(flags()[0]!.textContent).toBe('a');
  });

  it('FR-UI-6: leaves out what lies outside the timeline, which it does not widen', () => {
    const { gantt, lines } = create([at('before', '2026-02-01'), at('after', '2026-07-01')]);

    expect(lines()).toEqual([]);
    // The range ends with the day of `end`.
    expect(gantt.core.getSnapshot().timeline.range.end).toBe(Date.UTC(2026, 3, 3));
  });

  it('FR-UI-6, FR-API-2: setOptions replaces the list, and undefined clears it', () => {
    const { gantt, frames, lines, flags, container } = create([at('beta', '2026-03-05')]);

    gantt.setOptions({ markers: [at('code', '2026-03-12')] });
    frames.step();
    expect(lines().map((line) => line.dataset.marker)).toEqual(['code']);
    expect(flags().map((flag) => flag.dataset.marker)).toEqual(['code']);

    gantt.setOptions({ markers: undefined });
    frames.step();
    expect(lines()).toEqual([]);
    expect(container.querySelector('.gantt__marker-flags')).toBeNull();
  });

  it('FR-UI-6, FR-SCALE-7: moves with the scale', () => {
    const { gantt, frames, lines, flags } = create([at('beta', '2026-03-05')]);

    gantt.zoomIn();
    frames.step();

    expect(lines()[0]!.getAttribute('x1')).toBe('180');
    expect(flags()[0]!.style.left).toBe('180px');
  });

  it('FR-UI-6, FR-DATA-4: reports what it cannot use and draws the rest', () => {
    const list = [at('bad', 'soon'), 7, at('ok', '2026-03-05')] as unknown as MarkerInput[];
    const { gantt, lines } = create(list);

    expect(lines().map((line) => line.dataset.marker)).toEqual(['ok']);
    expect(gantt.getIssues().options.map(({ path }) => path)).toEqual([
      'markers[0].date',
      'markers[1]',
    ]);
    gantt.setOptions({ markers: 'soon' as never });
    expect(gantt.getIssues().options.map(({ path }) => path)).toEqual(['markers']);
  });

  it('FR-UI-6: never changes what it was given', () => {
    const list = deepFreeze([at('b', '2026-03-12'), at('a', '2026-03-05')]);

    const { lines } = create(list);

    expect(lines().map((line) => line.dataset.marker)).toEqual(['a', 'b']);
    expect(list.map((marker) => marker.id)).toEqual(['b', 'a']);
  });
});
