import { INTERACTION_DEFAULTS } from '@ganttlane/core';
import { afterEach, describe, expect, it } from 'vitest';

import { HANDLE_TOKENS, readHandleTokens } from './handle-tokens';

const roots: HTMLElement[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) root.remove();
});

/** A chart root with the tokens set the way a theme does: as custom properties. */
function rootWith(tokens: Readonly<Record<string, string>> = {}): HTMLElement {
  const root = document.createElement('div');
  for (const [name, value] of Object.entries(tokens)) root.style.setProperty(name, value);
  document.body.append(root);
  roots.push(root);
  return root;
}

describe('readHandleTokens (FR-EDIT-1, FR-THEME-7)', () => {
  it('FR-THEME-7: a theme that sets nothing gives nothing: the defaults of the core stay', () => {
    expect(readHandleTokens(rootWith())).toEqual({});
  });

  it('FR-THEME-7: every handle token is read, each into the size it names', () => {
    const tokens = {
      '--gantt-handle-size': '5px',
      '--gantt-handle-gap': '2px',
      '--gantt-resize-handle-height': '18px',
      '--gantt-progress-handle-height': '12px',
      '--gantt-progress-handle-offset': '3px',
      '--gantt-link-handle-offset': '20px',
      '--gantt-link-handle-size': '10px',
    };
    // A token the renderer reads is a token the README lists, and the other way round.
    expect(Object.keys(tokens).sort()).toEqual(Object.keys(HANDLE_TOKENS).sort());
    expect(readHandleTokens(rootWith(tokens))).toMatchObject({
      gripWidth: 5,
      gripGap: 2,
      resizeHeight: 18,
      progressHeight: 12,
      progressOffset: 3,
      linkOffset: 20,
      link: 5,
    });
  });

  it('FR-THEME-7: each token alone changes its own size and what the pointer finds', () => {
    for (const name of Object.keys(HANDLE_TOKENS)) {
      const alone = readHandleTokens(rootWith({ [name]: '9px' }));
      expect(Object.keys(alone).length, name).toBeGreaterThan(0);
    }
    // A wider mark widens the zone the pointer finds: from the bar to the link handle.
    expect(readHandleTokens(rootWith({ '--gantt-handle-size': '8px' })).resize).toBe(15);
    // A taller progress handle is a taller zone.
    expect(readHandleTokens(rootWith({ '--gantt-progress-handle-height': '24px' })).progress).toBe(
      12,
    );
  });

  it('FR-EDIT-1: the pointer always has 8 px to find a thin handle by', () => {
    const thin = readHandleTokens(
      rootWith({ '--gantt-handle-size': '1px', '--gantt-handle-gap': '0px' }),
    );
    expect(thin.resize).toBe(8);
    expect(readHandleTokens(rootWith({ '--gantt-progress-handle-height': '2px' })).progress).toBe(
      4,
    );
  });

  it('FR-THEME-7: a label font size says how tall the label is, the label token before the chart’s', () => {
    expect(readHandleTokens(rootWith({ '--gantt-font-size': '12px' })).labelHeight).toBe(15);
    expect(
      readHandleTokens(
        rootWith({ '--gantt-font-size': '12px', '--gantt-bar-label-font-size': '16px' }),
      ).labelHeight,
    ).toBe(20);
  });

  it('FR-THEME-7: a value that is not a length in px is ignored, a number alone is px', () => {
    const odd = readHandleTokens(
      rootWith({
        '--gantt-handle-size': 'wide',
        '--gantt-handle-gap': '2',
        '--gantt-link-handle-offset': '2rem',
      }),
    );
    expect(odd).toMatchObject({ gripGap: 2 });
    expect(odd).not.toHaveProperty('gripWidth');
    expect(odd).not.toHaveProperty('linkOffset');
  });

  it('FR-THEME-7: what the README says applies while a token is unset is what the core uses', () => {
    const defaults = INTERACTION_DEFAULTS.handles;
    expect(HANDLE_TOKENS).toMatchObject({
      '--gantt-handle-size': `${String(defaults.gripWidth)}px`,
      '--gantt-handle-gap': `${String(defaults.gripGap)}px`,
      '--gantt-progress-handle-height': `${String(defaults.progressHeight)}px`,
      '--gantt-link-handle-offset': `${String(defaults.linkOffset)}px`,
      '--gantt-link-handle-size': `${String(defaults.link * 2)}px`,
    });
    expect(defaults.resizeHeight).toBe(0);
  });
});
