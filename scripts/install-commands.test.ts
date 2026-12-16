/**
 * The install commands of the documentation of an older major version
 * (`apps/site/src/lib/install-commands.ts`): what is pinned, and what stops the build.
 */
import { describe, expect, it } from 'vitest';

import {
  pinInstalls,
  unpinnedCommands,
  versionRange,
} from '../apps/site/src/lib/install-commands.ts';

/** Ranges the tests pin to, whatever the version of the packages is. */
const MAJOR = '1';
const MINOR = '0.10';

describe('the range of a version', () => {
  it.each([
    ['0.4.1', '0.4'],
    ['0.10.0', '0.10'],
    ['1.0.0', '1'],
    ['1.4.2', '1'],
    ['12.0.3', '12'],
  ])('of %s is %s', (version, range) => {
    expect(versionRange(version)).toBe(range);
  });
});

describe('the pinning of the install commands', () => {
  it.each([
    ['pnpm add @ganttlane/dom', `pnpm add @ganttlane/dom@${MAJOR}`],
    ['npm install @ganttlane/core', `npm install @ganttlane/core@${MAJOR}`],
    ['npm i -D @ganttlane/dom', `npm i -D @ganttlane/dom@${MAJOR}`],
    [
      'yarn add @ganttlane/react react react-dom',
      `yarn add @ganttlane/react@${MAJOR} react react-dom`,
    ],
    [
      'bun add @ganttlane/dom @ganttlane/core',
      `bun add @ganttlane/dom@${MAJOR} @ganttlane/core@${MAJOR}`,
    ],
    [
      'pnpm add @ganttlane/dom   # vanilla; brings @ganttlane/core',
      `pnpm add @ganttlane/dom@${MAJOR}   # vanilla; brings @ganttlane/core`,
    ],
    ['Run pnpm add @ganttlane/dom.', `Run pnpm add @ganttlane/dom@${MAJOR}.`],
    // A package the library does not have yet.
    ['pnpm add @ganttlane/vue vue', `pnpm add @ganttlane/vue@${MAJOR} vue`],
  ])('writes the major version into "%s"', (command, pinned) => {
    expect(pinInstalls(command, MAJOR)).toBe(pinned);
    // A second time changes nothing.
    expect(pinInstalls(pinned, '1')).toBe(pinned);
  });

  it.each([
    "import { createGantt } from '@ganttlane/dom';",
    "import '@ganttlane/dom/styles.css';",
    'The chart is `@ganttlane/dom`; `npm install` brings `@ganttlane/core` with it.',
    '"@ganttlane/dom": "^1.0.0"',
    'pnpm add -D tailwindcss @tailwindcss/vite',
    `pnpm add @ganttlane/dom@${MAJOR}.4.2`,
  ])('leaves "%s" as it is', (text) => {
    expect(pinInstalls(text, MAJOR)).toBe(text);
  });
});

describe('the commands without a version that stop the build of an archive', () => {
  const found = (html: string): number => unpinnedCommands(html).length;

  it('are found in highlighted code, split into elements', () => {
    expect(
      unpinnedCommands(
        '<div class="ec-line"><span>pnpm</span><span> add </span><span>@ganttlane/dom</span></div>',
      ),
    ).toEqual(['pnpm add @ganttlane/dom']);
  });

  it('are found in what a copy button copies, line by line', () => {
    expect(found('<button data-code="# first\u007fyarn add @ganttlane/core"></button>')).toBe(1);
  });

  it('are found in a sentence and in a table', () => {
    expect(found('<p>Run <code>npm i</code> <code>@ganttlane/react</code>.</p>')).toBe(1);
    expect(found('<td><code>bun add &#x27;@ganttlane/dom&#x27;</code></td>')).toBe(1);
  });

  it.each([
    'npx @ganttlane/core',
    'bunx @ganttlane/core',
    'pnpm dlx @ganttlane/core',
    'pnpm --filter web add @ganttlane/dom',
    'npm update @ganttlane/dom',
    'pnpm add @ganttlane/dom@latest',
    'pnpm add @ganttlane/vue',
  ])('include "%s", which the pinning does not rewrite to a version', (command) => {
    expect(found(`<p>${command}</p>`)).toBe(1);
  });

  it('are found on the line that continues a command', () => {
    expect(found('<button data-code="pnpm add react \\\u007f  @ganttlane/dom"></button>')).toBe(1);
  });

  it.each([
    `<p>pnpm add @ganttlane/dom@${MAJOR} # brings @ganttlane/core</p>`,
    `<p>npm install @ganttlane/react@${MINOR} react react-dom</p>`,
    '<li>npm install</li><li>@ganttlane/core is the engine.</li>',
    "<p><code>import '@ganttlane/dom/styles.css';</code></p>",
    `<button data-code="<script src=&#x22;a.js&#x22;></script>\u007fpnpm add @ganttlane/dom@${MAJOR}">`,
    '<script>const hint = "pnpm add @ganttlane/dom";</script>',
  ])('are not "%s"', (html) => {
    expect(found(html)).toBe(0);
  });

  it('are found after a copy button whose code has tags of its own', () => {
    expect(
      found(
        '<button data-code="<script>"></button><p>pnpm add @ganttlane/dom</p><script></script>',
      ),
    ).toBe(1);
  });
});
