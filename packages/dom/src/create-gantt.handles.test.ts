import { barHandles } from '@ganttlane/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createGantt } from './create-gantt';
import { createContainer, createManualFrames, stubScrollerSize } from './testing';

const TASKS = [{ id: 'a', name: 'A', start: '2026-03-02', end: '2026-03-06' }];

beforeEach(() => {
  vi.useFakeTimers();
  stubScrollerSize(800, 400);
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  sheet.remove();
});

/** The sheet a theme is: its tokens on the chart's root. Replaced by the next call. */
const sheet = document.createElement('style');
function theme(tokens: Readonly<Record<string, string>>): void {
  sheet.textContent = `.gantt { ${Object.entries(tokens)
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ')} }`;
  document.head.append(sheet);
}

/** A chart whose root gets the tokens from a sheet, as a theme gives them. */
function chartWith(
  tokens: Readonly<Record<string, string>>,
  options: Parameters<typeof createGantt>[1] = { tasks: TASKS },
): { gantt: ReturnType<typeof createGantt>; container: HTMLElement } {
  const container = createContainer();
  theme(tokens);
  const gantt = createGantt(container, {
    now: () => '2026-03-04',
    renderer: { frames: createManualFrames() },
    ...options,
  });
  return { gantt, container };
}

describe('createGantt: the handle tokens reach the core (FR-EDIT-1, FR-THEME-7)', () => {
  it('FR-THEME-7: a chart with no tokens hit-tests with the defaults', () => {
    const { gantt } = chartWith({});
    expect(gantt.core.getSnapshot().handles).toMatchObject({
      gripWidth: 3,
      gripGap: 4,
      progressHeight: 14,
      linkOffset: 18,
      link: 6,
    });
  });

  it('FR-THEME-7: the sizes of the theme are what the core hit-tests with, so the pointer follows', () => {
    const { gantt } = chartWith({
      '--gantt-handle-size': '6px',
      '--gantt-handle-gap': '1px',
      '--gantt-link-handle-size': '8px',
      '--gantt-link-handle-gap': '6px',
    });
    const handles = gantt.core.getSnapshot().handles;
    expect(handles).toMatchObject({
      gripWidth: 6,
      // The space, and half of the line of the mark, which is drawn half outside it.
      gripGap: 2,
      link: 4,
      linkOffset: 20,
      resize: 16,
    });
    // The zone the pointer finds is as wide as the marks and their gaps ask for.
    const zone = barHandles(gantt.getBarRect('a')!, handles).resizeStart!;
    expect(zone.width).toBe(16);
  });

  it('FR-THEME-7: `interaction.handles` wins over a token, field by field', () => {
    const { gantt } = chartWith(
      { '--gantt-handle-size': '6px', '--gantt-handle-gap': '1px' },
      { tasks: TASKS, interaction: { handles: { gripWidth: 2 } } },
    );
    expect(gantt.core.getSnapshot().handles).toMatchObject({ gripWidth: 2, gripGap: 2 });
  });

  it('FR-THEME-7: the tokens are read again at every setOptions, an empty patch too', () => {
    const { gantt } = chartWith({ '--gantt-handle-size': '4px' });
    expect(gantt.core.getSnapshot().handles.gripWidth).toBe(4);
    theme({ '--gantt-handle-size': '7px' });
    // Nothing tells the chart a class changed: the application says so.
    expect(gantt.core.getSnapshot().handles.gripWidth).toBe(4);
    gantt.setOptions({});
    expect(gantt.core.getSnapshot().handles.gripWidth).toBe(7);
    theme({});
    gantt.setOptions({ theme: 'dark' });
    expect(gantt.core.getSnapshot().handles.gripWidth).toBe(3);
  });

  it('FR-THEME-7: a size given in a later patch keeps the theme’s behind it, and reset gives it back', () => {
    const { gantt } = chartWith({ '--gantt-handle-gap': '1px' });
    gantt.setOptions({ interaction: { handles: { gripGap: 5 } } });
    expect(gantt.core.getSnapshot().handles.gripGap).toBe(5);
    gantt.setOptions({ interaction: { handles: undefined } });
    expect(gantt.core.getSnapshot().handles.gripGap).toBe(2);
  });

  it('FR-THEME-7: a threshold in a patch does not cost the chart its handle sizes', () => {
    const { gantt } = chartWith({ '--gantt-handle-gap': '1px' });
    gantt.setOptions({ interaction: { dragThreshold: 5 } });
    expect(gantt.core.getSnapshot().handles.gripGap).toBe(2);
  });

  it('FR-THEME-7: the core is not asked again while the sizes stay the same', () => {
    const { gantt } = chartWith({ '--gantt-handle-gap': '1px' });
    const before = gantt.core.getSnapshot().handles;
    gantt.setOptions({});
    gantt.setOptions({ theme: 'light' });
    expect(gantt.core.getSnapshot().handles).toBe(before);
  });
});
