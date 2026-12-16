import '@ganttlane/react/styles.css';

import type { DirectionOption } from '@ganttlane/react';
import { Gantt } from '@ganttlane/react';
import { useEffect, useRef, useState } from 'react';

import { links, tasks } from './data';
import { directions, locales, options } from './options';
import { ar } from './strings';

export default function Example() {
  const [locale, setLocale] = useState<string>(options.locale);
  const [direction, setDirection] = useState<DirectionOption>(options.direction);
  const root = useRef<HTMLDivElement>(null);
  const [written, setWritten] = useState<string>('none (left to right)');

  // What the chart does is the `dir` it writes on its root: `rtl`, or nothing for left to right.
  useEffect(() => {
    const host = root.current;
    if (!host) return undefined;
    const read = (): void => {
      setWritten(host.querySelector('.gantt')?.getAttribute('dir') ?? 'none (left to right)');
    };
    const observer = new MutationObserver(read);
    observer.observe(host, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['dir'],
    });
    read();
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    // The chart fills its container and scrolls inside it, so the container needs a height. Here it
    // takes what the selects and the status line leave of the page's box, and never less than 360px.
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
          Direction{' '}
          <select
            value={direction}
            onChange={(event) => setDirection(event.target.value as DirectionOption)}
          >
            {directions.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Gantt
        style={{ flex: '1 0 360px', minHeight: 0 }}
        defaultTasks={tasks}
        defaultLinks={links}
        {...options}
        locale={locale}
        // A prop is the way the chart runs: it turns over when the prop changes.
        direction={direction}
        // The words are the application's: the default ones for English, Arabic for the rest.
        strings={locale === 'en' ? undefined : ar}
      />
      <p>
        direction: {direction} · dir of the chart: {written}
      </p>
    </div>
  );
}
