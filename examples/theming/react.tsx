import '@ganttlane/react/styles.css';
import './styles.css';
// One file per theme: an application takes the one it wants.
import './planner.css';
import './native.css';
// The two faces Signal asks for, from Fontsource (OFL-1.1): take them together with `signal.css`.
import '@fontsource/unbounded/900.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import './signal.css';

import { TaskList, useGantt } from '@ganttlane/react';
import { useEffect, useRef, useState } from 'react';

import { links, tasks } from './data';
import { columns, LIST_WIDTH, options, type ThemeId, themes } from './options';

const MODES = ['auto', 'light', 'dark'] as const;
type Mode = (typeof MODES)[number];
const isMode = (value: string | null | undefined): value is Mode =>
  MODES.some((mode) => mode === value);

export default function Example() {
  const root = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>(options.theme);
  const [themeId, setThemeId] = useState<ThemeId>('default');
  const theme = themes.find(({ id }) => id === themeId) ?? themes[0];

  // In React, `viewMode`, `tasks` and `links` are controlled props; the `default…` ones are where
  // an uncontrolled chart starts.
  const { viewMode, ...rest } = options;
  const gantt = useGantt({
    ...rest,
    defaultViewMode: viewMode,
    defaultTasks: tasks,
    defaultLinks: links,
    // The density has a second half that is not a token: the size of rows and bars.
    layout: theme.layout,
    theme: mode,
  });
  // Destructured, which keeps `react-hooks/refs` quiet about the ref callback.
  const { setContainer, slots } = gantt;

  // The `theme` prop is the `data-theme` attribute of the chart's root, `div.gantt`. A page may
  // set the attribute itself (this site does, to keep every chart in its own theme): take it back
  // as the prop, so that the task list and the select follow it too.
  useEffect(() => {
    const host = root.current;
    if (!host) return undefined;
    const observer = new MutationObserver(() => {
      const attribute = host.querySelector('.gantt')?.getAttribute('data-theme');
      if (isMode(attribute)) setMode(attribute);
    });
    observer.observe(host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    // A column as tall as the page's box: the row of the list and the chart takes what is left
    // (`.plan` in `styles.css`).
    <div ref={root} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div role="toolbar">
        <label>
          Style{' '}
          <select
            value={themeId}
            onChange={(event) => {
              const next = themes.find(({ id }) => id === event.target.value);
              if (next) setThemeId(next.id);
            }}
          >
            {themes.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Theme{' '}
          <select
            value={mode}
            onChange={(event) => {
              const next = event.target.value;
              if (isMode(next)) setMode(next);
            }}
          >
            {MODES.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
      </div>
      {/* The theme is a class on the element around the list and the chart. */}
      <div className={`plan theme-${theme.id}`}>
        <TaskList gantt={gantt} columns={columns} width={LIST_WIDTH} />
        <div ref={setContainer} className="plan__chart" />
        {slots}
      </div>
      <p>
        data-theme=&quot;{mode}&quot; · {theme.note}
      </p>
    </div>
  );
}
