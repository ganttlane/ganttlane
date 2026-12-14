import '@ganttlane/dom/styles.css';

import { createGantt, type Gantt } from '@ganttlane/dom';

import { links, tasks } from './data';
import { actionsFor, type MenuAction } from './helpers';
import { options } from './options';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  // The chart fills its container and scrolls inside it, so the container needs a height.
  const chart = document.createElement('div');
  chart.style.height = '320px';
  const status = document.createElement('p');
  status.textContent = 'Right click a bar, or rest a finger on it.';
  root.append(chart, status);
  container.append(root);

  // Run an action of the menu, and say what happened. The menu has closed by the time it runs.
  const act = (action: MenuAction): void => {
    void action.run(gantt).then((message) => {
      status.textContent = message;
    });
  };

  const gantt: Gantt = createGantt(chart, {
    tasks,
    links,
    ...options,
    contextMenu: {
      // The content of the menu. Returning `null` would leave the browser's own menu.
      render: (context) => ({
        title: context.task.name,
        actions: actionsFor(context).map((action) => ({
          label: action.label,
          group: action.group,
          disabled: action.disabled,
          destructive: action.destructive ?? false,
          onSelect: () => {
            act(action);
          },
        })),
      }),
    },
  });

  return () => {
    gantt.destroy();
    root.remove();
  };
}
