import '@ganttlane/dom/styles.css';

import { createGantt } from '@ganttlane/dom';

import { links, tasks } from './data';
import { directions, locales, options } from './options';
import { ar } from './strings';

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the selects and the status line leave of the page's box, and never less than 360px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  const chart = document.createElement('div');
  chart.style.cssText = 'flex: 1 0 360px; min-height: 0'; // scrolls, not grows to every row
  const status = document.createElement('p');
  root.append(toolbar, chart, status);
  container.append(root);

  const gantt = createGantt(chart, { tasks, links, ...options, strings: ar });

  let direction: string = options.direction;
  const show = (): void => {
    // What the chart does is the `dir` it writes on its root: `rtl`, or nothing for left to right.
    const written = chart.querySelector('.gantt')?.getAttribute('dir');
    status.textContent = `direction: ${direction} · dir of the chart: ${written ?? 'none (left to right)'}`;
  };

  const controller = new AbortController();
  const addSelect = (
    label: string,
    choices: readonly (readonly [value: string, text: string])[],
    onChange: (value: string) => void,
    initial: string,
  ): void => {
    const wrapper = document.createElement('label');
    wrapper.append(`${label} `);
    const select = document.createElement('select');
    for (const [value, text] of choices) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      select.append(option);
    }
    select.value = initial;
    select.addEventListener('change', () => onChange(select.value), {
      signal: controller.signal,
    });
    wrapper.append(select);
    toolbar.append(wrapper);
  };

  addSelect(
    'Locale',
    locales,
    (tag) => {
      // Dates, numbers and the header follow the locale; with `direction: 'auto'` so does the
      // way the chart runs. The words are the application's: Arabic strings stay for English too,
      // so put the default ones back for it.
      gantt.setOptions({ locale: tag, strings: tag === 'en' ? undefined : ar });
      requestAnimationFrame(show);
    },
    options.locale,
  );
  addSelect(
    'Direction',
    directions,
    (value) => {
      direction = value;
      // The chart turns over and keeps the date at the start edge where it was.
      gantt.setOptions({ direction: value as 'auto' | 'rtl' | 'ltr' });
      requestAnimationFrame(show);
    },
    options.direction,
  );
  requestAnimationFrame(show);

  return () => {
    controller.abort();
    gantt.destroy();
    root.remove();
  };
}
