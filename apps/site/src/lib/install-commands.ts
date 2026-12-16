/**
 * The install commands of the library in the documentation of an older major version: they name it
 * (`pnpm add @ganttlane/dom@<major>`), since without a version a package manager installs the newest one.
 * No import here: `ec.config.mjs` loads this file with Node as it is.
 */

/**
 * The part of a version that a range follows: `0.4` while the packages are `0.x`, where a minor
 * version may break, and the major version, `1`, from 1.0. On the CDNs (`Cdn.astro`) and in the
 * install commands of an archive.
 */
export function versionRange(version: string): string {
  const [major = '0', minor = '0'] = version.split('.');
  return major === '0' ? `${major}.${minor}` : major;
}

/** A command of a package manager that installs, and the words after it, up to a comment. */
const COMMAND = /\b(?:pnpm|npm|yarn|bun)(?: +-[\w-]+)* +(?:add|install|i)(?: +[\w@./:=-]+)+/g;
/** A package of the library named without a version: any of the scope, not a file of one. */
const UNPINNED = /@ganttlane\/[\w-]+(?![\w@/-]|\.\w)/g;

/** The text with the packages of the library in its install commands pinned to a range. */
export function pinInstalls(text: string, range: string): string {
  return text.replace(COMMAND, (command) => command.replace(UNPINNED, `$&@${range}`));
}

/**
 * A wider net than {@link pinInstalls}: the commands it does not rewrite too, so that one written
 * in a new way, or outside a code block, stops the build instead of passing.
 */
const ANY_COMMAND =
  /\b(?:npx|bunx|(?:pnpm|npm|yarn|bun)(?: +(?:--filter|--dir|--prefix|--cwd|-C|-F) +\S+| +-[\w=./-]+| +global)* +(?:add|install|i|update|up|upgrade|create|dlx|exec|x))(?: +["']?[\w@./:=^~-]+["']?)+/g;
/** A package of the library without a version number: `@latest` is none either. */
const NO_VERSION = /@ganttlane\/[\w-]+(?![\w/-]|\.\w|@[\^~]?\d)/;

/** A tag, whose quoted values may hold `>`. */
const TAG = /<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>/g;
/** Where a line of the text ends. */
const LINE_END = /<br\b[^>]*>|<\/(?:div|p|li|pre|td|th|tr|dt|dd|h[1-6])>/g;

const decode = (text: string): string =>
  text
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

/**
 * The install commands of a built page that name a package of the library without a version: in
 * what a reader sees, and in what the copy buttons copy.
 */
export function unpinnedCommands(html: string): string[] {
  const copied = [...html.matchAll(/ data-code="([^"]*)"/g)].map(([, code = '']) =>
    decode(code).replaceAll('\u007f', '\n'),
  );
  // The attributes go first: the code in them has tags of its own.
  const seen = decode(
    html
      .replace(/ data-code="[^"]*"/g, '')
      .replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, '')
      .replace(LINE_END, '$&\n')
      .replace(TAG, ''),
  );
  // A command goes on after a backslash at the end of a line.
  return [seen, ...copied].flatMap((text) =>
    (text.replace(/\\\n\s*/g, ' ').match(ANY_COMMAND) ?? []).filter((command) =>
      NO_VERSION.test(command),
    ),
  );
}

/**
 * The plugin of Expressive Code that pins them in every code block: of the pages, of the READMEs of
 * the examples and of the `<Code>` component, before it is highlighted, so what the copy button
 * copies has the version too.
 */
export function pinInstallsPlugin(range: string) {
  return {
    name: 'Pin install commands',
    hooks: {
      preprocessCode: ({
        codeBlock,
      }: {
        codeBlock: {
          getLines(): readonly {
            text: string;
            editText(start: number, end: number, text: string): string;
          }[];
        };
      }) => {
        for (const line of codeBlock.getLines()) {
          const pinned = pinInstalls(line.text, range);
          if (pinned !== line.text) line.editText(0, line.text.length, pinned);
        }
      },
    },
  };
}
