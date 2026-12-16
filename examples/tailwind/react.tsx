import './styles.css';
import '@ganttlane/react/styles.css';

import { GanttChart, GanttRoot, TaskList } from '@ganttlane/react';
import { useState } from 'react';

import { chart, list, type Shape, SHAPES } from './classes';
import { links, tasks } from './data';
import { columns, options } from './options';

export default function Example() {
  const [shape, setShape] = useState<Shape>('square');
  const { viewMode, ...rest } = options;

  return (
    // The chart and the list fill their row and scroll inside it, so the row needs a height. Here
    // it takes what the select leaves of the page's box, and never less than 20rem.
    <div className="flex h-full flex-col">
      <div role="toolbar">
        <label>
          Bars{' '}
          <select value={shape} onChange={(event) => setShape(event.target.value as Shape)}>
            {Object.keys(SHAPES).map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex min-h-0 flex-[1_0_20rem] border-y border-stone-400 dark:border-stone-600">
        <GanttRoot
          {...rest}
          defaultTasks={tasks}
          defaultLinks={links}
          defaultViewMode={viewMode}
          // A new object on every render is fine: the chart is told only of the parts that changed.
          classNames={{ ...chart, ...SHAPES[shape] }}
        >
          <TaskList columns={columns} classNames={list} defaultWidth={190} />
          <GanttChart className="min-w-0 flex-1" />
        </GanttRoot>
      </div>
    </div>
  );
}
