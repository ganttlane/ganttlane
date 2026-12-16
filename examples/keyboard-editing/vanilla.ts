import '@ganttlane/dom/styles.css';

import { type ChangeSet, createGantt } from '@ganttlane/dom';

import { links, tasks } from './data';
import { options } from './options';

/** What the list shows of a change set: the reason and the tasks it moved. */
const line = (changeSet: ChangeSet): string =>
  `${changeSet.reason}: ${changeSet.changes.map((change) => String(change.id)).join(', ')}`;

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the list of changes leaves of the page's box, and never less than 300px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  const chart = document.createElement('div');
  chart.style.cssText = 'flex: 1 0 300px; min-height: 0'; // scrolls, not grows to every row
  const heading = document.createElement('p');
  heading.textContent = 'onTasksChange received:';
  const list = document.createElement('ol');
  root.append(chart, heading, list);
  container.append(root);

  const gantt = createGantt(chart, {
    tasks,
    links,
    ...options,
    // Every arrow key press that changed something, like a drag, arrives here once.
    onTasksChange: (changeSet) => {
      const item = document.createElement('li');
      item.textContent = line(changeSet);
      list.prepend(item);
    },
  });

  return () => {
    gantt.destroy();
    root.remove();
  };
}
