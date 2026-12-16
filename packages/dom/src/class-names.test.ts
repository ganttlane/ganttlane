import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BACK_DELAY_MS } from './back-to-tasks';
import { createGantt, type Gantt } from './create-gantt';
import type { GanttOptions } from './options';
import { type GanttClassNames, type GanttPart, PART_CLASSES, PARTS } from './shared';
import {
  createContainer,
  createManualFrames,
  type ListenerTracker,
  type ManualFrames,
  stubScrollerSize,
  trackListeners,
} from './testing';

// 2026-03-02 is a Monday.
const TASKS = [
  { id: 'g', name: 'Group', start: '2026-03-02', end: '2026-03-13' },
  {
    id: 'a',
    name: 'Alpha',
    parentId: 'g',
    start: '2026-03-02',
    end: '2026-03-06',
    progress: 40,
    className: 'mine',
  },
  { id: 'b', name: 'Bravo', start: '2026-03-09', end: '2026-03-13', rowClassName: 'my-row' },
  { id: 'm', name: 'Launch', start: '2026-03-18', type: 'milestone' as const },
];
const LINKS = [{ id: 'ab', source: 'a', target: 'b', className: 'critical path' }];

/** Elements that only hold others or only take the pointer: no class of the caller's. */
const NOT_PARTS = [
  'gantt__pin',
  'gantt__body',
  'gantt__layer',
  'gantt__grid',
  'gantt__links',
  'gantt__bars',
  'gantt__overlay',
  'gantt__rows',
  'gantt__nonworking',
  'gantt__stripes',
  'gantt__highlights',
  'gantt__gridlines',
  'gantt__markers',
  'gantt__marker-flags',
  'gantt__parts',
  'gantt__live',
  'gantt__toggle-hit',
  'gantt__link-hit',
  'gantt__bar-label-content',
  'gantt__bar-hit',
  'gantt__bar-box',
];

let tracker: ListenerTracker;

beforeEach(() => {
  vi.useFakeTimers();
  tracker = trackListeners();
  stubScrollerSize(800, 300);
});

afterEach(() => {
  tracker.restore();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

interface Fixture {
  readonly gantt: Gantt;
  readonly frames: ManualFrames;
  readonly chart: HTMLElement;
}

function create(options: Partial<GanttOptions> = {}): Fixture {
  const frames = createManualFrames();
  const chart = createContainer();
  const gantt = createGantt(chart, {
    tasks: TASKS,
    links: LINKS,
    calendar: { weekends: [0, 6] },
    now: () => '2026-03-04T12:00:00',
    scroll: { initial: 'start', behavior: 'instant' },
    timeline: { range: { start: '2026-02-23', end: '2026-12-31' } },
    layout: { rowHeight: 40, barHeight: 24, headerRowHeight: 25 },
    display: {
      expectedProgress: true,
      headerRangeHighlight: true,
      nonWorkingDays: 'stripes',
      rowHover: true,
      rowStripes: 'row',
    },
    highlights: [{ id: 'pay', dates: ['2026-03-05'], className: 'payday' }],
    markers: [{ id: 'release', date: '2026-03-10', label: 'Release', className: 'go' }],
    keyboard: { barFocus: true, edit: true },
    renderer: { frames },
    contextMenu: {
      render: ({ task }) => ({
        title: task.name,
        subtitle: 'Plan',
        details: 'One\nTwo',
        actions: [
          { label: 'Open', onSelect: () => undefined },
          { label: 'Copy', group: 'more', onSelect: () => undefined },
        ],
      }),
    },
    ...options,
  });
  frames.step();
  return { gantt, frames, chart };
}

const $ = (chart: Element, selector: string): Element => {
  const found = chart.querySelector(selector);
  if (found === null) throw new Error(`no ${selector}`);
  return found;
};

const press = (key: string): void => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(event);
};

const focusBar = ({ chart, frames }: Fixture, id: string): void => {
  ($(chart, `.gantt__bar[data-task-id="${id}"]`) as SVGElement).focus();
  frames.step();
};

/** Opens the menu of a bar from the keyboard. */
const openMenu = (fixture: Fixture): void => {
  focusBar(fixture, 'b');
  press('ContextMenu');
  fixture.frames.step();
};

/** Starts a link from the keyboard and points it at a bar: a preview, a target and a label. */
const startLink = (fixture: Fixture): void => {
  focusBar(fixture, 'b');
  press('F2');
  fixture.frames.step();
  ($(fixture.chart, '.gantt__part[data-key="new:end"]') as SVGElement).focus();
  fixture.frames.step();
  press('Enter');
  press('ArrowDown');
  fixture.frames.step();
};

/** Scrolls away from every bar and waits for the "Back to tasks" button. */
const goAway = ({ gantt, frames }: Fixture): void => {
  gantt.scrollToDate('2026-11-01', { behavior: 'instant' });
  frames.step();
  vi.advanceTimersByTime(BACK_DELAY_MS);
  frames.step();
};

/** Between them, the states draw every part. */
const STATES: readonly ((fixture: Fixture) => void)[] = [
  (fixture) => {
    fixture.gantt.select(['a']);
    fixture.gantt.core.send({
      type: 'move',
      pointerId: 1,
      x: 60,
      y: 60,
      time: 1,
      target: { kind: 'task', id: 'a', part: 'body' },
    });
    fixture.frames.step();
  },
  openMenu,
  startLink,
  (fixture) => {
    fixture.gantt.setOptions({ display: { renderBar: () => document.createElement('i') } });
    fixture.frames.step();
  },
  goAway,
];

/** A class for every part, with the number of the set in it: two of them, one with a Tailwind name. */
const classesFor = (set: number): GanttClassNames =>
  Object.fromEntries(PARTS.map((part) => [part, `u${set}-${part} md:u${set}-${part}/50`]));

const nodesOf = (chart: Element, part: GanttPart): Element[] => [
  ...chart.querySelectorAll(`.${PART_CLASSES[part]}`),
];
const namesOf = (node: Element): string[] => (node.getAttribute('class') ?? '').split(' ');

describe('classNames: a class of the caller on every part of the chart (FR-THEME-5)', () => {
  it('FR-THEME-5: every part takes its classes beside the class of the library', () => {
    const drawn = new Set<GanttPart>();
    for (const state of STATES) {
      const fixture = create({ classNames: classesFor(1) });
      state(fixture);
      for (const part of PARTS) {
        for (const node of nodesOf(fixture.chart, part)) {
          drawn.add(part);
          expect(namesOf(node)).toEqual(
            expect.arrayContaining([PART_CLASSES[part], `u1-${part}`, `md:u1-${part}/50`]),
          );
        }
      }
      fixture.gantt.destroy();
    }
    expect(PARTS.filter((part) => !drawn.has(part))).toEqual([]);
  });

  it('FR-THEME-5: an element that is no part is a plain group or a hit area, and takes none', () => {
    const own = new Set<string>(Object.values(PART_CLASSES));
    const others = new Set<string>();
    for (const state of STATES) {
      const fixture = create();
      state(fixture);
      for (const node of fixture.chart.querySelectorAll('[class]')) {
        for (const name of namesOf(node)) {
          if (name.startsWith('gantt__') && !own.has(name)) others.add(name);
        }
      }
      fixture.gantt.destroy();
    }
    expect([...others].filter((name) => !NOT_PARTS.includes(name))).toEqual([]);
  });

  it('FR-THEME-5, NFR-PERF-3: setOptions changes the classes in place and makes no node again', () => {
    for (const state of STATES) {
      const fixture = create({ classNames: classesFor(1) });
      const { gantt, chart, frames } = fixture;
      state(fixture);
      const before = [...chart.querySelectorAll('*')];
      const focused = document.activeElement;
      const clean = before.map((node) => node.getAttribute('class')?.replaceAll('u1-', 'u2-'));

      gantt.setOptions({ classNames: classesFor(2) });
      // In the same turn, before any frame, and the frame does not undo it.
      expect(before.map((node) => node.getAttribute('class') ?? undefined)).toEqual(clean);
      frames.step();

      const after = [...chart.querySelectorAll('*')];
      expect(after).toHaveLength(before.length);
      expect(after.every((node, i) => node === before[i])).toBe(true);
      expect(after.map((node) => node.getAttribute('class') ?? undefined)).toEqual(clean);
      expect(document.activeElement).toBe(focused);
      gantt.destroy();
    }
  });

  it('FR-THEME-5: taking every class away leaves what a chart without the option has', () => {
    for (const state of STATES) {
      const plain = create();
      state(plain);
      const classes = [...plain.chart.querySelectorAll('[class]')].map(namesOf);
      plain.gantt.destroy();

      const fixture = create({ classNames: classesFor(1) });
      state(fixture);
      fixture.gantt.setOptions({ classNames: undefined });
      fixture.frames.step();
      expect([...fixture.chart.querySelectorAll('[class]')].map(namesOf)).toEqual(classes);
      fixture.gantt.destroy();
    }
  });

  it('FR-THEME-5: the order is the library, the part, the item', () => {
    const { chart } = create({
      classNames: {
        bar: 'part-bar',
        row: 'part-row',
        link: 'part-link',
        highlight: 'part-day',
        marker: 'part-line',
        markerFlag: 'part-flag',
      },
    });
    const classOf = (selector: string) => $(chart, selector).getAttribute('class');

    expect(classOf('.gantt__bar[data-task-id="a"]')).toBe('gantt__bar part-bar mine');
    expect(classOf('.gantt__row.my-row')).toBe('gantt__row part-row my-row');
    expect(classOf('.gantt__link')).toBe('gantt__link part-link critical path');
    expect(classOf('.gantt__highlight')).toBe('gantt__highlight part-day payday');
    expect(classOf('.gantt__marker')).toBe('gantt__marker part-line go');
    expect(classOf('.gantt__marker-flag')).toBe('gantt__marker-flag part-flag go');
  });

  it('FR-THEME-5: a class of a task that looks like the one of a part stays with the task', () => {
    const { gantt, chart, frames } = create({
      tasks: [{ ...TASKS[2]!, className: 'round rounder' }],
      links: [],
      classNames: { bar: 'round' },
    });
    const bar = $(chart, '.gantt__bar');

    expect(bar.getAttribute('class')).toBe('gantt__bar round round rounder');
    gantt.setOptions({ classNames: { bar: undefined } });
    frames.step();
    expect(bar.getAttribute('class')).toBe('gantt__bar round rounder');
  });

  it('FR-THEME-5: bars drawn after the change have the new classes', () => {
    const { gantt, chart, frames } = create({ classNames: { barTrack: 'old' } });
    gantt.setOptions({ classNames: { barTrack: 'new' } });
    gantt.setTasks([...TASKS, { id: 'n', name: 'New', start: '2026-03-02', end: '2026-03-03' }]);
    frames.step();

    const tracks = nodesOf(chart, 'barTrack');
    expect(tracks).toHaveLength(nodesOf(chart, 'bar').length - 1); // a milestone has no track
    for (const track of tracks) expect(track.getAttribute('class')).toBe('gantt__bar-track new');
  });

  it('FR-THEME-5: a part of a bar that is out of the document keeps up with the change', () => {
    const plain = TASKS.map((task) => ({ ...task, progress: undefined }));
    const { gantt, chart, frames } = create({ classNames: { barProgress: 'old' } });
    const progress = $(chart, '.gantt__bar[data-task-id="a"] .gantt__bar-progress');
    gantt.setTasks(plain);
    frames.step();

    gantt.setOptions({ classNames: { barProgress: 'new' } });
    frames.step();
    gantt.setTasks(TASKS);
    frames.step();

    const again = $(chart, '.gantt__bar[data-task-id="a"] .gantt__bar-progress');
    expect(again.getAttribute('class')).toBe('gantt__bar-progress new');
    expect([progress.getAttribute('class'), progress === again]).toEqual([
      again.getAttribute('class'),
      true,
    ]);
  });

  it('FR-THEME-5: a chart in the content of another keeps its own classes', () => {
    const { gantt, chart } = create({ classNames: { bar: 'outer' } });
    const inner = document.createElement('div');
    inner.className = 'gantt';
    inner.append(document.createElement('i'));
    inner.firstElementChild?.setAttribute('class', 'gantt__bar outer');
    $(chart, '.gantt__bar').append(inner);

    gantt.setOptions({ classNames: { bar: 'changed' } });

    expect(inner.firstElementChild?.className).toBe('gantt__bar outer');
    expect($(chart, '.gantt__bar').getAttribute('class')).toContain('changed');
  });

  it('FR-THEME-5, FR-API-3: no listener is left after destroy()', () => {
    const before = tracker.alive().length;
    const { gantt } = create({ classNames: classesFor(1) });
    gantt.setOptions({ classNames: classesFor(2) });
    gantt.destroy();
    expect(tracker.alive()).toHaveLength(before);
  });
});

describe('classNames: the option (FR-API-2)', () => {
  it('FR-THEME-5, FR-API-2: a patch changes the parts it names, undefined takes one away', () => {
    const { gantt, chart } = create({ classNames: { bar: 'one', row: 'two' } });
    const classOf = (part: GanttPart) => nodesOf(chart, part).at(-1)?.getAttribute('class');

    gantt.setOptions({ classNames: { headerCell: 'three' } });
    expect(classOf('bar')).toBe('gantt__bar one');
    expect(classOf('row')).toBe('gantt__row two');
    expect(classOf('headerCell')).toBe('gantt__header-cell three');

    gantt.setOptions({ classNames: { bar: undefined, row: '  four   five ' } });
    expect(classOf('bar')).toBe('gantt__bar');
    expect(classOf('row')).toBe('gantt__row four five');
    expect(classOf('headerCell')).toBe('gantt__header-cell three');
  });

  it('FR-THEME-5: the map of the caller is neither changed nor kept', () => {
    const classNames = Object.freeze({ bar: 'one' });
    const { gantt, chart } = create({ classNames });
    const later: { bar: string } = { bar: 'two' };
    gantt.setOptions({ classNames: later });
    later.bar = 'three';
    gantt.setOptions({ classNames: { row: 'x' } });

    expect(classNames).toEqual({ bar: 'one' });
    expect($(chart, '.gantt__bar[data-task-id="b"]').getAttribute('class')).toBe('gantt__bar two');
  });

  it('FR-API-2: an unknown part is a warning, a wrong value an error, and both are ignored', () => {
    const onIssues = vi.fn();
    const { gantt, chart } = create({
      classNames: { bars: 'x', bar: 7, row: 'fine', toString: 'y' } as never,
      onIssues,
    });

    expect(
      gantt.getIssues().options.map(({ code, severity, path, value }) => ({
        code,
        severity,
        path,
        value,
      })),
    ).toEqual([
      { code: 'invalid-option', severity: 'error', path: 'classNames.bar', value: 7 },
      { code: 'unknown-option', severity: 'warning', path: 'classNames.bars', value: 'x' },
      { code: 'unknown-option', severity: 'warning', path: 'classNames.toString', value: 'y' },
    ]);
    expect(onIssues).toHaveBeenCalledTimes(1);
    expect($(chart, '.gantt__bar[data-task-id="b"]').getAttribute('class')).toBe('gantt__bar');
    expect(nodesOf(chart, 'row')[0]?.getAttribute('class')).toBe('gantt__row fine');

    expect(gantt.setOptions({ classNames: { bar: 'ok' } })).toEqual([]);
    expect(gantt.setOptions({ classNames: 'bar' as never }).map(({ path }) => path)).toEqual([
      'classNames',
    ]);
  });

  it('FR-THEME-7: the sizes of the handles that a class of the root sets count at once', () => {
    const style = document.createElement('style');
    style.textContent = '.big { --gantt-handle-size: 9px; }';
    document.head.append(style);
    const { gantt, chart, frames } = create({ classNames: { grip: 'mark' } });
    const width = () =>
      Number(
        $(chart, '[data-task-id="b"] .gantt__grip[data-grip="resize-end"]').getAttribute('width'),
      );
    const before = width();

    gantt.setOptions({ classNames: { root: 'big' } });
    frames.step();

    expect(width()).toBe(9);
    expect(before).not.toBe(9);
    gantt.setOptions({ classNames: { root: undefined } });
    frames.step();
    expect(width()).toBe(before);
    style.remove();
  });
});

describe('Link.className (FR-THEME-5)', () => {
  it('FR-THEME-5: it is on the group of the link, and a change of it alone is drawn in place', () => {
    const { gantt, chart, frames } = create();
    const link = $(chart, '.gantt__link');
    expect(link.getAttribute('class')).toBe('gantt__link critical path');

    gantt.setLinks([{ ...LINKS[0]!, className: 'late' }]);
    frames.step();
    expect($(chart, '.gantt__link')).toBe(link);
    expect(link.getAttribute('class')).toBe('gantt__link late');

    gantt.setLinks([{ id: 'ab', source: 'a', target: 'b' }]);
    frames.step();
    expect(link.getAttribute('class')).toBe('gantt__link');
  });

  it('FR-THEME-5, FR-TX-5: a link removed and brought back by undo has its class', async () => {
    const { gantt, chart, frames } = create({ history: true });
    const settle = async () => {
      for (let i = 0; i < 12; i++) await Promise.resolve();
      frames.step();
    };
    void gantt.removeLink('ab');
    await settle();
    expect(chart.querySelector('.gantt__link')).toBeNull();

    void gantt.undo();
    await settle();
    expect($(chart, '.gantt__link').getAttribute('class')).toBe('gantt__link critical path');
  });
});
