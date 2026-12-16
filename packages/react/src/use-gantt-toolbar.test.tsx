import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { GanttChart, GanttRoot } from './GanttRoot';
import { renderInto } from './testing';
import { below, frame, options, root, run, setUpRoot } from './testing/root';
import { useGantt } from './use-gantt';
import { type GanttToolbar, type GanttToolbarOptions, useGanttToolbar } from './use-gantt-toolbar';

setUpRoot();

/** What a probe saw: what the hook last returned, and how many times it rendered. */
interface Into {
  toolbar: GanttToolbar | undefined;
  renders: number;
  record(toolbar: GanttToolbar): void;
}

const seenToolbar = (): Into => {
  const seen: Into = {
    toolbar: undefined,
    renders: 0,
    record(toolbar) {
      seen.toolbar = toolbar;
      seen.renders += 1;
    },
  };
  return seen;
};

function Probe({
  into,
  options: asked,
}: {
  into: Into;
  options?: GanttToolbarOptions | undefined;
}): null {
  into.record(useGanttToolbar(asked));
  return null;
}

const ids = (seen: Into): string[] => seen.toolbar!.items.map((item) => item.id);
const item = (seen: Into, id: string) => seen.toolbar!.items.find((each) => each.id === id)!;

describe('useGanttToolbar', () => {
  it('FR-REACT-6, FR-UI-5: the five controls with their names, the view modes and the one in use', async () => {
    const seen = seenToolbar();
    await below(<Probe into={seen} />);
    expect(ids(seen)).toEqual(['today', 'viewMode', 'zoomOut', 'zoomIn', 'zoomToFit']);
    expect(seen.toolbar!.items.map((each) => each.label)).toEqual([
      'Today',
      'View mode',
      'Zoom out',
      'Zoom in',
      'Fit',
    ]);
    expect(seen.toolbar).toMatchObject({ viewMode: 'day', direction: 'ltr' });
    expect(seen.toolbar!.label).toBeTruthy();
    expect(seen.toolbar!.viewModes).toContainEqual({ id: 'week', label: 'Week' });
  });

  it('FR-UI-5: items and view modes are chosen as for <Toolbar>, with the mode in use among them', async () => {
    const seen = seenToolbar();
    await below(<Probe into={seen} options={{ items: ['zoomIn'], viewModes: ['week'] }} />);
    expect(ids(seen)).toEqual(['zoomIn']);
    expect(seen.toolbar!.viewModes.map((mode) => mode.id)).toEqual(['week', 'day']);
  });

  it('FR-UI-5: the names follow the strings of the chart', async () => {
    const seen = seenToolbar();
    await below(<Probe into={seen} />, { locale: 'uk', strings: { today: 'Сьогодні' } });
    expect(item(seen, 'today').label).toBe('Сьогодні');
  });

  it('FR-UI-5: press does what the control does, and setViewMode changes the view', async () => {
    const seen = seenToolbar();
    vi.setSystemTime(new Date(2026, 3, 15));
    const { gantt } = await below(<Probe into={seen} />);
    const px = gantt().getSnapshot().timeline.scale.pxPerDay;
    await run(() => {
      item(seen, 'zoomIn').press();
      root.frames.step();
    });
    expect(gantt().getSnapshot().timeline.scale.pxPerDay).toBeGreaterThan(px);
    const left = gantt().getSnapshot().timeline.scrollLeft;
    await run(() => {
      item(seen, 'today').press();
      root.frames.step();
    });
    // Today is set a month past the start of the chart.
    expect(gantt().getSnapshot().timeline.scrollLeft).toBeGreaterThan(left);
    await run(() => {
      item(seen, 'viewMode').press();
    });
    await run(() => {
      seen.toolbar!.setViewMode('month');
    });
    expect(gantt().getSnapshot().viewMode.id).toBe('month');
    expect(seen.toolbar!.viewMode).toBe('month');
  });

  it('FR-UI-5: a zoom button at its limit is disabled', async () => {
    const seen = seenToolbar();
    const { gantt } = await below(<Probe into={seen} />);
    expect(item(seen, 'zoomIn').disabled).toBe(false);
    await run(() => {
      while (gantt().canZoomIn) gantt().zoomIn();
    });
    expect(item(seen, 'zoomIn').disabled).toBe(true);
    expect(item(seen, 'zoomOut').disabled).toBe(false);
    expect(item(seen, 'today').disabled).toBe(false);
  });

  it('FR-REACT-6: it does not render again for a scroll or a selection', async () => {
    const seen = seenToolbar();
    const { gantt } = await below(<Probe into={seen} />);
    const { renders } = seen;
    await run(() => {
      gantt().scrollTo({ left: 50, behavior: 'instant' });
      root.frames.step();
      gantt().select(['a']);
    });
    expect(seen.renders).toBe(renders);
  });

  it('FR-I18N-3: it tells the writing direction of the chart', async () => {
    const seen = seenToolbar();
    await below(<Probe into={seen} />, { direction: 'rtl' });
    expect(seen.toolbar!.direction).toBe('rtl');
  });

  it('FR-REACT-5: under StrictMode it follows the chart', async () => {
    const seen = seenToolbar();
    const { gantt } = await below(<Probe into={seen} />, {}, true);
    await run(() => {
      gantt().setViewMode('week');
    });
    expect(seen.toolbar!.viewMode).toBe('week');
  });

  it('FR-REACT-5: a server answers with the controls and the view in use', () => {
    const seen = seenToolbar();
    renderToString(
      <GanttRoot {...options({ defaultViewMode: 'month' })}>
        <GanttChart />
        <Probe into={seen} />
      </GanttRoot>,
    );
    expect(ids(seen)).toHaveLength(5);
    expect(seen.toolbar!.viewMode).toBe('month');
  });

  it('FR-REACT-6: it takes a chart from useGantt, and says so without any', async () => {
    const seen = seenToolbar();
    function Alone(): ReactElement {
      const mine = useGantt(options({ defaultViewMode: 'week' }));
      seen.record(useGanttToolbar({ gantt: mine }));
      const { setContainer } = mine;
      return <div ref={setContainer} />;
    }
    await renderInto(<Alone />);
    await frame();
    expect(seen.toolbar!.viewMode).toBe('week');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Lonely(): null {
      useGanttToolbar();
      return null;
    }
    expect(() => renderToString(<Lonely />)).toThrow(/useGanttToolbar needs a chart/);
  });
});
