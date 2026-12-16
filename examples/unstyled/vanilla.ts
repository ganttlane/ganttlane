// No `import '@ganttlane/dom/styles.css'`: the chart is styled by this example's own sheet alone.
import './styles.css';

import { createGantt } from '@ganttlane/dom';

import { links, tasks } from './data';
import { options } from './options';

const VIEW_MODES = ['day', 'week', 'month'] as const;
const HINT =
  'This example imports no default stylesheet. Click a bar (data-selected), or hover one for its handles.';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the buttons and the status line leave of the page's box, and never less than 400px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  // The class of the chart's container is what `styles.css` hangs every rule on
  // (`.plain .gantt__bar`, …).
  const chart = document.createElement('div');
  chart.className = 'plain';
  chart.style.cssText = 'flex: 1 0 400px; min-height: 0'; // scrolls, not grows to every row
  const status = document.createElement('p');
  status.textContent = HINT;
  root.append(toolbar, chart, status);
  container.append(root);

  const gantt = createGantt(chart, { tasks, links, ...options });

  // The `selection` option selects the clicked bar; the event says what is selected now.
  gantt.on('selectionChange', ([id]) => {
    const task = id === undefined ? undefined : gantt.getTask(id);
    status.textContent = task ? `${task.name} is selected: its bar has data-selected.` : HINT;
  });

  const controller = new AbortController();
  for (const id of VIEW_MODES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = id;
    button.addEventListener('click', () => gantt.setViewMode(id), { signal: controller.signal });
    toolbar.append(button);
  }

  return () => {
    controller.abort();
    gantt.destroy();
    root.remove();
  };
}
