import '@ganttlane/dom/styles.css';
import './styles.css';

import { type BarRenderer, createGantt, type HeaderCellRenderer } from '@ganttlane/dom';

import { links, type Meta, tasks, tradesBetween } from './data';
import { options } from './options';

/** An element with a class and, if given, a text: data goes in as text, never as HTML. */
function element(tag: string, className: string, text = ''): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

// The week cells get the number of trades on site; the months keep the chart's own label.
const renderHeaderCell: HeaderCellRenderer = ({ unit, start, end, label }) => {
  const trades = unit === 'week' ? tradesBetween(start, end) : 0;
  if (trades === 0) return null;
  const cell = element('span', 'trade-week', label);
  cell.append(
    element('span', 'trade-week__count', trades === 1 ? '1 trade' : `${String(trades)} trades`),
  );
  return cell;
};

export function mount(container: HTMLElement): () => void {
  const root = document.createElement('div');
  const toolbar = document.createElement('div');
  toolbar.setAttribute('role', 'toolbar');
  const chart = document.createElement('div');
  // The chart fills its container and scrolls inside it, so the container needs a height. Here it
  // takes what the toolbar leaves of the page's box, and never less than 390px.
  root.style.cssText = 'display: flex; flex-direction: column; height: 100%';
  chart.style.cssText = 'flex: 1 0 390px; min-height: 0';
  root.append(toolbar, chart);
  container.append(root);

  // Called for a bar that enters the window, and again when its task, its progress, `isSelected` or
  // `isDragging` changes. Not while it is resized: the size is the stylesheet's business.
  const renderBar: BarRenderer<Meta> = ({ id, name, task, progress }) => {
    if (task.data === undefined) return null; // the milestone: the chart's own diamond
    const { trade } = task.data;
    const bar = element('div', 'trade-bar');
    bar.dataset.trade = trade;
    bar.style.setProperty('--done', `${String(progress)}%`);

    const body = element('div', 'trade-bar__body');
    const text = element('div', 'trade-bar__text');
    text.append(
      element('span', 'trade-bar__name', name),
      element('span', 'trade-bar__trade', `${trade}, ${String(Math.round(progress))}%`),
    );
    body.append(text);
    if (progress < 100) {
      // A control keeps its own press: the bar is neither dragged nor selected by it. The listener
      // goes with the node, which the chart drops when the bar leaves the window.
      const button = element('button', '', 'Done');
      button.setAttribute('type', 'button');
      button.setAttribute('aria-label', `Mark ${name} as done`);
      button.addEventListener('click', () => {
        void gantt.updateTask(id, { progress: 100 });
      });
      body.append(button);
    }
    bar.append(body, element('div', 'trade-bar__done'));
    return bar;
  };

  const gantt = createGantt<Meta>(chart, {
    tasks,
    links,
    ...options,
    display: { ...options.display, renderBar, renderHeaderCell },
  });

  const controller = new AbortController();
  const addSwitch = (label: string, onChange: (on: boolean) => void): void => {
    const wrapper = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = true;
    input.addEventListener(
      'change',
      () => {
        onChange(input.checked);
      },
      { signal: controller.signal },
    );
    wrapper.append(input, ` ${label}`);
    toolbar.append(wrapper);
  };
  // `display` is merged field by field, and `undefined` puts the chart's own back.
  addSwitch('Custom bars', (on) => {
    gantt.setOptions({ display: { renderBar: on ? renderBar : undefined } });
  });
  addSwitch('Custom header', (on) => {
    gantt.setOptions({ display: { renderHeaderCell: on ? renderHeaderCell : undefined } });
  });

  return () => {
    controller.abort();
    gantt.destroy();
    root.remove();
  };
}
