import '@ganttlane/react/styles.css';

import { type ContextMenuContext, Gantt, type GanttHandle } from '@ganttlane/react';
import { Fragment, useRef, useState } from 'react';

import { links, tasks } from './data';
import { actionsFor, type MenuAction } from './helpers';
import { options } from './options';

// The menu is a component: it sees your context providers and your state, and may use hooks.
// The classes are the chart's own, so that the items look and behave like the default ones.
function Menu({
  context,
  onAction,
}: {
  context: ContextMenuContext;
  onAction: (action: MenuAction) => void;
}) {
  const actions = actionsFor(context);
  return (
    <>
      <div className="gantt__popover-title">{context.task.name}</div>
      <div className="gantt__popover-actions">
        {actions.map((action, index) => (
          <Fragment key={action.label}>
            {index > 0 && action.group !== actions[index - 1]?.group && (
              <div className="gantt__popover-separator" role="separator" />
            )}
            <button
              type="button"
              role="menuitem"
              className="gantt__popover-action"
              // A disabled item stays focusable, so that the arrow keys pass through it.
              aria-disabled={action.disabled || undefined}
              data-destructive={action.destructive ? '' : undefined}
              onClick={() => {
                if (action.disabled) return;
                context.api.hide(); // a button of your own does not close the menu; this does
                onAction(action);
              }}
            >
              {action.label}
            </button>
          </Fragment>
        ))}
      </div>
    </>
  );
}

export default function Example() {
  const chart = useRef<GanttHandle>(null);
  const [status, setStatus] = useState('Right click a bar, or rest a finger on it.');
  const { viewMode, ...rest } = options;

  // Run an action of the menu, and say what happened. The menu has closed by the time it runs.
  const act = (action: MenuAction): void => {
    const handle = chart.current;
    if (handle) void action.run(handle).then(setStatus);
  };

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here
    // it takes what the status line leaves, and never less than 320px.
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Gantt
        ref={chart}
        style={{ flex: '1 0 320px', minHeight: 0 }}
        // In React `tasks`, `links` and `viewMode` are controlled props, and `defaultTasks`,
        // `defaultLinks` and `defaultViewMode` are where an uncontrolled chart starts.
        defaultTasks={tasks}
        defaultLinks={links}
        defaultViewMode={viewMode}
        {...rest}
        // The content of the menu, as a ReactNode (`contextMenu.render` for React).
        renderContextMenu={(context) => <Menu context={context} onAction={act} />}
      />
      <p>{status}</p>
    </div>
  );
}
