/**
 * The overlay page (`/react-overlay/`, plan step 7.20a): `<GanttBarOverlay>` and `useGanttLink` in
 * a real browser, in `<StrictMode>`. Query parameters: `task` (the task the panel stands at;
 * empty for no panel), `placement`, `direction=rtl`, `height=auto` (the page scrolls the chart).
 */
import '@ganttlane/dom/styles.css';
import './playground.css';

import {
  GanttBarOverlay,
  type GanttBarOverlayPlacement,
  GanttChart,
  GanttRoot,
  useGanttLink,
  useGanttState,
} from '@ganttlane/react';
import { type ReactElement, StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';

const query = new URLSearchParams(location.search);
const task = query.get('task') ?? 'row-3';
const placement = (query.get('placement') ?? 'bottom') as GanttBarOverlayPlacement;
const auto = query.get('height') === 'auto';
const direction = query.get('direction') === 'rtl' ? ('rtl' as const) : ('ltr' as const);

/** A day of March 2026 or after it, `n` days from its first. */
const day = (n: number): string => new Date(Date.UTC(2026, 2, 1 + n)).toISOString().slice(0, 10);

/** Rows enough to scroll down, each two days after the one above. */
const tasks = Array.from({ length: 20 }, (_, row) => ({
  id: `row-${String(row)}`,
  name: `Task ${String(row)}`,
  start: day(2 + 2 * row),
  end: day(6 + 2 * row),
}));

const links = [{ id: 'first', source: 'row-0', target: 'row-1' }];

/** What the specs read of the chart. */
function State(): ReactElement {
  const link = useGanttLink('first');
  const selection = useGanttState((snapshot) => [...snapshot.selection.tasks].join(' '));
  return (
    <p>
      <span data-testid="selection">{selection}</span>{' '}
      <span data-testid="link-state">
        {link === undefined
          ? 'none'
          : `drawn=${String(link.box !== undefined)} hovered=${String(link.isHovered)} selected=${String(link.isSelected)}`}
      </span>
    </p>
  );
}

function Panel(): ReactElement {
  const [presses, setPresses] = useState(0);
  return (
    <GanttBarOverlay
      task={task === '' ? undefined : task}
      placement={placement}
      className="overlay-panel"
      data-testid="overlay"
    >
      {(bar) => (
        <>
          <strong>{bar.task.name}</strong>
          <input aria-label="Note" size={8} />
          <button type="button" onClick={() => setPresses(presses + 1)}>
            Pressed {presses}
          </button>
        </>
      )}
    </GanttBarOverlay>
  );
}

function Plan(): ReactElement {
  return (
    <GanttRoot
      defaultTasks={tasks}
      defaultLinks={links}
      defaultViewMode="day"
      direction={direction}
      // A click selects, and one on nothing clears: what a press in the panel must not do.
      selection={{ onClick: true }}
      layout={auto ? { height: 'auto' } : {}}
      timeline={{ range: { start: day(0), end: day(70) } }}
      scroll={{ initial: 'start', behavior: 'instant' }}
      now={() => '2026-03-09T12:00'}
    >
      <State />
      <GanttChart className={auto ? undefined : 'overlay-chart'} />
      <Panel />
    </GanttRoot>
  );
}

const app = document.querySelector('#app');
if (app) {
  createRoot(app).render(
    <StrictMode>
      <Plan />
    </StrictMode>,
  );
}
