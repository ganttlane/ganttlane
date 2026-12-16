import '@ganttlane/dom/styles.css';
import './styles.css';

import { createGantt } from '@ganttlane/dom';

import { links, type Meta, tasks } from './data';
import { options } from './options';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the buttons leave of the page's box, and never less than 420px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  const chart = document.createElement('div');
  chart.style.cssText = 'flex: 1 0 420px; min-height: 0'; // scrolls, not grows to every row
  root.append(toolbar, chart);
  container.append(root);

  // `Meta` is the type of `task.data`: it flows to every handler and render function.
  const gantt = createGantt<Meta>(chart, { tasks, links, ...options });

  const controller = new AbortController();
  const actions = [
    ['Expand all', () => gantt.expandAll()],
    ['Collapse all', () => gantt.collapseAll()],
  ] as const;
  for (const [label, run] of actions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', run, { signal: controller.signal });
    toolbar.append(button);
  }

  return () => {
    controller.abort();
    gantt.destroy();
    root.remove();
  };
}
