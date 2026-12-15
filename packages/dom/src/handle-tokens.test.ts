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
      '--gantt-link-handle-gap': '4px',
      '--gantt-link-handle-size': '10px',
    };
    // A token the renderer reads is a token the README lists, and the other way round.
    expect(Object.keys(tokens).sort()).toEqual(Object.keys(HANDLE_TOKENS).sort());
    expect(readHandleTokens(rootWith(tokens))).toMatchObject({
      gripWidth: 5,
      gripGap: 3, // 2, and half of the 2 px line
      resizeHeight: 18,
      progressHeight: 12,
      progressOffset: 3,
      linkOffset: 19, // 3 + 5 + 1 + 4 + 1 + 5
      link: 5,
    });
  });

  it('FR-THEME-7: the two spaces are equal to the eye, whatever the lines and the sizes', () => {
    /** The space between what is painted: the bar and the mark, the mark and the link handle. */
    const spaces = (tokens: Readonly<Record<string, string>>, bar: number, line: number) => {
      const read = readHandleTokens(rootWith(tokens));
      const { gripWidth, link } = { ...INTERACTION_DEFAULTS.handles, ...read } as Record<
        'gripWidth' | 'link',
        number
      >;
      const { gripGap = INTERACTION_DEFAULTS.handles.gripGap } = read;
      const { linkOffset = INTERACTION_DEFAULTS.handles.linkOffset } = read;
      return [gripGap - bar / 2 - line / 2, linkOffset - link - gripGap - gripWidth - line];
    };
    const lines = { '--gantt-border-width': '1px', '--gantt-bar-selected-width': '2px' };
    expect(spaces({}, 0, 2)).toEqual([2, 2]);
    expect(spaces(lines, 1, 2)).toEqual([2, 2]);
    expect(
      spaces(
        {
          ...lines,
          '--gantt-bar-hover-width': '3px',
          '--gantt-handle-width': '4px',
          '--gantt-link-handle-width': '4px',
          '--gantt-handle-size': '6px',
          '--gantt-link-handle-size': '8px',
          '--gantt-handle-gap': '5px',
        },
        3,
        4,
      ),
    ).toEqual([5, 5]);
    // The second one can be its own.
    expect(
      spaces({ ...lines, '--gantt-handle-gap': '3px', '--gantt-link-handle-gap': '0' }, 1, 2),
    ).toEqual([3, 0]);
  });

  it('FR-THEME-7: each token alone changes its own size and what the pointer finds', () => {
    for (const name of Object.keys(HANDLE_TOKENS)) {
      const alone = readHandleTokens(rootWith({ [name]: '9px' }));
      expect(Object.keys(alone).length, name).toBeGreaterThan(0);
    }
    // A wider mark widens the zone the pointer finds: from the bar to the link handle.
    const wide = readHandleTokens(rootWith({ '--gantt-handle-size': '8px' }));
    expect(wide.resize).toBe(15);
    expect(wide.resize).toBe(wide.linkOffset! - INTERACTION_DEFAULTS.handles.link);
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
        '--gantt-link-handle-gap': '2rem',
        '--gantt-resize-handle-height': '50%',
      }),
    );
    // The space of the unread token is that of the one it falls back to.
    expect(odd).toMatchObject({ gripGap: 3, linkOffset: 16 });
    expect(odd).not.toHaveProperty('gripWidth');
    expect(odd).not.toHaveProperty('resizeHeight');
  });

  it('FR-THEME-7: what the README says applies while a token is unset is what the core uses', () => {
    const defaults = INTERACTION_DEFAULTS.handles;
    expect(HANDLE_TOKENS).toMatchObject({
      '--gantt-handle-size': `${String(defaults.gripWidth)}px`,
      '--gantt-handle-gap': `${String(defaults.gripGap - defaults.gripLine / 2)}px`,
      '--gantt-progress-handle-height': `${String(defaults.progressHeight)}px`,
      '--gantt-link-handle-size': `${String(defaults.link * 2)}px`,
    });
    expect(defaults.resizeHeight).toBe(0);
  });
});
