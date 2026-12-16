import '@ganttlane/react/styles.css';

import { Gantt } from '@ganttlane/react';
import { useEffect, useRef, useState } from 'react';

import { links, tasks } from './data';
import { locales, options, weeks } from './options';
import { wordings } from './strings';

const VIEW_MODES = ['day', 'week', 'month'];

export default function Example() {
  const root = useRef<HTMLDivElement>(null);
  const [locale, setLocale] = useState<string>(options.locale);
  const [weekId, setWeekId] = useState<string>(weeks[0][0]);
  const [wordingId, setWordingId] = useState(wordings[0].id);
  // `viewMode` is controlled by its prop: the chart shows the one your state holds.
  const [viewMode, setViewMode] = useState<string>(options.viewMode);
  const [label, setLabel] = useState('Gantt chart'); // English until the observer hears of another
  const wording = wordings.find(({ id }) => id === wordingId) ?? wordings[0];
  const week = weeks.find(([id]) => id === weekId) ?? weeks[0];
  // Two options follow the locale by default: the first day of the week and the weekend.
  // Numbers fix them, `undefined` leaves them to the locale.
  const fixed = week[0] === 'monday';

  // The accessible name of the chart is one of the strings (`chartLabel`): read it from the DOM, as
  // a screen reader does. It changes in the frame after the prop does.
  useEffect(() => {
    const host = root.current;
    if (!host) return undefined;
    const observer = new MutationObserver(() => {
      setLabel(host.querySelector('.gantt__scroller')?.getAttribute('aria-label') ?? '');
    });
    observer.observe(host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-label'],
    });
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here it
    // takes what the selects and the status line leave, and never less than 360px.
    <div ref={root} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div role="toolbar">
        <label>
          Locale{' '}
          <select value={locale} onChange={(event) => setLocale(event.target.value)}>
            {locales.map(([tag, name]) => (
              <option key={tag} value={tag}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Week{' '}
          <select value={weekId} onChange={(event) => setWeekId(event.target.value)}>
            {weeks.map(([id, text]) => (
              <option key={id} value={id}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label>
          Strings{' '}
          <select value={wordingId} onChange={(event) => setWordingId(event.target.value)}>
            {wordings.map(({ id, label: text }) => (
              <option key={id} value={id}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label>
          View{' '}
          <select value={viewMode} onChange={(event) => setViewMode(event.target.value)}>
            {VIEW_MODES.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Gantt
        style={{ flex: '1 0 360px', minHeight: 0 }}
        // In React `tasks`, `links` and `viewMode` are controlled props, and `defaultTasks` and
        // `defaultLinks` are where an uncontrolled chart starts (there is no `dataMode` prop).
        defaultTasks={tasks}
        defaultLinks={links}
        {...options}
        viewMode={viewMode}
        // Dates and numbers: the header, and the dates and numbers of the tooltip.
        locale={locale}
        weekStartsOn={fixed ? 1 : undefined}
        calendar={{ weekends: fixed ? [0, 6] : undefined }}
        // What the chart says. A prop is merged key by key and one that goes away is reset, so
        // switching to a smaller set puts English back for the keys it leaves out.
        strings={wording.strings}
      />
      <p>
        locale: {locale} · week: {week[1]} · strings: {wording.label} · aria-label: “{label}”
      </p>
    </div>
  );
}
