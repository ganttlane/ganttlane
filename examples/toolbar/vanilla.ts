import '@ganttlane/dom/styles.css';

import { createGantt } from '@ganttlane/dom';
import { createToolbar } from '@ganttlane/dom/toolbar';

import { links, tasks } from './data';
import { options, toolbarOptions } from './options';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const bar = document.createElement('div');
  // The chart fills its container and scrolls inside it, so the container needs a height.
  const chart = document.createElement('div');
  chart.style.height = '340px';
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
