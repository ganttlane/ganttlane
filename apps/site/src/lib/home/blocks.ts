import { createGantt, type GanttOptions } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';
import sheets from 'virtual:example-css';

import { themes } from '../../../../../examples/theming/options';
import { conference, issue, largePlan, NOW, shifts } from './plans';
import { addLibraryCss, addScopedCss, followSiteTheme, type Mount, part, siteTheme } from './stage';

/** The charts of the home page under the first one. Each is mounted when it comes near the window. */

/** Listens to every input of a block, until `signal` says stop. */
const onInput = (host: HTMLElement, signal: AbortSignal, listener: () => void): void => {
  host.addEventListener(
    'change',
    (event) => event.target instanceof HTMLInputElement && listener(),
    {
      signal,
    },
  );
};

/** Days off: the boxes change the calendar, and tasks counted in working days get longer. */
export const mountCalendar: Mount = async (host) => {
  await addLibraryCss();
  const controller = new AbortController();
  const weekends = part(host, 'weekends', HTMLInputElement);
  const holiday = part(host, 'holiday', HTMLInputElement);
  const fridays = part(host, 'fridays', HTMLInputElement);

  const calendar = (): NonNullable<GanttOptions['calendar']> => ({
    weekends: weekends.checked ? [0, 6] : [],
    holidays: holiday.checked ? [{ date: '2026-06-10', name: 'Company holiday' }] : [],
    isWorkingDay: ({ weekday }) => (fridays.checked && weekday === 5 ? false : undefined),
  });
  const gantt = createGantt(part(host, 'chart', HTMLElement), {
    tasks: shifts,
    now: () => '2026-06-08',
    theme: siteTheme(),
    calendar: calendar(),
    scheduling: { durationMode: 'working' },
    viewMode: 'day',
    viewModes: { day: { pxPerDay: 30 } },
    layout: { rowHeight: 40, barHeight: 24, headerRowHeight: [30, 28] },
    display: { today: false },
    scroll: { initial: 'first-task' },
  });
  onInput(host, controller.signal, () => {
    // Back to the durations as they were given, so that they are counted again.
    gantt.setOptions({ calendar: calendar() });
    gantt.setTasks(shifts.map((task) => ({ ...task })));
  });
  const stopTheme = followSiteTheme(gantt);
  return () => {
    controller.abort();
    stopTheme();
    gantt.destroy();
  };
};

/** The four link types: whatever is done to Write, the others keep the edge they are tied to. */
export const mountLinks: Mount = async (host) => {
  await addLibraryCss();
  const gantt = createGantt(part(host, 'chart', HTMLElement), {
    ...issue,
    now: () => NOW,
    theme: siteTheme(),
    viewMode: 'day',
    viewModes: { day: { pxPerDay: 32 } },
    layout: { rowHeight: 40, barHeight: 24, headerRowHeight: [30, 28] },
    display: { today: false },
    scroll: { initial: 'first-task' },
  });
  const stopTheme = followSiteTheme(gantt);
  return () => {
    stopTheme();
    gantt.destroy();
  };
};

const LARGE = 10_000;
const number = new Intl.NumberFormat('en');

/** The width from which the task list is beside the chart. */
const WIDE = 620;

/**
 * Ten thousand tasks, and the number of bars that are in the document right now. The list has the
 * number of each row, so that the visitor sees how far down the plan they are.
 */
export const mountLarge: Mount = async (host) => {
  await addLibraryCss();
  const controller = new AbortController();
  const { signal } = controller;
  const chartHost = part(host, 'chart', HTMLElement);
  const drawn = part(host, 'drawn', HTMLElement);
  const wide = host.clientWidth >= WIDE;
  const gantt = createGantt(chartHost, {
    ...largePlan(LARGE),
    now: () => NOW,
    theme: siteTheme(),
    viewMode: 'week',
    // The eleven weeks of the plan are in view beside the list.
    viewModes: { week: { pxPerDay: 11 } },
    layout: { rowHeight: 30, barHeight: 18, headerRowHeight: [30, 28] },
    // Beside the list the bars need no names.
    display: { today: false, barLabel: wide ? 'none' : 'auto' },
    scroll: { initial: 'first-task' },
  });
  const list = wide
    ? createTaskList(part(host, 'names', HTMLElement), gantt, {
        columns: [
          {
            id: 'row',
            header: 'Row',
            width: 68,
            align: 'end',
            value: ({ index }) => number.format(index + 1),
          },
          { id: 'name', header: 'Task', tree: true },
        ],
        width: 270,
      })
    : undefined;

  let frame = 0;
  const count = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      drawn.textContent = number.format(chartHost.querySelectorAll('.gantt__bar').length);
    });
  };
  const bars = new MutationObserver(count);
  bars.observe(chartHost, { childList: true, subtree: true });
  count();

  for (const button of host.querySelectorAll<HTMLButtonElement>('[data-task]')) {
    button.addEventListener(
      'click',
      () =>
        gantt.scrollToTask(button.dataset.task ?? '', {
          align: 'nearest',
          alignY: 'start',
          // At once: an animation over 300,000 px shows nothing but rows that fly by.
          behavior: 'instant',
        }),
      { signal },
    );
  }
  const stopTheme = followSiteTheme(gantt);
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    bars.disconnect();
    stopTheme();
    list?.destroy();
    gantt.destroy();
  };
};

/** The themes of `examples/theming`, on one plan: a class for the look, `layout` for the density. */
export const mountThemes: Mount = async (host) => {
  const texts = await Promise.all((sheets.theming?.vanilla ?? []).map((load) => load()));
  const removeCss = texts.map(({ default: text }) =>
    addScopedCss(text, '[data-home-chart="themes"]'),
  );
  const controller = new AbortController();
  const plan = part(host, 'plan', HTMLElement);
  const chosen = (): (typeof themes)[number] => {
    const id = host.querySelector<HTMLInputElement>('input:checked')?.value;
    return themes.find((theme) => theme.id === id) ?? themes[0];
  };
  plan.className = `plan theme-${chosen().id}`;
  const layout = (): NonNullable<GanttOptions['layout']> => ({
    ...chosen().layout,
    height: 'auto',
  });
  const gantt = createGantt(part(host, 'chart', HTMLElement), {
    ...conference,
    now: () => NOW,
    theme: siteTheme(),
    viewMode: 'week',
    viewModes: { week: { pxPerDay: 17 } },
    layout: layout(),
    scroll: { initial: '2026-03-01' },
  });
  const list =
    plan.clientWidth >= 560
      ? createTaskList(part(host, 'names', HTMLElement), gantt, {
          columns: [{ id: 'name', header: 'Task' }],
          width: 160,
        })
      : undefined;
  onInput(host, controller.signal, () => {
    plan.className = `plan theme-${chosen().id}`;
    gantt.setOptions({ layout: layout() });
  });
  const stopTheme = followSiteTheme(gantt);
  return () => {
    controller.abort();
    stopTheme();
    list?.destroy();
    gantt.destroy();
    for (const remove of removeCss) remove();
  };
};
