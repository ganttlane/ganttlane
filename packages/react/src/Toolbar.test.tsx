import { act, type ReactElement, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Gantt, GanttChart, GanttRoot } from './index';
import type { ManualFrames } from './testing';
import { cleanUpDocument, createManualFrames, renderInto, stubScrollerSize } from './testing';
import { Toolbar, type ToolbarProps } from './Toolbar';
import type { GanttReactOptions } from './types';
import { useGantt } from './use-gantt';

const TASKS = [{ id: 'a', name: 'Alpha', start: '2026-03-02', end: '2026-03-06' }];

let frames: ManualFrames;

beforeEach(() => {
  frames = createManualFrames();
  vi.useFakeTimers();
  stubScrollerSize(600, 200);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanUpDocument();
});

interface PlanProps {
  readonly bar?: ToolbarProps | undefined;
  readonly options?: Partial<GanttReactOptions> | undefined;
}

/** A toolbar and a chart, the way an application writes them. */
function Plan({ bar, options }: PlanProps): ReactElement {
  return (
    <GanttRoot
      defaultTasks={TASKS}
      defaultViewMode="day"
      now={() => '2026-03-04'}
      renderer={{ frames }}
      {...options}
    >
      <Toolbar {...bar} />
      <GanttChart />
    </GanttRoot>
  );
}

const root = (): HTMLElement => document.querySelector<HTMLElement>('.gantt-toolbar')!;
const control = (item: string): HTMLButtonElement =>
  root().querySelector<HTMLButtonElement>(`[data-item="${item}"]`)!;
const select = (): HTMLSelectElement => root().querySelector('select')!;
/** Runs what the browser or the application would, and what React then does. */
const run = (work: () => void): Promise<void> =>
  act(() => {
    work();
    frames.step();
    return Promise.resolve();
  });
const press = (target: Element, key: string): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
};

describe('Toolbar', () => {
  it('FR-UI-5: draws the controls with the text of the chart, one of them a tab stop', async () => {
    await renderInto(<Plan options={{ strings: { today: 'Сьогодні' } }} />);

    expect(root().getAttribute('role')).toBe('toolbar');
    expect(root().getAttribute('aria-label')).toBe('Gantt toolbar');
    expect(
      [...root().querySelectorAll<HTMLElement>('[data-item]')].map((node) => [
        node.dataset.item,
        node.tabIndex,
      ]),
    ).toEqual([
      ['today', 0],
      ['viewMode', -1],
      ['zoomOut', -1],
      ['zoomIn', -1],
      ['zoomToFit', -1],
    ]);
    expect(control('today').textContent).toBe('Сьогодні');
    expect(control('zoomIn').getAttribute('aria-label')).toBe('Zoom in');
    expect(select().value).toBe('day');
  });

  it('FR-UI-5: takes its props, and the root ones', async () => {
    await renderInto(
      <Plan
        bar={{
          items: ['viewMode', 'today'],
          viewModes: ['day', 'week'],
          theme: 'dark',
          id: 'bar',
          className: 'mine',
          style: { marginBottom: 4 },
        }}
      />,
    );

    expect([...select().options].map((option) => option.value)).toEqual(['day', 'week']);
    expect(root().id).toBe('bar');
    expect(root().classList.contains('mine')).toBe(true);
    expect(root().style.marginBottom).toBe('4px');
    expect(root().getAttribute('data-theme')).toBe('dark');
  });

  it('FR-UI-5: switches the view mode, and follows a switch made elsewhere', async () => {
    const onViewModeChange = vi.fn();
    await renderInto(<Plan options={{ onViewModeChange }} />);

    await run(() => {
      select().value = 'week';
      select().dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(onViewModeChange).toHaveBeenCalledTimes(1);
    expect(select().value).toBe('week');
  });

  it('FR-UI-5: the zoom buttons step and are aria-disabled at the ends', async () => {
    await renderInto(<Plan options={{ zoom: { max: 60 } }} />);

    expect(control('zoomIn').hasAttribute('aria-disabled')).toBe(false);
    await run(() => {
      control('zoomIn').click();
    });

    expect(control('zoomIn').getAttribute('aria-disabled')).toBe('true');
    expect(control('zoomIn').disabled).toBe(false);
  });

  it('FR-UI-5, FR-A11Y-1: the arrows move the focus, and the tab stop with it', async () => {
    await renderInto(<Plan />);

    await run(() => {
      control('today').focus();
      press(control('today'), 'ArrowLeft');
    });

    expect(document.activeElement).toBe(control('zoomToFit'));
    expect(control('zoomToFit').tabIndex).toBe(0);
    expect(control('today').tabIndex).toBe(-1);
  });

  it('FR-API-4: renders on a server with its text, before there is a chart in the page', () => {
    const html = renderToString(<Plan options={{ strings: { today: 'Сьогодні' } }} />);

    expect(html).toContain('role="toolbar"');
    expect(html).toContain('Сьогодні');
    expect(html).toContain('data-item="viewMode"');
  });

  it('FR-API-4: works in StrictMode and writes nothing to the console', async () => {
    const errors = vi.spyOn(console, 'error');
    const warnings = vi.spyOn(console, 'warn');
    const view = await renderInto(
      <StrictMode>
        <Plan />
      </StrictMode>,
    );

    await run(() => {
      control('zoomIn').click();
    });
    await view.unmount();

    expect(errors).not.toHaveBeenCalled();
    expect(warnings).not.toHaveBeenCalled();
  });

  it('FR-UI-5: takes a chart of useGantt, outside a GanttRoot', async () => {
    function Page(): ReactElement {
      const gantt = useGantt({ defaultTasks: TASKS, renderer: { frames } });
      const { setContainer, slots } = gantt;
      return (
        <>
          <Toolbar gantt={gantt} />
          <div ref={setContainer} />
          {slots}
        </>
      );
    }
    await renderInto(<Page />);

    await run(() => {
      control('zoomIn').click();
    });

    expect(control('zoomOut').hasAttribute('aria-disabled')).toBe(false);
  });

  it('FR-UI-5: without a chart and outside a GanttRoot it says so', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderToString(<Toolbar />)).toThrow(/GanttRoot/);
  });
});

describe('Gantt: markers', () => {
  const lines = (): string[] =>
    [...document.querySelectorAll<SVGLineElement>('line.gantt__marker')].map(
      (line) => line.dataset.marker!,
    );

  it('FR-UI-6: the markers prop draws and follows a change', async () => {
    const chart = (ids: readonly string[]): ReactElement => (
      <Gantt
        defaultTasks={TASKS}
        renderer={{ frames }}
        markers={ids.map((id) => ({ id, date: '2026-03-05', label: id }))}
      />
    );
    const view = await renderInto(chart(['beta']));
    await run(() => undefined);
    expect(lines()).toEqual(['beta']);

    await view.render(chart(['code']));
    await run(() => undefined);
    expect(lines()).toEqual(['code']);

    await view.render(chart([]));
    await run(() => undefined);
    expect(lines()).toEqual([]);
  });
});

describe('Toolbar: classNames (FR-THEME-5)', () => {
  it('FR-THEME-5: the same classes as createToolbar puts, on every part', async () => {
    const bar = {
      className: 'mine',
      classNames: { root: 'flex gap-2', group: 'joined', button: 'btn btn-sm', select: 'picker' },
    };
    await renderInto(<Plan bar={bar} />);

    expect(
      [root(), ...root().querySelectorAll('[class]')].map((node) => node.getAttribute('class')),
    ).toEqual([
      'gantt-toolbar gantt-scope flex gap-2 mine',
      'gantt-toolbar__button btn btn-sm',
      'gantt-toolbar__select picker',
      'gantt-toolbar__group joined',
      'gantt-toolbar__button btn btn-sm',
      'gantt-toolbar__button btn btn-sm',
      'gantt-toolbar__button btn btn-sm',
    ]);
  });
});

describe('Toolbar: in a chart that runs right to left', () => {
  it('FR-I18N-3, FR-UI-5: has dir="rtl", and its arrow keys go where they point', async () => {
    await renderInto(<Plan options={{ direction: 'rtl' }} />);
    expect(root().getAttribute('dir')).toBe('rtl');

    const first = root().querySelector<HTMLElement>('[data-item]')!;
    const items = [...root().querySelectorAll<HTMLElement>('[data-item]')];
    first.focus();
    await run(() => {
      press(first, 'ArrowLeft');
    });
    expect(document.activeElement).toBe(items[1]);
    await run(() => {
      press(items[1]!, 'ArrowRight');
    });
    expect(document.activeElement).toBe(items[0]);
  });

  it('FR-I18N-3: a chart to the left has no dir on it', async () => {
    await renderInto(<Plan />);
    expect(root().hasAttribute('dir')).toBe(false);
  });
});
