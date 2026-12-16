/**
 * Builds the site GitHub Pages serves (`.github/workflows/pages.yml`): the current documentation
 * at the root, and beside it, under `v<major>/`, the documentation of the last release of every
 * older major version, as that release built it.
 *
 * An archive is never built again: `release.yml` attaches it to the GitHub release of
 * `@ganttlane/core` (`ganttlane-docs-v<major>.tar.gz`), and this script downloads it with `gh`,
 * unchanged. So the live examples of an old version run the code of that version. Every major from
 * {@link FIRST_MAJOR} to the one before the current must have its archive: a missing release or
 * asset stops the deploy, rather than take a version away from the site. While the current major is
 * the first there is none, and nothing is asked of GitHub.
 *
 *   node scripts/compose-site.ts                # apps/site/dist, as pages.yml uploads it
 *
 * The rest is for the tests (`e2e/site/versions-fixture.ts`), where no newer major exists yet:
 *
 *   --out <folder>              build there instead of apps/site/dist
 *   --releases <folder>         releases from `<folder>/<version>/<asset>` instead of from GitHub
 *   --first-major <n>           the first major that has an archive on the site
 *   --current-version <x.y.z>   the version the list gives the current site
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

import { archivePath, type DocsVersion, majorOf, ROOT } from '../apps/site/src/lib/versions.ts';
import { spawnCommandSync } from './spawn-command.mjs';

/** The oldest major version the site keeps: the documentation of `0.x` is not shown. */
export const FIRST_MAJOR = 1;

const REPOSITORY = 'ganttlane/ganttlane';
const TAG = /^@ganttlane\/core@((\d+)\.(\d+)\.(\d+))$/;
const rootDir = resolve(import.meta.dirname, '..');

/** The file of a release that holds the documentation of its major version. */
export const assetName = (major: number): string => `ganttlane-docs-v${major}.tar.gz`;

export interface Release {
  tag: string;
  draft: boolean;
  prerelease: boolean;
}

export interface ReleaseSource {
  list: () => Release[];
  /** Puts the asset of a release into `folder` and returns its path. */
  download: (tag: string, asset: string, folder: string) => string;
}

export interface Chosen {
  major: number;
  version: string;
  tag: string;
}

/** The majors that have an archive on the site, the newer first. */
export function olderMajors(first: number, current: number): number[] {
  return Array.from({ length: Math.max(0, current - first) }, (_, index) => current - 1 - index);
}

/**
 * The latest release of `@ganttlane/core` in each of the majors, by semantic version. Drafts and
 * prereleases are not releases of a version.
 *
 * @throws When a major has no release.
 */
export function chooseReleases(releases: readonly Release[], majors: readonly number[]): Chosen[] {
  return majors.map((major) => {
    const latest = releases
      .flatMap(({ tag, draft, prerelease }) => {
        const match = TAG.exec(tag);
        if (draft || prerelease || match === null || Number(match[2]) !== major) return [];
        return [{ tag, version: match[1] ?? '', minor: Number(match[3]), patch: Number(match[4]) }];
      })
      .sort((a, b) => b.minor - a.minor || b.patch - a.patch)[0];
    if (latest === undefined) {
      throw new Error(`No release of @ganttlane/core ${major}.x: its documentation is missing.`);
    }
    return { major, version: latest.version, tag: latest.tag };
  });
}

/** The entry names of a tar listing that would not stay in the folder they are unpacked into. */
export function unsafeNames(names: readonly string[]): string[] {
  return names.filter((name) => name.startsWith('/') || name.split(/[/\\]/).includes('..'));
}

function run(command: string, args: string[]): string {
  const result = spawnCommandSync(command, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error !== undefined) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${String(result.stderr).trim()}`);
  }
  return String(result.stdout);
}

/**
 * Unpacks an archive of the documentation into `folder`, after checking all of it: nothing but
 * files and folders (a link could lead a later entry outside), and every path inside.
 */
export function unpack(file: string, folder: string): void {
  const lines = (text: string): string[] => text.split('\n').filter((line) => line !== '');
  const outside = unsafeNames(lines(run('tar', ['-tzf', file])));
  if (outside.length > 0) {
    throw new Error(`${file}: paths outside its folder: ${outside.slice(0, 3).join(', ')}`);
  }
  // The first letter of a line of the long listing is the kind of the entry.
  const special = lines(run('tar', ['-tvzf', file])).filter((line) => !/^[-d]/.test(line));
  if (special.length > 0) {
    throw new Error(`${file}: more than files and folders: ${special.slice(0, 3).join(', ')}`);
  }
  mkdirSync(folder, { recursive: true });
  run('tar', ['-xzf', file, '-C', folder]);
}

/** The releases of the repository, read with `gh` (`GH_TOKEN` in a workflow). */
export function githubReleases(repository: string): ReleaseSource {
  return {
    list: () => {
      const json = run('gh', [
        'release',
        'list',
        '--repo',
        repository,
        // Three releases a version, one for each package.
        '--limit',
        '10000',
        '--json',
        'tagName,isDraft,isPrerelease',
      ]);
      return (
        JSON.parse(json) as { tagName: string; isDraft: boolean; isPrerelease: boolean }[]
      ).map(({ tagName, isDraft, isPrerelease }) => ({
        tag: tagName,
        draft: isDraft,
        prerelease: isPrerelease,
      }));
    },
    download: (tag, asset, folder) => {
      run('gh', [
        'release',
        'download',
        tag,
        '--repo',
        repository,
        '--pattern',
        asset,
        '--dir',
        folder,
      ]);
      return join(folder, asset);
    },
  };
}

/** Releases as folders, `<folder>/<version>/<asset>`: what the tests have in place of GitHub. */
export function folderReleases(folder: string): ReleaseSource {
  const prefix = '@ganttlane/core@';
  return {
    list: () =>
      readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => ({ tag: `${prefix}${name}`, draft: false, prerelease: false })),
    download: (tag, asset, into) => {
      const file = join(folder, tag.slice(prefix.length), asset);
      if (!existsSync(file)) throw new Error(`The release ${tag} has no asset ${asset}.`);
      const copy = join(into, asset);
      copyFileSync(file, copy);
      return copy;
    },
  };
}

export interface Composition {
  /** The folder of the built site. */
  out: string;
  source: ReleaseSource;
  firstMajor: number;
  currentVersion: string;
  /** Builds the current site into `out`, its switcher offering these versions. */
  build: (versions: DocsVersion[]) => void;
}

/**
 * Downloads the archives, builds the current site with the list of them, and puts each archive in
 * its folder. Every archive is at hand before the build starts.
 *
 * @returns The versions of the site.
 */
export function compose({
  out,
  source,
  firstMajor,
  currentVersion,
  build,
}: Composition): DocsVersion[] {
  const current = majorOf(currentVersion);
  const majors = olderMajors(firstMajor, current);
  const chosen = majors.length === 0 ? [] : chooseReleases(source.list(), majors);
  const temporary = mkdtempSync(join(tmpdir(), 'ganttlane-docs-'));
  try {
    const archives = chosen.map((release) => {
      const folder = join(temporary, `v${release.major}`);
      mkdirSync(folder);
      return {
        ...release,
        file: source.download(release.tag, assetName(release.major), folder),
      };
    });
    const versions: DocsVersion[] = [
      { major: current, version: currentVersion, path: ROOT },
      ...chosen.map(({ major, version }) => ({ major, version, path: archivePath(major) })),
    ];
    build(versions);
    for (const { major, tag, file } of archives) {
      const folder = join(out, `v${major}`);
      if (existsSync(folder)) throw new Error(`The current site has a v${major}/ of its own.`);
      unpack(file, folder);
      // A build of the current site under this name would have its links lead to the root.
      const start = join(folder, 'index.html');
      if (!existsSync(start) || !readFileSync(start, 'utf8').includes(`"${archivePath(major)}`)) {
        throw new Error(
          `${assetName(major)} of ${tag} is not an archive of ${archivePath(major)}.`,
        );
      }
    }
    return versions;
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

function buildSite(out: string, versions: DocsVersion[]): void {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    GANTTLANE_SITE_VERSIONS: JSON.stringify(versions),
  };
  delete env.GANTTLANE_SITE_ARCHIVE;
  const { status } = spawnCommandSync('pnpm', ['--filter', 'site', 'build', '--outDir', out], {
    cwd: rootDir,
    env,
    stdio: 'inherit',
  });
  if (status !== 0) throw new Error('The build of the site failed.');
}

function main(): void {
  const { values } = parseArgs({
    options: {
      out: { type: 'string' },
      releases: { type: 'string' },
      'first-major': { type: 'string' },
      'current-version': { type: 'string' },
    },
  });
  const manifest = join(rootDir, 'packages/core/package.json');
  const currentVersion =
    values['current-version'] ??
    (JSON.parse(readFileSync(manifest, 'utf8')) as { version: string }).version;
  const firstMajor = Number(values['first-major'] ?? FIRST_MAJOR);
  if (!/^\d+\.\d+\.\d+/.test(currentVersion) || !Number.isInteger(firstMajor)) {
    throw new Error(`Not a version and a major: ${currentVersion}, ${String(firstMajor)}.`);
  }
  const out = resolve(values.out ?? join(rootDir, 'apps/site/dist'));
  const versions = compose({
    out,
    source:
      values.releases === undefined
        ? githubReleases(process.env.GITHUB_REPOSITORY ?? REPOSITORY)
        : folderReleases(resolve(values.releases)),
    firstMajor,
    currentVersion,
    build: (list) => {
      buildSite(out, list);
    },
  });
  const listed = versions.map(({ version, path }) => `${version} at ${path}`).join(', ');
  process.stdout.write(`compose-site: ${listed}\n`);
}

if (process.argv[1] === import.meta.filename) main();
