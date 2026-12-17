import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createGantt, type Gantt } from './create-gantt';
import type { GanttOptions } from './options';
import {
  createContainer,
  createManualFrames,
  type ManualFrames,
  stubScrollerSize,
} from './testing';

// 2026-03-02 is a Monday; the weekend is Saturday and Sunday.
const TASKS = [
  { id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06', progress: 40 },
  { id: 'b', name: 'Bravo', start: '2026-03-09', end: '2026-03-13' },
  { id: 'c', name: 'Charlie', start: '2026-03-16', end: '2026-03-17' },
  { id: 'm', name: 'Launch', start: '2026-03-18', type: 'milestone' as const },
];
const LINKS = [
  { id: 'ab', source: 'a', target: 'b' },
  { id: 'ac', source: 'a', target: 'c', type: 'SS' as const },
];

beforeEach(() => {
  vi.useFakeTimers();
  stubScrollerSize(800, 300);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

interface Fixture {
  readonly gantt: Gantt;
  readonly frames: ManualFrames;
  readonly chart: HTMLElement;
  readonly bar: (id: string) => SVGElement;
  readonly part: (key: string) => SVGElement;
  readonly keys: () => (string | null)[];
  readonly live: () => string | undefined;
  readonly popover: () => HTMLElement | null;
}

function create(options: Partial<GanttOptions> = {}): Fixture {
  const frames = createManualFrames();
  const chart = createContainer();
  const gantt = createGantt(chart, {
    tasks: TASKS,
    links: LINKS,
    calendar: { weekends: [0, 6] },
    scroll: { initial: 'start', behavior: 'instant' },
    layout: { rowHeight: 40, barHeight: 24, headerRowHeight: 25 },
    keyboard: { barFocus: true, edit: true, announce: true },
    renderer: { frames },
    ...options,
  });
  frames.step();
  const find = (selector: string): SVGElement => {
    const found = chart.querySelector<SVGElement>(selector);
    if (found === null) throw new Error(`no ${selector}`);
    return found;
  };
  return {
    gantt,
    frames,
    chart,
    bar: (id) => find(`.gantt__bar[data-task-id="${id}"]`),
    part: (key) => find(`.gantt__part[data-key="${key}"]`),
    keys: () =>
      [...chart.querySelectorAll('.gantt__part')].map((node) => node.getAttribute('data-key')),
    live: () => chart.querySelector('.gantt__live')?.textContent.trim(),
    popover: () => chart.querySelector<HTMLElement>('.gantt__popover:not(.gantt__link-label)'),
  };
}

const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
};

async function settle(fixture: Fixture): Promise<void> {
  for (let i = 0; i < 12; i++) await Promise.resolve();
  fixture.frames.step();
}

/** Focuses the bar of a task and enters its parts. */
function enter(fixture: Fixture, id: string, key = 'F2'): void {
  fixture.bar(id).focus();
  fixture.frames.step();
  press(key);
  fixture.frames.step();
}

const focused = (): string | null => document.activeElement?.getAttribute('data-key') ?? null;
const focusedBar = (): string | null =>
  document.activeElement?.matches('.gantt__bar')
    ? document.activeElement.getAttribute('data-task-id')
    : null;
/** Puts the focus on a part, as Tab does. */
function to(fixture: Fixture, key: string): void {
  fixture.part(key).focus();
  fixture.frames.step();
}
const iso = (date: Date | undefined): string => date?.toLocaleDateString('en-CA') ?? '';
const dates = (fixture: Fixture, id: string): string => {
  const task = fixture.gantt.getTask(id);
  return `${iso(task?.start)}/${iso(task?.end)}`;
};
const links = (fixture: Fixture): string[] =>
  [...fixture.gantt.core.getSnapshot().state.derived.graph.linkById.values()].map(
    (link) => `${String(link.source)}-${link.type}-${String(link.target)}`,
  );

describe('keyboard.barFocus: the parts of a bar (FR-A11Y-1)', () => {
  it('FR-A11Y-1: F2 enters the parts, in order, with roles, names and values', () => {
    const fixture = create();
    fixture.bar('a').focus();
    fixture.frames.step();
    expect(fixture.bar('a').getAttribute('aria-keyshortcuts')).toBe('F2 E');
    expect(press('F2').defaultPrevented).toBe(true);
    fixture.frames.step();

    expect(fixture.keys()).toEqual([
      'start',
      'end',
      'progress',
      'new:end',
      'new:start',
      'link:ab',
      'link:ac',
    ]);
    expect(focused()).toBe('start');
    const group = fixture.chart.querySelector('.gantt__parts');
    expect(group?.getAttribute('role')).toBe('group');
    expect(group?.getAttribute('aria-label')).toBe('Alpha: handles and links');
    const seen = fixture.keys().map((key) => {
      const node = fixture.part(key ?? '');
      const text = node.getAttribute('aria-valuetext');
      return [node.getAttribute('role'), node.getAttribute('aria-label'), text];
    });
    expect(seen).toEqual([
      ['slider', 'Start', 'Mar 2, 2026'],
      ['slider', 'End', 'Mar 6, 2026'],
      ['slider', 'Progress', '40% done'],
      ['button', 'New link from the finish', null],
      ['button', 'New link from the start', null],
      ['button', 'Finish to start link: Alpha → Bravo', null],
      ['button', 'Start to start link: Alpha → Charlie', null],
    ]);
    for (const key of ['start', 'end', 'progress']) {
      const node = fixture.part(key);
      const value = (name: string): number => Number(node.getAttribute(`aria-value${name}`));
      expect(value('min'), key).toBeLessThanOrEqual(value('now'));
      expect(value('max'), key).toBeGreaterThanOrEqual(value('now'));
    }
    expect(fixture.bar('a').hasAttribute('data-parts')).toBe(true);
    expect(fixture.gantt.core.getSnapshot().focusedTask).toBe('a');
  });

  it('FR-A11Y-1: E enters and leaves too, also on a Cyrillic layout; F2 and Escape go back', () => {
    const fixture = create();
    enter(fixture, 'a', 'e');
    expect(focused()).toBe('start');
    press('E', { shiftKey: true });
    fixture.frames.step();
    expect(focusedBar()).toBe('a');
    expect(fixture.keys()).toEqual([]);

    press('у', { code: 'KeyE' });
    fixture.frames.step();
    expect(focused()).toBe('start');
    press('F2');
    fixture.frames.step();
    expect(focusedBar()).toBe('a');

    press('F2');
    fixture.frames.step();
    // The first Escape closes the tooltip of the focus, the next leaves the parts.
    press('Escape');
    expect(fixture.popover()).toBeNull();
    press('Escape');
    fixture.frames.step();
    expect(focusedBar()).toBe('a');
    expect(fixture.keys()).toEqual([]);
    expect(fixture.bar('a').hasAttribute('data-parts')).toBe(false);
  });

  it('FR-A11Y-1: a chart without barFocus has no parts and no key shortcut', () => {
    const fixture = create({ keyboard: { barFocus: false, announce: true } });
    fixture.bar('a').dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
    fixture.frames.step();
    expect(fixture.chart.querySelector('.gantt__parts, [aria-keyshortcuts]')).toBeNull();
  });

  it('FR-A11Y-1: without keyboard.edit the parts are the links only; none, and F2 stays', () => {
    const fixture = create({ keyboard: { barFocus: true } });
    enter(fixture, 'a');
    expect(fixture.keys()).toEqual(['link:ab', 'link:ac']);
    press('F2');
    fixture.bar('m').focus();
    fixture.frames.step();
    expect(press('F2').defaultPrevented).toBe(false);
    expect(fixture.keys()).toEqual([]);
    expect(fixture.bar('m').hasAttribute('aria-keyshortcuts')).toBe(false);
  });

  it('FR-A11Y-1: a milestone has no sliders; a bar drawn wider than it is has them', () => {
    const fixture = create();
    enter(fixture, 'm');
    expect(fixture.keys()).toEqual(['new:end', 'new:start']);
    press('Escape');

    const narrow = create({ viewMode: 'month', zoom: { minBarWidth: 40 } });
    expect(narrow.bar('c').hasAttribute('data-widened')).toBe(true);
    enter(narrow, 'c');
    expect(narrow.keys().slice(0, 3)).toEqual(['start', 'end', 'progress']);
  });

  it('FR-A11Y-1, FR-EDIT-9: a slider moves its edge one step, as the arrows of the bar do', async () => {
    const reasons: string[] = [];
    const fixture = create({ onTasksChange: (changeSet) => reasons.push(changeSet.reason) });
    enter(fixture, 'a');
    expect(press('ArrowRight').defaultPrevented).toBe(true);
    await settle(fixture);
    expect(dates(fixture, 'a')).toBe('2026-03-03/2026-03-06');
    expect(fixture.part('start').getAttribute('aria-valuetext')).toBe('Mar 3, 2026');
    expect(focused()).toBe('start');
    expect(fixture.live()).toContain('Alpha');

    to(fixture, 'end');
    press('ArrowUp');
    await settle(fixture);
    expect(dates(fixture, 'a')).toBe('2026-03-03/2026-03-07');
    press('ArrowDown');
    await settle(fixture);
    expect(dates(fixture, 'a')).toBe('2026-03-03/2026-03-06');
    expect(reasons).toEqual(['resize-start', 'resize-end', 'resize-end']);
    // Keys with no meaning for a date are still the slider's: the chart does not scroll.
    for (const key of ['Home', 'End', 'PageUp', 'PageDown']) {
      expect(press(key).defaultPrevented, key).toBe(true);
    }
    expect(dates(fixture, 'a')).toBe('2026-03-03/2026-03-06');
  });

  it('FR-A11Y-1, FR-PROG-3: the progress slider steps, and goes to the ends', async () => {
    const reasons: string[] = [];
    const fixture = create({ onTasksChange: (changeSet) => reasons.push(changeSet.reason) });
    enter(fixture, 'a');
    to(fixture, 'progress');
    press('ArrowRight');
    await settle(fixture);
    expect(fixture.gantt.getTask('a')?.progress).toBeGreaterThan(40);
    press('End');
    await settle(fixture);
    expect(fixture.part('progress').getAttribute('aria-valuetext')).toBe('100% done');
    press('Home');
    await settle(fixture);
    expect(fixture.gantt.getTask('a')?.progress).toBe(0);
    expect(reasons).toEqual(['progress', 'progress', 'progress']);
    expect(focused()).toBe('progress');
  });

  it('FR-TX-5: undo works from a part', async () => {
    const fixture = create({ keyboard: { barFocus: true, edit: true, undo: true }, history: true });
    enter(fixture, 'a');
    press('ArrowRight');
    await settle(fixture);
    press('z', { ctrlKey: true, code: 'KeyZ' });
    await settle(fixture);
    expect(dates(fixture, 'a')).toBe('2026-03-02/2026-03-06');
  });
});

describe('keyboard.edit: a new link (FR-A11Y-1, FR-LINK-4)', () => {
  it('FR-LINK-4: chooses a target with the arrows and creates it with Enter', async () => {
    const asked: string[] = [];
    const fixture = create({
      onBeforeLinkCreate: ({ link }) => {
        asked.push(`${String(link.source)}>${String(link.target)}`);
      },
    });
    enter(fixture, 'c');
    to(fixture, 'new:end');
    press('Enter');
    expect(fixture.live()).toMatch(/^New link\. Up and Down/);

    press('ArrowDown');
    fixture.frames.step();
    expect(fixture.live()).toBe('Launch: finish to start');
    const label = (): string | undefined =>
      fixture.chart.querySelector('.gantt__link-label')?.textContent ?? undefined;
    expect(label()).toBe('Launch: finish to start');
    expect(fixture.chart.querySelector('.gantt__link-preview')?.hasAttribute('data-valid')).toBe(
      true,
    );
    press('ArrowRight');
    expect(fixture.live()).toBe('Launch: finish to finish');
    press('ArrowLeft');
    press('Enter');
    await settle(fixture);
    expect(links(fixture)).toContain('c-FS-m');
    expect(asked).toEqual(['c>m']);
    expect(fixture.live()).toBe('Linked: Charlie → Launch, finish to start');
    expect(fixture.chart.querySelector('.gantt__link-label, .gantt__link-target')).toBeNull();
    expect(focused()).toBe('new:end');
    expect(fixture.keys()).toContain('link:c:FS:m');
  });

  it('FR-LINK-4: a target that may not be linked is named with the reason', async () => {
    const fixture = create();
    enter(fixture, 'a');
    to(fixture, 'new:end');
    press('Enter');
    press('ArrowDown');
    fixture.frames.step();
    expect(fixture.live()).toBe('Bravo: is linked already');
    expect(fixture.chart.querySelector('.gantt__link-target')?.hasAttribute('data-refused')).toBe(
      true,
    );
    press('Enter');
    await settle(fixture);
    expect(links(fixture)).toHaveLength(2);
    expect(fixture.live()).toBe('Bravo: is linked already');

    press('Escape');
    fixture.frames.step();
    to(fixture, 'new:start');
    press('Escape');
    fixture.frames.step();
    enter(fixture, 'b');
    to(fixture, 'new:end');
    press('Enter');
    press('ArrowUp');
    expect(fixture.live()).toBe('Alpha: would create a cycle');
  });

  it('FR-LINK-4: the first knob makes the default type, as the pointer does', () => {
    const fixture = create({ scheduling: { defaultLinkType: 'SS' } });
    enter(fixture, 'b');
    expect(fixture.keys().slice(3, 5)).toEqual(['new:start', 'new:end']);
    to(fixture, 'new:start');
    press(' ');
    press('ArrowDown');
    expect(fixture.live()).toBe('Charlie: start to start');
  });

  it('FR-A11Y-1: Home, End and the pages move the target; Up from nowhere starts above', () => {
    const fixture = create();
    enter(fixture, 'c');
    to(fixture, 'new:end');
    press('Enter');
    press('ArrowUp');
    expect(fixture.live()).toMatch(/^Bravo/);
    press('Home');
    expect(fixture.live()).toMatch(/^Alpha/);
    press('End');
    expect(fixture.live()).toMatch(/^Launch/);
    press('PageUp');
    expect(fixture.live()).toMatch(/^Alpha/);
    press('PageDown');
    expect(fixture.live()).toMatch(/^Launch/);
  });

  it('FR-LINK-4: Escape cancels and stays on the knob; Tab and a press cancel too', () => {
    const fixture = create();
    enter(fixture, 'c');
    to(fixture, 'new:end');
    press('Enter');
    press('ArrowDown');
    press('Escape');
    fixture.frames.step();
    expect(fixture.live()).toBe('Link cancelled');
    expect(focused()).toBe('new:end');
    expect(fixture.chart.querySelector('.gantt__link-preview, .gantt__link-label')).toBeNull();

    press('Enter');
    press('ArrowDown');
    expect(press('Tab').defaultPrevented).toBe(false);
    expect(fixture.chart.querySelector('.gantt__link-preview')).toBeNull();

    press('Enter');
    press('ArrowDown');
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(fixture.chart.querySelector('.gantt__link-preview, .gantt__parts')).toBeNull();
    expect(links(fixture)).toHaveLength(2);
  });

  it('FR-LINK-4: a hook that says no is said, and no link is made', async () => {
    const fixture = create({ onBeforeLinkCreate: () => false });
    enter(fixture, 'c');
    to(fixture, 'new:end');
    press('Enter');
    press('ArrowDown');
    press('Enter');
    await settle(fixture);
    expect(fixture.live()).toBe('The link to Launch was not created');
    expect(links(fixture)).toHaveLength(2);
  });

  it('FR-EDIT-6: no knobs where links are off', () => {
    const fixture = create({ editing: { links: false } });
    enter(fixture, 'a');
    expect(fixture.keys()).toEqual(['start', 'end', 'progress', 'link:ab', 'link:ac']);
  });

  it('a click a screen reader sends does what Enter does', () => {
    const fixture = create();
    enter(fixture, 'c');
    to(fixture, 'new:end');
    fixture.part('new:end').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(fixture.live()).toMatch(/^New link\./);
  });
});

describe('keyboard: the links of a bar (FR-A11Y-1, FR-TIP-8)', () => {
  const items = (fixture: Fixture): HTMLElement[] => [
    ...(fixture.popover()?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []),
  ];

  it('FR-TIP-8: Enter opens the link menu; Escape closes it and returns to the link', async () => {
    const clicks: string[] = [];
    const fixture = create({ linkMenu: { onRemove: () => undefined } });
    fixture.gantt.on('linkClick', (link) => clicks.push(link.id));
    enter(fixture, 'a');
    to(fixture, 'link:ab');
    expect(fixture.part('link:ab').getAttribute('aria-haspopup')).toBe('menu');
    press('Enter');
    await settle(fixture);
    expect(clicks).toEqual(['ab']);
    expect(fixture.popover()?.getAttribute('role')).toBe('menu');
    expect(document.activeElement).toBe(items(fixture)[0]);
    press('ArrowDown');
    expect(document.activeElement).toBe(items(fixture)[0]);
    press('Escape');
    await settle(fixture);
    expect(fixture.popover()).toBeNull();
    expect(focused()).toBe('link:ab');
    expect(fixture.keys()).toContain('link:ab');
  });

  it('FR-TIP-8: the arrows walk the items of a link menu', async () => {
    const fixture = create({
      linkMenu: {
        render: () => ({
          title: 'Link',
          actions: ['One', 'Two', 'Three'].map((label) => ({ label, onSelect: () => undefined })),
        }),
      },
    });
    enter(fixture, 'a');
    to(fixture, 'link:ab');
    press('Enter');
    await settle(fixture);
    const at = (): string | null | undefined => document.activeElement?.textContent;
    expect(at()).toBe('One');
    press('ArrowDown');
    expect(at()).toBe('Two');
    press('End');
    expect(at()).toBe('Three');
    press('ArrowDown');
    expect(at()).toBe('One');
    press('ArrowUp');
    expect(at()).toBe('Three');
    press('Home');
    expect(at()).toBe('One');
  });

  it('FR-TIP-8: a link menu closes when the selection changes', async () => {
    const fixture = create({ linkMenu: { onRemove: () => undefined } });
    enter(fixture, 'a');
    to(fixture, 'link:ab');
    press('Enter');
    await settle(fixture);
    expect(fixture.popover()).not.toBeNull();
    fixture.gantt.core.select(['c']);
    await settle(fixture);
    expect(fixture.popover()).toBeNull();
  });

  it('FR-A11Y-1: Delete removes the link through onRemove, says so and moves on', async () => {
    const fixture = create({
      linkMenu: {
        onRemove: (link) => {
          void fixture.gantt.removeLink(link.id);
        },
      },
    });
    enter(fixture, 'a');
    to(fixture, 'link:ab');
    expect(press('Delete').defaultPrevented).toBe(true);
    await settle(fixture);
    expect(links(fixture)).toEqual(['a-SS-c']);
    expect(fixture.live()).toBe('Dependency removed');
    expect(focused()).toBe('link:ac');
  });

  it('FR-A11Y-1: Delete leaves a link that may not be removed', () => {
    const onRemove = vi.fn();
    const fixture = create({
      links: [{ id: 'ab', source: 'a', target: 'b', editable: false }],
      linkMenu: { onRemove },
    });
    enter(fixture, 'a');
    to(fixture, 'link:ab');
    expect(press('Backspace').defaultPrevented).toBe(false);
    expect(onRemove).not.toHaveBeenCalled();
    expect(fixture.part('link:ab').hasAttribute('aria-haspopup')).toBe(false);
  });

  it('FR-SEL-1: selecting a link says nothing of the tasks', () => {
    const fixture = create();
    fixture.gantt.core.select(['a']);
    fixture.frames.step();
    fixture.gantt.core.select(['a']);
    fixture.frames.step();
    enter(fixture, 'a');
    to(fixture, 'link:ab');
    const before = fixture.live();
    press('Enter');
    fixture.frames.step();
    expect(fixture.live()).not.toBe('Selection cleared');
    expect(before).not.toBe('Selection cleared');
  });
});

describe('keyboard: where the focus of the parts goes (FR-A11Y-1)', () => {
  const outside = (): HTMLElement => {
    const button = document.createElement('button');
    document.body.append(button);
    return button;
  };

  it('FR-A11Y-1: focus that leaves the chart closes the parts and lets go of the task', () => {
    const fixture = create();
    enter(fixture, 'a');
    outside().focus();
    expect(fixture.keys()).toEqual([]);
    expect(fixture.gantt.core.getSnapshot().focusedTask).toBeUndefined();
  });

  it('FR-A11Y-1: focus that goes to a bar closes the parts and keeps a focused task', () => {
    const fixture = create();
    enter(fixture, 'a');
    fixture.bar('a').focus();
    fixture.frames.step();
    expect(fixture.keys()).toEqual([]);
    expect(fixture.gantt.core.getSnapshot().focusedTask).toBe('a');
  });

  it('FR-A11Y-1: a window that loses the focus keeps the parts', () => {
    const fixture = create();
    enter(fixture, 'a');
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    (document.activeElement as SVGElement).blur();
    fixture.frames.step();
    expect(fixture.keys()).not.toEqual([]);
  });

  it('FR-A11Y-1: the app that lets go of the task, or names another, closes the parts', async () => {
    const fixture = create();
    enter(fixture, 'a');
    fixture.gantt.core.focusTask('c');
    await settle(fixture);
    expect(fixture.keys()).toEqual([]);
    expect(focusedBar()).toBe('c');

    press('F2');
    fixture.frames.step();
    fixture.gantt.core.focusTask(undefined);
    await settle(fixture);
    expect(fixture.keys()).toEqual([]);
    expect(document.activeElement).toBe(fixture.chart.querySelector('.gantt__scroller'));
  });

  it('FR-A11Y-1: a task that goes away takes its parts, and the focus stays in the chart', async () => {
    const fixture = create();
    enter(fixture, 'a');
    fixture.gantt.setTasks(TASKS.slice(1));
    await settle(fixture);
    expect(fixture.keys()).toEqual([]);
    expect(fixture.chart.contains(document.activeElement)).toBe(true);
  });

  it('FR-A11Y-1: in an open shadow root the parts open, keep the focus and edit', async () => {
    const fixture = create();
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.append(fixture.chart);
    fixture.bar('a').focus();
    fixture.frames.step();
    const active = (): Element | null => shadow.activeElement;
    const key = (name: string): void => {
      active()?.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, composed: true }),
      );
    };
    key('F2');
    fixture.frames.step();
    expect(active()?.getAttribute('data-key')).toBe('start');
    for (const type of ['pointerdown', 'pointerup']) {
      active()?.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true }));
    }
    key('ArrowRight');
    await settle(fixture);
    expect(active()?.getAttribute('data-key')).toBe('start');
    expect(dates(fixture, 'a')).toBe('2026-03-03/2026-03-06');
  });

  it('FR-A11Y-1: the letter typed into a control of a bar label stays with it', () => {
    const fixture = create({
      display: {
        barLabel: 'inside',
        renderBarLabel: () => document.createElement('input'),
      },
    });
    const input = fixture.bar('a').querySelector('input');
    input?.focus();
    fixture.frames.step();
    expect(press('e').defaultPrevented).toBe(false);
    expect(fixture.keys()).toEqual([]);
    expect(document.activeElement).toBe(input);
  });

  it('a destroyed chart leaves no parts', () => {
    const fixture = create();
    enter(fixture, 'a');
    fixture.gantt.destroy();
    expect(document.querySelector('.gantt__parts, .gantt__link-label')).toBeNull();
  });
});

describe('the tooltip of the keyboard focus (FR-TIP-8)', () => {
  /** happy-dom has no notion of a focus a key moved: here every focus is one. */
  const keyboardFocus = (visible = true): void => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
      return selector === ':focus-visible' ? visible : matches.call(this, selector);
    });
  };
  const title = (fixture: Fixture): string | undefined =>
    fixture.popover()?.querySelector('.gantt__popover-title')?.textContent ?? undefined;

  it('FR-TIP-8: opens at once for the focused bar, and Escape keeps it closed', () => {
    keyboardFocus();
    const fixture = create();
    fixture.bar('a').focus();
    fixture.frames.step();
    expect(title(fixture)).toBe('Alpha');
    // The bar's name already says what the default tooltip shows.
    expect(fixture.bar('a').hasAttribute('aria-describedby')).toBe(false);

    press('Escape');
    expect(fixture.popover()).toBeNull();
    press('F2');
    fixture.frames.step();
    expect(fixture.popover()).toBeNull();
    press('Escape');
    press('ArrowDown');
    fixture.frames.step();
    expect(title(fixture)).toBe('Bravo');
  });

  it('FR-TIP-8: closes with the focus, and over a focused link', () => {
    keyboardFocus();
    const fixture = create();
    enter(fixture, 'a');
    expect(title(fixture)).toBe('Alpha');
    to(fixture, 'link:ab');
    expect(fixture.popover()).toBeNull();
    to(fixture, 'start');
    expect(title(fixture)).toBe('Alpha');
    const button = document.createElement('button');
    document.body.append(button);
    button.focus();
    expect(fixture.popover()).toBeNull();
  });

  it('FR-TIP-8: a content of the application describes the bar', () => {
    keyboardFocus();
    const fixture = create({ tooltip: { trigger: 'focus', render: () => 'Owner: Ada' } });
    fixture.bar('a').focus();
    fixture.frames.step();
    expect(fixture.popover()?.textContent).toBe('Owner: Ada');
    expect(fixture.bar('a').getAttribute('aria-describedby')).toBe(fixture.popover()?.id);
  });

  it.each([
    ['a focus a pointer gave', false, {}],
    ['trigger `click`', true, { tooltip: { trigger: 'click' as const } }],
    ['trigger `none`', true, { tooltip: { trigger: 'none' as const } }],
  ])('FR-TIP-8: nothing for %s', (_name, visible, options) => {
    keyboardFocus(visible);
    const fixture = create(options);
    fixture.bar('a').focus();
    fixture.frames.step();
    expect(fixture.popover()).toBeNull();
  });

  it('FR-TIP-8: nothing in a chart without barFocus, whatever takes the focus', () => {
    keyboardFocus();
    const fixture = create({ keyboard: { barFocus: false }, tooltip: { trigger: 'focus' } });
    fixture.bar('a').setAttribute('tabindex', '0');
    fixture.bar('a').focus();
    fixture.frames.step();
    expect(fixture.popover()).toBeNull();
  });
});
