import '@ganttlane/dom/styles.css';
import './styles.css';
// One file per theme: an application takes the one it wants.
import './planner.css';
import './native.css';
// The two faces Signal asks for, from Fontsource (OFL-1.1): take them together with `signal.css`.
import '@fontsource/unbounded/900.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import './signal.css';

import { createGantt, type ThemeOption } from '@ganttlane/dom';
import { createTaskList } from '@ganttlane/dom/task-list';

import { links, tasks } from './data';
import { columns, LIST_WIDTH, options, themes } from './options';

const MODES: readonly ThemeOption[] = ['auto', 'light', 'dark'];

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  // A column as tall as the page's box: the row of the list and the chart takes what is left
  // (`.plan` in `styles.css`).
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  // The element around the list and the chart. The theme is its class, `theme-<id>`, which the
  // theme's stylesheet selects on: `.theme-signal :is(.gantt, .gantt-scope)`.
  const plan = document.createElement('div');
  plan.className = 'plan theme-default';
  const side = document.createElement('div');
  const chart = document.createElement('div');
  chart.className = 'plan__chart';
  plan.append(side, chart);
  const status = document.createElement('p');
  root.append(toolbar, plan, status);
  container.append(root);

  // The sizes of the first theme of the select, `default`.
  const gantt = createGantt(chart, { tasks, links, ...options, layout: themes[0].layout });
  const list = createTaskList(side, gantt, { columns, width: LIST_WIDTH });

  const controller = new AbortController();
  const addSelect = (
    label: string,
    choices: readonly (readonly [value: string, text: string])[],
    onChange: (value: string) => void,
  ): HTMLSelectElement => {
    const wrapper = document.createElement('label');
    wrapper.append(`${label} `);
    const select = document.createElement('select');
    for (const [value, text] of choices) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      select.append(option);
    }
    select.addEventListener('change', () => onChange(select.value), { signal: controller.signal });
    wrapper.append(select);
    toolbar.append(wrapper);
    return select;
  };

  let mode: ThemeOption = options.theme;
  let note: string = themes[0].note;

  addSelect(
    'Style',
    themes.map(({ id, label }) => [id, label]),
    (value) => {
      const theme = themes.find(({ id }) => id === value);
      if (!theme) return;
      // The look is CSS: a class on the element around the chart. The density has a second half
      // that is not a token, the size of rows and bars, which is the `layout` option.
      plan.className = `plan theme-${theme.id}`;
      gantt.setOptions({ layout: theme.layout });
      note = theme.note;
      show();
    },
  );
  const modeSelect = addSelect(
    'Theme',
    MODES.map((id) => [id, id]),
    (value) => {
      const next = MODES.find((id) => id === value);
      if (!next) return;
      mode = next;
      gantt.setOptions({ theme: mode });
      show();
    },
  );
  const show = (): void => {
    modeSelect.value = mode;
    status.textContent = `data-theme="${mode}" · ${note}`;
  };

  // The `theme` option is the `data-theme` attribute of the chart's root, `div.gantt`. A page may
  // set the attribute itself (this site does, to keep every chart in its own theme): hand it back
  // to the chart as its option, so that the task list follows it too.
  const chartRoot = chart.querySelector('.gantt');
  const observer = new MutationObserver(() => {
    const attribute = chartRoot?.getAttribute('data-theme');
    const next = MODES.find((id) => id === attribute);
    if (!next || next === mode) return;
    mode = next;
    gantt.setOptions({ theme: mode });
    show();
  });
  if (chartRoot) observer.observe(chartRoot, { attributes: true, attributeFilter: ['data-theme'] });
  show();

  return () => {
    controller.abort();
    observer.disconnect();
    list.destroy();
    gantt.destroy();
    root.remove();
  };
}
