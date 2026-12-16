import './styles.css';
import '@ganttlane/dom/styles.css';

import { createGantt } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';

import { list as listClasses, type Shape, SHAPES } from './classes';
import { links, tasks } from './data';
import { columns, options } from './options';

export function mount(container: HTMLElement): () => void {
  // The chart and the list fill their row and scroll inside it, so the row needs a height. Here it
  // takes what the select leaves of the page's box, and never less than 20rem.
  const root = document.createElement('div');
  root.className = 'flex h-full flex-col';
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  const label = document.createElement('label');
  const select = document.createElement('select');
  for (const shape of Object.keys(SHAPES)) {
    const option = document.createElement('option');
    option.value = option.textContent = shape;
    select.append(option);
  }
  label.append('Bars ', select);
  toolbar.append(label);

  const plan = document.createElement('div');
  plan.className = 'flex min-h-0 flex-[1_0_20rem] border-y border-stone-400 dark:border-stone-600';
  const side = document.createElement('div');
  const main = document.createElement('div');
  main.className = 'min-w-0 flex-1';
  plan.append(side, main);
  root.append(toolbar, plan);
  container.append(root);

  const gantt = createGantt(main, { tasks, links, ...options });
  const list = createTaskList(side, gantt, { columns, classNames: listClasses, width: 190 });

  // The classes change in place: no bar is drawn again, and the scroll and the focus stay.
  const onChange = (): void => {
    gantt.setOptions({ classNames: SHAPES[select.value as Shape] });
  };
  select.addEventListener('change', onChange);

  return () => {
    select.removeEventListener('change', onChange);
    list.destroy();
    gantt.destroy();
    root.remove();
  };
}
