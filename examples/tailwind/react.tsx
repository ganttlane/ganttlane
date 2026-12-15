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
    <div>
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
      <div className="flex h-80 border-y border-stone-400 dark:border-stone-600">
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
