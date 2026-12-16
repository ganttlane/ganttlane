import '@ganttlane/dom/styles.css';

import { createGantt } from '@ganttlane/dom';

import { links, tasks } from './data';
import { MARKERS, options } from './options';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Markers');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the checkbox leaves of the page's box, and never less than 340px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  const chart = document.createElement('div');
  chart.style.cssText = 'flex: 1 0 340px; min-height: 0'; // scrolls, not grows to every row
  root.append(toolbar, chart);
  container.append(root);

  const gantt = createGantt(chart, { tasks, links, ...options });

  const controller = new AbortController();
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = true;
  input.addEventListener(
    'change',
    () => {
      // A list is replaced as a whole.
      gantt.setOptions({ markers: input.checked ? MARKERS : [] });
    },
    { signal: controller.signal },
  );
  const label = document.createElement('label');
  label.append(input, ' Markers');
  toolbar.append(label);

  return () => {
    controller.abort();
    gantt.destroy();
    root.remove();
  };
}
