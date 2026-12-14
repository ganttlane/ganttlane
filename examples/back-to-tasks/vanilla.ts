import '@ganttlane/dom/styles.css';

import { createGantt } from '@ganttlane/dom';

import { links, tasks } from './data';
import { options } from './options';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  // The chart fills its container and scrolls inside it, so the container needs a height.
  const chart = document.createElement('div');
  chart.style.height = '300px';
  root.append(toolbar, chart);
  container.append(root);

  const gantt = createGantt(chart, { tasks, links, ...options });

  const controller = new AbortController();
  const { signal } = controller;

  // A stretch with nothing planned in it: the button appears there.
  const june = document.createElement('button');
  june.type = 'button';
  june.textContent = 'June';
  june.addEventListener(
    'click',
    () => {
      gantt.scrollToDate('2026-06-15');
    },
    { signal },
  );

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = options.display.backToTasks;
  input.addEventListener(
    'change',
    () => {
      gantt.setOptions({ display: { backToTasks: input.checked } });
    },
    { signal },
  );
  const label = document.createElement('label');
  label.append(input, ' Back to tasks button');
  toolbar.append(june, label);

  return () => {
    controller.abort();
    gantt.destroy();
    root.remove();
  };
}
