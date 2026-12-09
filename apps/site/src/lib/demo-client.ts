import { isMode, type Mode, MODE_EVENT } from './demo-mode';
import { addExampleCss } from './example-css';
import { nameRegions } from './region-names';
import { syncSiteTheme } from './theme-sync';

/**
 * The client side of `<Demo>`: the Vanilla / React toggle, and the vanilla example, mounted in the
 * browser only. (The React example is the island `ReactDemo.tsx`, which listens to the same
 * toggle.) Every `vanilla.ts` of `examples/` is a module of its own that is loaded when its demo
 * needs it: `mount(container)` draws the chart and returns the clean-up.
 *
 * A page holds every example of a group, so a demo is mounted only once it comes near the window
 * (`NEAR`): then it is `data-live`, and stays mounted, with what the reader did to it, until the
 * page is left. The mode a visitor chooses applies to every demo of the page that has it, as the
 * file tabs do, and is the one the demos of the next page open in.
 */
type Mount = (container: HTMLElement) => () => void;
const vanilla = import.meta.glob<{ mount: Mount }>('../../../../examples/*/vanilla.ts');

const MODE_KEY = 'ganttlane:demo-mode';

/** How near the window a demo is mounted: within one window's height above or below it. */
const NEAR = '100% 0px';

function savedMode(): Mode | undefined {
  try {
    const value = localStorage.getItem(MODE_KEY);
    return isMode(value) ? value : undefined;
  } catch {
    return undefined; // storage may be blocked: the toggle works without it
  }
}

function saveMode(mode: Mode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // not remembered
  }
}

/** One demo of the page. */
interface Controller {
  /** The modes the example has: both, or the one of its only code. */
  readonly modes: readonly Mode[];
  /** Shows the example in `mode`, mounting it if the demo is live. */
  show(mode: Mode): void;
  /** Mounts the demo, in the mode it shows. */
  wake(): void;
}

/** The demos of the page, by their root element. */
const demos = new Map<Element, Controller>();

/** Shows every demo of the page that has `mode` in it, and keeps it for the next page. */
function choose(mode: Mode): void {
  saveMode(mode);
  for (const controller of demos.values()) {
    if (controller.modes.includes(mode)) controller.show(mode);
  }
}

function setUp(demo: HTMLElement): Controller {
  const slug = demo.dataset.slug ?? '';
  const title = demo.dataset.title ?? slug;
  const pane = demo.querySelector<HTMLElement>('[data-pane="vanilla"]');
  const buttons = [...demo.querySelectorAll<HTMLButtonElement>('[data-mode-button]')];
  const modes = [...demo.querySelectorAll<HTMLElement>('[data-pane]')]
    .map((element) => element.dataset.pane)
    .filter(isMode);

  let live = false;
  let cleanUp: (() => void) | undefined;
  let stopTheme: (() => void) | undefined;
  let removeCss: (() => void) | undefined;
  let generation = 0;

  const stopVanilla = (): void => {
    generation++;
    stopTheme?.();
    cleanUp?.();
    removeCss?.();
    cleanUp = stopTheme = removeCss = undefined;
  };

  const startVanilla = async (): Promise<void> => {
    if (cleanUp !== undefined) return;
    const mine = ++generation;
    const load = vanilla[`../../../../examples/${slug}/vanilla.ts`];
    if (!pane || !load) return;
    const [module, css] = await Promise.allSettled([load(), addExampleCss(slug, 'vanilla')]);
    // The mode may have changed while the module was loading; or it did not load (the network),
    // and the demo tries again the next time it is shown in this mode.
    if (module.status === 'rejected' || css.status === 'rejected' || mine !== generation) {
      if (css.status === 'fulfilled') css.value();
      for (const result of [module, css]) {
        if (result.status === 'rejected') console.error(result.reason);
      }
      return;
    }
    removeCss = css.value;
    stopTheme = syncSiteTheme(pane);
    cleanUp = module.value.mount(pane);
  };

  const show = (mode: Mode): void => {
    demo.dataset.mode = mode;
    for (const element of demo.querySelectorAll<HTMLElement>('[data-pane]')) {
      element.hidden = element.dataset.pane !== mode;
    }
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.modeButton === mode));
    }
    if (live && mode === 'vanilla') void startVanilla();
    else stopVanilla();
    demo.dispatchEvent(new CustomEvent<Mode>(MODE_EVENT, { detail: mode }));
  };

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const mode = button.dataset.modeButton;
      if (!isMode(mode) || mode === demo.dataset.mode) return;
      choose(mode);
    });
  }

  // The charts and the files of each example are regions of names of its own.
  nameRegions(demo.closest<HTMLElement>('section.example') ?? demo, title);

  // The one the visitor chose last time, when this example has it.
  const remembered = savedMode();
  const first = remembered && modes.includes(remembered) ? remembered : demo.dataset.mode;
  if (isMode(first)) show(first);

  return {
    modes,
    show,
    wake: () => {
      if (live) return;
      live = true;
      demo.toggleAttribute('data-live', true);
      if (isMode(demo.dataset.mode)) show(demo.dataset.mode);
    },
  };
}

const near = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      near.unobserve(entry.target);
      demos.get(entry.target)?.wake();
    }
  },
  { rootMargin: NEAR },
);

for (const demo of document.querySelectorAll<HTMLElement>('[data-demo]')) {
  demos.set(demo, setUp(demo));
  near.observe(demo);
}
