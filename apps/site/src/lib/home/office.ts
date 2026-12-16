import type { Change, ChangeSet, TaskId } from '@ganttlane/core';
import { createGantt, type Gantt } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';
import { createToolbar } from '@ganttlane/dom/toolbar';

import { NOW, office } from './plans';
import { addLibraryCss, element, followSiteTheme, type Mount, part, siteTheme } from './stage';

/**
 * The first chart of the home page, and beside it what the application hears of an edit: the change
 * set, task by task. With "Ask first" on, `onBeforeTaskChange` answers with a promise, and the
 * chart waits for the visitor to accept the change or refuse it.
 */

const DAY = 86_400_000;
/** The width from which the task list is beside the chart. */
const WIDE = 620;
/** How many days the button of the panel delays Walls: a week, so that it stays on weekdays. */
const DELAY = 7;

const dayFormat = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** The days of a bar (the dates of the core are wall-clock numbers): `Mar 18 – 24`. */
function days(start: number, endExclusive: number): string {
  const last = Math.max(start, endExclusive - DAY);
  return last === start ? dayFormat.format(start) : dayFormat.formatRange(start, last);
}

/** What changed in a task: its days, or its progress. */
function values({ before, after }: Change): [before: string, after: string] {
  const moved = before.start !== after.start || before.endExclusive !== after.endExclusive;
  return moved
    ? [days(before.start, before.endExclusive), days(after.start, after.endExclusive)]
    : [`${String(Math.round(before.progress))}%`, `${String(Math.round(after.progress))}%`];
}

const REASONS: Partial<Record<ChangeSet['reason'], string>> = {
  move: 'Moved',
  'resize-start': 'Resized',
  'resize-end': 'Resized',
  progress: 'Progress',
  api: 'Moved by code',
  undo: 'Undone',
};

export const mountOffice: Mount = async (host) => {
  await addLibraryCss();
  const controller = new AbortController();
  const { signal } = controller;

  const chartHost = part(host, 'chart', HTMLElement);
  const changes = part(host, 'changes', HTMLElement);
  const source = part(host, 'source', HTMLElement);
  const title = part(host, 'title', HTMLElement);
  const list = part(host, 'list', HTMLElement);
  const ask = part(host, 'ask', HTMLInputElement);
  const accept = part(host, 'accept', HTMLButtonElement);
  const refuse = part(host, 'refuse', HTMLButtonElement);
  const undo = part(host, 'undo', HTMLButtonElement);
  const nudge = part(host, 'nudge', HTMLButtonElement);

  /** `idle` before the first edit, `pending` while the hook waits, then `done` or `refused`. */
  const show = (state: 'idle' | 'pending' | 'done' | 'refused'): void => {
    const focused = [accept, refuse, undo, nudge].find((button) => button.matches(':focus'));
    changes.dataset.state = state;
    source.textContent =
      state === 'pending' || state === 'refused' ? 'onBeforeTaskChange' : 'onTasksChange';
    undo.disabled = !gantt.canUndo;
    // The button that was pressed is gone or off: the keyboard goes on from what it did.
    if (focused && (focused.disabled || focused.offsetParent === null)) {
      title.focus({ preventScroll: true });
    }
  };

  const write = (changeSet: ChangeSet): void => {
    const count = changeSet.changes.length;
    title.textContent = `${REASONS[changeSet.reason] ?? changeSet.reason}, ${String(count)} ${count === 1 ? 'task' : 'tasks'}`;
    list.replaceChildren(
      ...changeSet.changes.map((change) => {
        const [before, after] = values(change);
        const row = element('li', 'home-change');
        const dates = element('span', 'home-change__dates');
        dates.append(
          element('del', 'home-change__before', before),
          ' ',
          element('ins', 'home-change__after', after),
        );
        row.append(element('span', 'home-change__name', nameOf(change.id)), dates);
        if (change.via !== undefined) {
          row.append(element('span', 'home-change__cause', `follows ${nameOf(change.via)}`));
        }
        return row;
      }),
    );
  };

  let answer: ((accepted: boolean) => void) | undefined;
  const settle = (accepted: boolean): void => {
    const resolve = answer;
    answer = undefined;
    if (!resolve) return;
    if (!accepted) {
      title.textContent = 'Refused, nothing changed';
      show('refused');
    }
    resolve(accepted);
  };

  const wide = host.clientWidth >= WIDE;
  const gantt: Gantt = createGantt(chartHost, {
    ...office,
    now: () => NOW,
    theme: siteTheme(),
    viewMode: 'week',
    // The whole plan is in view beside the task list, with room for the name of its last task.
    viewModes: { week: { pxPerDay: 14 } },
    layout: { rowHeight: 40, barHeight: 24, headerRowHeight: [32, 28] },
    display: { nonWorkingDays: 'stripes' },
    scroll: { initial: 'first-task' },
    history: true,
    onBeforeTaskChange: ({ changeSet }) => {
      if (!ask.checked) return true;
      write(changeSet);
      show('pending');
      return new Promise<boolean>((resolve) => {
        answer = resolve;
      });
    },
    onTasksChange: (changeSet): void => {
      write(changeSet);
      show('done');
    },
  });
  const nameOf = (id: TaskId): string => gantt.getTask(id)?.name ?? String(id);

  const toolbar = createToolbar(part(host, 'toolbar', HTMLElement), gantt, {
    items: ['today', 'viewMode', 'zoomOut', 'zoomIn', 'zoomToFit'],
    viewModes: ['day', 'week', 'month'],
    // No `toolbar.css` here: its controls are the buttons of the page.
    classNames: { button: 'home-button', select: 'home-button' },
  });
  const tasks = wide
    ? createTaskList(part(host, 'names', HTMLElement), gantt, {
        columns: [{ id: 'name', header: 'Task' }],
        width: 150,
      })
    : undefined;

  accept.addEventListener('click', () => settle(true), { signal });
  refuse.addEventListener('click', () => settle(false), { signal });
  undo.addEventListener('click', () => void gantt.undo(), { signal });
  // Turned off with a question open, there is nobody left to ask: the change is accepted.
  ask.addEventListener('change', () => !ask.checked && settle(true), { signal });
  nudge.addEventListener(
    'click',
    () => {
      const walls = gantt.getTask('walls');
      if (!walls?.start || !walls.end) return;
      // The dates of a record are local ones, and `end` is the last moment of the last day.
      const later = (date: Date): string => {
        const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + DELAY, 12);
        return [day.getFullYear(), day.getMonth() + 1, day.getDate()]
          .map((value) => String(value).padStart(2, '0'))
          .join('-');
      };
      void gantt.updateTask('walls', { start: later(walls.start), end: later(walls.end) });
    },
    { signal },
  );
  show('idle');
  const stopTheme = followSiteTheme(gantt);

  return () => {
    controller.abort();
    settle(false);
    stopTheme();
    tasks?.destroy();
    toolbar.destroy();
    gantt.destroy();
  };
};
