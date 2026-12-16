import { linkBBox } from '@ganttlane/core';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import { GanttChart, GanttRoot } from './GanttRoot';
import { renderInto } from './testing';
import { below, frame, LINKS, options, root, run, setUpRoot, TASKS } from './testing/root';
import type { GanttInstance } from './types';
import { useGantt } from './use-gantt';
import { type GanttLink, useGanttLink } from './use-gantt-link';

setUpRoot();

/** What a probe saw: the link the hook last returned, and how many times it rendered. */
interface Into {
  link: GanttLink | undefined;
  renders: number;
  record(link: GanttLink | undefined): void;
}

const seenLink = (): Into => {
  const seen: Into = {
    link: undefined,
    renders: 0,
    record(link) {
      seen.link = link;
      seen.renders += 1;
    },
  };
  return seen;
};

function Probe({ id, into }: { id: string | undefined; into: Into }): null {
  into.record(useGanttLink(id));
  return null;
}

/** The box of link `ag` as the router has it, in the body. */
function lineOf(gantt: GanttInstance) {
  const { rowHeight, barHeight } = gantt.getSnapshot().layoutOptions;
  return linkBBox({
    type: 'FS',
    source: gantt.getBarRect('a')!,
    target: gantt.getBarRect('g1')!,
    options: { rowGap: rowHeight - barHeight },
  });
}

describe('useGanttLink', () => {
  it('FR-REACT-6: no id, or an id the chart does not have, gives undefined', async () => {
    const none = seenLink();
    const unknown = seenLink();
    await below(
      <>
        <Probe id={undefined} into={none} />
        <Probe id="nope" into={unknown} />
      </>,
    );
    expect(none.link).toBeUndefined();
    expect(unknown.link).toBeUndefined();
  });

  it('FR-REACT-6: it gives the record, the two tasks, the selection and the hover', async () => {
    const seen = seenLink();
    const { gantt } = await below(<Probe id="ag" into={seen} />);
    expect(seen.link).toMatchObject({
      link: { id: 'ag', source: 'a', target: 'g1', type: 'FS' },
      source: { id: 'a', name: 'Alpha' },
      target: { id: 'g1', name: 'Child one' },
      isSelected: false,
      isHovered: false,
    });
    await run(() => {
      gantt().selectLink('ag');
    });
    expect(seen.link?.isSelected).toBe(true);
    await run(() => {
      gantt().core.send({
        type: 'move',
        pointerId: 1,
        x: 0,
        y: 0,
        time: 0,
        target: { kind: 'link', id: 'ag' },
      });
    });
    expect(seen.link?.isHovered).toBe(true);
    await run(() => {
      gantt().core.send({
        type: 'move',
        pointerId: 1,
        x: 0,
        y: 0,
        time: 10,
        target: { kind: 'empty' },
      });
    });
    expect(seen.link?.isHovered).toBe(false);
  });

  it('FR-REACT-6: the box is the line and arrowhead in the container, and follows the scroll', async () => {
    const seen = seenLink();
    const { gantt } = await below(<Probe id="ag" into={seen} />);
    const line = lineOf(gantt());
    const header = gantt().getLayoutMetrics().headerHeight;
    const { scrollLeft } = gantt().getSnapshot().timeline;
    expect(seen.link?.box).toEqual({
      left: line.x - scrollLeft,
      inlineStart: line.x - scrollLeft,
      top: line.y + header - gantt().getSnapshot().scrollTop,
      width: line.width,
      height: line.height,
    });
    const box = seen.link!.box!;
    await run(() => {
      gantt().scrollTo({ left: scrollLeft + 30, behavior: 'instant' });
      root.frames.step();
    });
    expect(seen.link?.box?.left).toBe(box.left - 30);
    expect(seen.link?.box?.top).toBe(box.top);
  });

  it("FR-I18N-3: right to left, left is the line's left side and inlineStart its start", async () => {
    const seen = seenLink();
    const { gantt } = await below(<Probe id="ag" into={seen} />, { direction: 'rtl' });
    const line = lineOf(gantt());
    const { scrollLeft, viewportWidth } = gantt().getSnapshot().timeline;
    expect(seen.link?.box?.inlineStart).toBe(line.x - scrollLeft);
    expect(seen.link?.box?.left).toBe(viewportWidth - (line.x - scrollLeft) - line.width);
  });

  it('FR-REACT-6: with layout.height: auto the page offset does not move the box', async () => {
    const seen = seenLink();
    const { gantt } = await below(<Probe id="ag" into={seen} />, {
      layout: { rowHeight: 40, barHeight: 24, headerRowHeight: 25, height: 'auto' },
    });
    const top = seen.link!.box!.top;
    await run(() => {
      gantt().core.scroll({ left: gantt().getSnapshot().timeline.scrollLeft, top: 30 });
      root.frames.step();
    });
    expect(seen.link?.box?.top).toBe(top);
  });

  it('FR-REACT-6: a link that has no line has no box: a placeholder, a collapsed parent', async () => {
    const placeholder = seenLink();
    const child = seenLink();
    const { gantt } = await below(
      <>
        <Probe id="ap" into={placeholder} />
        <Probe id="ag" into={child} />
      </>,
      { defaultExpandedKeys: ['g'] },
    );
    expect(placeholder.link?.target.id).toBe('p');
    expect(placeholder.link?.box).toBeUndefined();
    expect(child.link?.box).toBeDefined();
    await run(() => {
      gantt().toggle('g');
    });
    expect(child.link?.target.id).toBe('g1');
    expect(child.link?.box).toBeUndefined();
  });

  it('FR-REACT-6: it renders again only when one of its fields changes', async () => {
    const seen = seenLink();
    const { gantt } = await below(<Probe id="ag" into={seen} />);
    const { renders, link } = seen;
    await run(() => {
      gantt().select(['g']);
    });
    await run(() => {
      gantt().setHoveredRow('g1');
    });
    // New data: the link graph is built anew, and this link says the same.
    const renamed = (id: string, name: string) =>
      TASKS.map((task) => (task.id === id ? { ...task, name } : task));
    const before = gantt().getLink('ag');
    await run(() => {
      gantt().setOptions({ tasks: renamed('g', 'Renamed') });
    });
    expect(gantt().getTask('g')?.name).toBe('Renamed');
    expect(gantt().getLink('ag')).not.toBe(before);
    expect(seen.renders).toBe(renders);
    expect(seen.link).toBe(link);
    await run(() => {
      gantt().setOptions({ tasks: renamed('a', 'Start') });
    });
    expect(seen.link?.source.name).toBe('Start');
    expect(seen.renders).toBe(renders + 1);
  });

  it('FR-REACT-6: it follows a bar of the link while it is dragged', async () => {
    const seen = seenLink();
    const { gantt } = await below(<Probe id="ag" into={seen} />);
    const rect = gantt().getBarRect('a')!;
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const left = seen.link!.box!.left;
    await run(() => {
      gantt().core.send({ type: 'down', pointerId: 1, x, y, time: 0 });
      gantt().core.send({ type: 'move', pointerId: 1, x: x - 90, y, time: 10 });
      root.frames.step();
    });
    expect(seen.link!.box!.left).toBeLessThan(left);
  });

  it('FR-REACT-6: under StrictMode it answers the same', async () => {
    const seen = seenLink();
    const { gantt } = await below(<Probe id="ag" into={seen} />, {}, true);
    await run(() => {
      gantt().selectLink('ag');
    });
    expect(seen.link?.isSelected).toBe(true);
    expect(seen.link?.box).toBeDefined();
  });

  it('FR-REACT-6: a server answers without a box', () => {
    const seen = seenLink();
    renderToString(
      <GanttRoot {...options()}>
        <GanttChart />
        <Probe id="ag" into={seen} />
      </GanttRoot>,
    );
    expect(seen.link?.source.name).toBe('Alpha');
    expect(seen.link?.box).toBeUndefined();
  });

  it('FR-REACT-6: it takes a chart from useGantt, and says so without any', async () => {
    const seen = seenLink();
    function Alone(): ReactElement {
      const mine = useGantt(options({ defaultTasks: TASKS, defaultLinks: LINKS }));
      seen.record(useGanttLink('ag', mine));
      const { setContainer } = mine;
      return <div ref={setContainer} />;
    }
    await renderInto(<Alone />);
    await frame();
    expect(seen.link?.box).toBeDefined();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Lonely(): null {
      useGanttLink('ag');
      return null;
    }
    expect(() => renderToString(<Lonely />)).toThrow(/useGanttLink needs a chart/);
  });

  it('FR-REACT-6: TData is typed from the instance or named', () => {
    interface Row {
      readonly team: string;
    }
    // Only a type check: the function is never called.
    function Typed(): null {
      const link = useGanttLink<Row>('ag');
      expectTypeOf(link).toEqualTypeOf<GanttLink<Row> | undefined>();
      expectTypeOf(link?.source.task.data).toEqualTypeOf<Row | undefined>();
      const mine = useGantt<Row>({});
      expectTypeOf(useGanttLink('ag', mine)).toEqualTypeOf<GanttLink<Row> | undefined>();
      return null;
    }
    expect(Typed).toBeTypeOf('function');
  });
});
