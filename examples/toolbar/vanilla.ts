import '@ganttlane/dom/styles.css';
import '@ganttlane/dom/toolbar.css';

import { createGantt } from '@ganttlane/dom';
import { createToolbar } from '@ganttlane/dom/toolbar';

import { links, tasks } from './data';
import { options, toolbarOptions } from './options';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const bar = document.createElement('div');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the toolbar leaves of the page's box, and never less than 340px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  const chart = document.createElement('div');
  chart.style.cssText = 'flex: 1 0 340px; min-height: 0'; // scrolls, not grows to every row
  root.append(bar, chart);
  container.append(root);

  const gantt = createGantt(chart, { tasks, links, ...options });
  const toolbar = createToolbar(bar, gantt, toolbarOptions);

  return () => {
    toolbar.destroy();
    gantt.destroy();
    root.remove();
  };
}
