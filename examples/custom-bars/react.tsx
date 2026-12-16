import '@ganttlane/react/styles.css';
import './styles.css';

import { type BarContext, Gantt, type GanttHandle, type HeaderCellContext } from '@ganttlane/react';
import { type CSSProperties, useRef, useState } from 'react';

import { links, type Meta, tasks, type Trade, tradesBetween } from './data';
import { options } from './options';

interface TradeBarProps {
  name: string;
  trade: Trade;
  progress: number;
  onDone: () => void;
}

// The content of a bar is a component of yours, drawn through a portal into the bar: it sees your
// context providers and your state, and may use hooks. One root element, stretched to the bar.
function TradeBar({ name, trade, progress, onDone }: TradeBarProps) {
  return (
    <div
      className="trade-bar"
      data-trade={trade}
      style={{ '--done': `${progress}%` } as CSSProperties}
    >
      <div className="trade-bar__body">
        <div className="trade-bar__text">
          <span className="trade-bar__name">{name}</span>
          <span className="trade-bar__trade">
            {trade}, {Math.round(progress)}%
          </span>
        </div>
        {progress < 100 && (
          // A control keeps its own press: the bar is neither dragged nor selected by it.
          <button type="button" aria-label={`Mark ${name} as done`} onClick={onDone}>
            Done
          </button>
        )}
      </div>
      <div className="trade-bar__done" />
    </div>
  );
}

// The week cells get the number of trades on site; the months keep the chart's own label.
function renderHeaderCell({ unit, start, end, label }: HeaderCellContext) {
  const trades = unit === 'week' ? tradesBetween(start, end) : 0;
  if (trades === 0) return null;
  return (
    <span className="trade-week">
      {label}
      <span className="trade-week__count">{trades === 1 ? '1 trade' : `${trades} trades`}</span>
    </span>
  );
}

export default function Example() {
  const chart = useRef<GanttHandle<Meta>>(null);
  const [bars, setBars] = useState(true);
  const [header, setHeader] = useState(true);
  // In React `viewMode` is a controlled prop, and `defaultViewMode` is where the chart starts.
  const { viewMode, ...rest } = options;

  const renderBar = ({ id, name, task, progress }: BarContext<Meta>) =>
    task.data === undefined ? null : ( // the milestone: the chart's own diamond
      <TradeBar
        name={name}
        trade={task.data.trade}
        progress={progress}
        onDone={() => void chart.current?.updateTask(id, { progress: 100 })}
      />
    );

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here it
    // takes what the toolbar leaves, and never less than 390px.
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div role="toolbar">
        <label>
          <input type="checkbox" checked={bars} onChange={(e) => setBars(e.target.checked)} />{' '}
          Custom bars
        </label>
        <label>
          <input type="checkbox" checked={header} onChange={(e) => setHeader(e.target.checked)} />{' '}
          Custom header
        </label>
      </div>
      <Gantt<Meta>
        ref={chart}
        style={{ flex: '1 0 390px', minHeight: 0 }}
        defaultTasks={tasks}
        defaultLinks={links}
        defaultViewMode={viewMode}
        {...rest}
        renderBar={bars ? renderBar : undefined}
        renderHeaderCell={header ? renderHeaderCell : undefined}
      />
    </div>
  );
}
