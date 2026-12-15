import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { themes } from './theming/options';

/**
 * The themes of `examples/theming`, read as text: what they are made of. How they look in a
 * browser is `e2e/site/theming.spec.ts`.
 */
const read = (path: string): string =>
  readFileSync(`${import.meta.dirname}/${path}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Every custom property the library's stylesheet declares or reads, or its renderer reads. */
const TOKENS = new Set(
  [read('../packages/dom/src/styles.css'), read('../packages/dom/src/handle-tokens.ts')].flatMap(
    (text) => text.match(/--gantt-[a-z0-9-]+/g) ?? [],
  ),
);

interface Rule {
  readonly selector: string;
  readonly declarations: ReadonlyMap<string, string>;
}

/** The rules of a theme's stylesheet, those inside its media query too. */
const rulesOf = (css: string): Rule[] =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector = '', body = '']) => ({
    selector: selector.trim().replace(/\s+/g, ' '),
    declarations: new Map(
      body
        .split(';')
        .map((declaration) => declaration.trim())
        .filter((declaration) => declaration !== '')
        .map((declaration) => {
          const colon = declaration.indexOf(':');
          return [declaration.slice(0, colon), declaration.slice(colon + 1).trim()] as const;
        }),
    ),
  }));

/** The prefix of the variables of each theme, its own besides the tokens. */
const PREFIX = { planner: '--pl-', native: '--nv-', signal: '--sg-' } as const;

const names = themes.flatMap(({ id }) => (id === 'default' ? [] : [id]));

describe('FR-THEME-8: the example themes', () => {
  it('FR-THEME-8: there are three, and they differ in type, shape and density', () => {
    expect(names).toEqual(['planner', 'native', 'signal']);

    const value = (name: (typeof names)[number], token: string): string | undefined =>
      rulesOf(read(`theming/${name}.css`))[0]?.declarations.get(token);
    const differ = (...tokens: readonly string[]): void => {
      const looks = names.map((name) => tokens.map((token) => value(name, token)).join(' '));
      expect(new Set(looks).size, tokens.join(', ')).toBe(names.length);
    };
    differ('--gantt-font-family');
    // Two of them are square, and tell apart by how heavy their outline is.
    differ('--gantt-bar-radius', '--gantt-bar-border-width');
    expect(new Set(themes.map(({ layout }) => layout.rowHeight)).size).toBe(themes.length);
  });

  describe.each(names)('%s', (name) => {
    const rules = rulesOf(read(`theming/${name}.css`));
    const root = `.theme-${name} :is(.gantt, .gantt-scope)`;
    const [light, dark, auto] = rules;
    const own = (property: string): boolean => property.startsWith(PREFIX[name]);

    it('FR-THEME-8: is made of tokens and of variables of its own, nothing else', () => {
      expect(rules.map(({ selector }) => selector)).toEqual([
        root,
        `${root}[data-theme='dark']`,
        `${root}[data-theme='auto']`,
      ]);
      const other = [...(light?.declarations.keys() ?? [])].filter(
        (property) => !own(property) && !TOKENS.has(property),
      );
      expect(other).toEqual([]);
    });

    it('FR-THEME-8: says what it looks like in dark, and in auto the same', () => {
      const inDark = dark?.declarations ?? new Map<string, string>();
      expect([...(auto?.declarations ?? [])]).toEqual([...inDark]);
      expect(inDark.size).toBeGreaterThan(0);
      // Dark gives the theme's own variables new values: the tokens are derived from them once.
      for (const property of inDark.keys()) {
        expect(own(property), property).toBe(true);
        expect(light?.declarations.has(property), property).toBe(true);
      }
      const background = `${PREFIX[name]}bg`;
      expect(inDark.get(background)).not.toBe(light?.declarations.get(background));
    });
  });
});
