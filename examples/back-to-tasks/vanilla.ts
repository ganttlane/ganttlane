import '@ganttlane/dom/styles.css';

import { createGantt } from '@ganttlane/dom';

import { links, tasks } from './data';
import { options } from './options';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the toolbar leaves of the page's box, and never less than 300px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  const chart = document.createElement('div');
  chart.style.cssText = 'flex: 1 0 300px; min-height: 0'; // scrolls, not grows to every row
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
