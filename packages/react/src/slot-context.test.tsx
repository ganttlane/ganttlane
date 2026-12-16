import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { useGanttContext } from './context';
import { Gantt } from './Gantt';
import { GanttChart, GanttRoot } from './GanttRoot';
import { renderInto } from './testing';
import { frame, options, run, setUpRoot, TASKS } from './testing/root';
import type { GanttHandle } from './types';
import { useGantt } from './use-gantt';
import { useGanttBar } from './use-gantt-bar';
import { useGanttState } from './use-gantt-state';

setUpRoot();

/** What a label of task `id` can tell from the chart it is in, written to the DOM. */
function Label({ id }: { readonly id: string }): ReactElement {
  const gantt = useGanttContext();
  const bar = useGanttBar(id);
  const count = useGanttState((s) => s.selection.tasks.length);
  return (
    <b data-label={id} data-tasks={String(gantt.getRows().length)} data-selected={count}>
      {bar?.task.name}
    </b>
  );
}

const label = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-label="${id}"]`);

describe('the context of a slot', () => {
  for (const strict of [false, true]) {
    it(`FR-REACT-4, FR-REACT-6: the hooks work in a slot of a plain <Gantt>, and follow it${strict ? ' under StrictMode' : ''}`, async () => {
      const chart: { current: GanttHandle | null } = { current: null };
      await renderInto(
        <Gantt
          {...options()}
          ref={chart}
          renderBarLabel={({ task }) => <Label id={String(task.id)} />}
        />,
        { strict },
      );
      await frame();
      await frame();
      expect(label('a')?.textContent).toBe('Alpha');
      expect(label('a')?.dataset.selected).toBe('0');
      await run(() => {
        chart.current!.select(['a']);
      });
      expect(label('a')?.dataset.selected).toBe('1');
    });
  }

  it('FR-REACT-4, FR-REACT-6: a whole bar and a header cell see the chart too', async () => {
    function Cell(): ReactElement {
      return <i data-cell={String(useGanttContext().getRows().length)} />;
    }
    await renderInto(
      <Gantt
        {...options()}
        renderBar={({ task }) => <Label id={String(task.id)} />}
        renderHeaderCell={() => <Cell />}
      />,
    );
    await frame();
    await frame();
    expect(label('a')?.closest('.gantt__bar-content')).not.toBeNull();
    expect(label('a')?.textContent).toBe('Alpha');
    expect(
      document.querySelector<HTMLElement>('.gantt__header-label [data-cell]')?.dataset.cell,
    ).toBe(label('a')?.dataset.tasks);
  });

  it('FR-REACT-6: a <Gantt> below a root gives its slots its own chart, not the one of the root', async () => {
    await renderInto(
      <GanttRoot {...options({ defaultTasks: [TASKS[1]!] })}>
        <GanttChart />
        <Gantt
          {...options({ defaultTasks: [TASKS[0]!] })}
          renderBarLabel={({ task }) => <Label id={String(task.id)} />}
        />
      </GanttRoot>,
    );
    await frame();
    await frame();
    // The one task of the inner chart: the root's chart has another one and no 'a'.
    expect(label('a')?.textContent).toBe('Alpha');
    expect(label('a')?.dataset.tasks).toBe('1');
  });

  it('FR-REACT-4, FR-REACT-6: the slots of useGantt bring the chart, wherever they are rendered', async () => {
    function Alone(): ReactElement {
      const gantt = useGantt({
        ...options(),
        renderBarLabel: ({ task }) => <Label id={String(task.id)} />,
      });
      const { setContainer, slots } = gantt;
      return (
        <>
          <div ref={setContainer} />
          {slots}
        </>
      );
    }
    await renderInto(<Alone />);
    await frame();
    await frame();
    expect(label('a')?.textContent).toBe('Alpha');
  });
});
