/**
 * The pure parts of composing the published site (`compose-site.ts`) and of the list of versions
 * it shares with the site (`apps/site/src/lib/versions.ts`). The composed site itself is checked in
 * a browser by `e2e/site/versions.spec.ts`.
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { siteVariant } from '../apps/site/src/lib/site-variant.ts';
import { archiveHref, parseVersions, versionChoices } from '../apps/site/src/lib/versions.ts';
import {
  assetName,
  chooseReleases,
  compose,
  folderReleases,
  olderMajors,
  type Release,
  unpack,
  unsafeNames,
} from './compose-site.ts';

const tagOf = (name: string, version: string): string => `@ganttlane/${name}@${version}`;

const release = (version: string, more: Partial<Release> = {}): Release => ({
  tag: tagOf('core', version),
  draft: false,
  prerelease: false,
  ...more,
});

describe('the releases of the archives', () => {
  it('has no older major while the current one is the first, or before it', () => {
    expect(olderMajors(1, 0)).toEqual([]);
    expect(olderMajors(1, 1)).toEqual([]);
    expect(olderMajors(1, 3)).toEqual([2, 1]);
  });

  it('takes the latest release of each major by semantic version', () => {
    const releases = [
      release('1.2.0'),
      release('1.10.0'),
      release('1.10.2'),
      release('1.9.9'),
      release('2.0.1'),
      release('2.0.0'),
    ];
    expect(chooseReleases(releases, [2, 1])).toEqual([
      { major: 2, version: '2.0.1', tag: tagOf('core', '2.0.1') },
      { major: 1, version: '1.10.2', tag: tagOf('core', '1.10.2') },
    ]);
  });

  it('passes over prereleases, drafts and the other packages', () => {
    const releases = [
      release('1.0.0'),
      release('1.1.0-next.0'),
      release('1.2.0', { prerelease: true }),
      release('1.3.0', { draft: true }),
      { tag: tagOf('dom', '1.4.0'), draft: false, prerelease: false },
    ];
    expect(chooseReleases(releases, [1])[0]?.version).toBe('1.0.0');
  });

  it('fails loudly when a major has no release', () => {
    expect(() => chooseReleases([release('2.0.0'), release('0.9.0')], [2, 1])).toThrow(
      'No release of @ganttlane/core 1.x',
    );
  });
});

describe('unpacking and composing', () => {
  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'compose-test-'));
  });
  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  /** An archive of the files of `name`, a folder made by `fill`. */
  function pack(name: string, fill: (root: string) => void): string {
    const root = join(folder, name);
    mkdirSync(root);
    fill(root);
    const file = join(folder, `${name}.tar.gz`);
    // macOS would add its `._` files of metadata.
    const env = { ...process.env, COPYFILE_DISABLE: '1' };
    execFileSync('tar', ['-czf', file, '-C', root, '.'], { env });
    return file;
  }

  /** A release folder of `version` with an archive whose start page holds `html`. */
  function releaseWith(version: string, html: string): void {
    const major = Number(version.split('.')[0]);
    const archive = pack(`site-${version}`, (root) => {
      writeFileSync(join(root, 'index.html'), html);
    });
    mkdirSync(join(folder, 'releases', version), { recursive: true });
    linkSync(archive, join(folder, 'releases', version, assetName(major)));
  }

  it('refuses a path outside its folder', () => {
    expect(
      unsafeNames(['./', './a/b.html', '/etc/passwd', '../x', 'a/../../x', 'a\\..\\x', 'a..b']),
    ).toEqual(['/etc/passwd', '../x', 'a/../../x', 'a\\..\\x']);
  });

  it('refuses an archive with a link in it, and unpacks nothing of it', () => {
    const symbolic = pack('symbolic', (root) => {
      symlinkSync(tmpdir(), join(root, 'out'));
    });
    const hard = pack('hard', (root) => {
      writeFileSync(join(root, 'a'), 'a');
      linkSync(join(root, 'a'), join(root, 'b'));
    });
    for (const file of [symbolic, hard]) {
      const into = join(folder, 'into');
      expect(() => {
        unpack(file, into);
      }).toThrow('more than files and folders');
      expect(existsSync(into)).toBe(false);
    }
  });

  it('with no older major asks for no release and lists the current version alone', () => {
    const list = vi.fn(() => []);
    const build = vi.fn();
    const versions = compose({
      out: join(folder, 'dist'),
      source: { list, download: vi.fn() },
      firstMajor: 1,
      currentVersion: '1.4.0',
      build,
    });
    expect(versions).toEqual([{ major: 1, version: '1.4.0', path: '/ganttlane/' }]);
    expect(build).toHaveBeenCalledWith(versions);
    expect(list).not.toHaveBeenCalled();
  });

  it('builds with the list, then puts each archive under its major', () => {
    releaseWith('1.4.2', '<a href="/ganttlane/v1/guides/">Guides</a>');
    const out = join(folder, 'dist');
    const versions = compose({
      out,
      source: folderReleases(join(folder, 'releases')),
      firstMajor: 1,
      currentVersion: '2.0.0',
      build: () => {
        mkdirSync(out);
      },
    });
    expect(versions).toEqual([
      { major: 2, version: '2.0.0', path: '/ganttlane/' },
      { major: 1, version: '1.4.2', path: '/ganttlane/v1/' },
    ]);
    expect(readdirSync(join(out, 'v1'))).toEqual(['index.html']);
  });

  it('fails before the build when the release of a major has no asset', () => {
    mkdirSync(join(folder, 'releases', '1.4.2'), { recursive: true });
    const build = vi.fn();
    expect(() =>
      compose({
        out: join(folder, 'dist'),
        source: folderReleases(join(folder, 'releases')),
        firstMajor: 1,
        currentVersion: '2.0.0',
        build,
      }),
    ).toThrow(`The release ${tagOf('core', '1.4.2')} has no asset ${assetName(1)}`);
    expect(build).not.toHaveBeenCalled();
  });

  it('refuses a build of another base as the archive of a major', () => {
    releaseWith('1.0.0', '<a href="/ganttlane/guides/">Guides</a>');
    const out = join(folder, 'dist');
    expect(() =>
      compose({
        out,
        source: folderReleases(join(folder, 'releases')),
        firstMajor: 1,
        currentVersion: '2.0.0',
        build: () => {
          mkdirSync(out);
        },
      }),
    ).toThrow('is not an archive of /ganttlane/v1/');
  });
});

describe('the list of versions', () => {
  const current = { major: 3, version: '3.0.0', path: '/ganttlane/' };
  const first = { major: 1, version: '1.4.2', path: '/ganttlane/v1/' };

  it('keeps the entries of the contract, with fields added or not', () => {
    expect(
      parseVersions([
        { ...current, date: '2029-01-01' },
        first,
        { major: '2', version: '2.0.0', path: '/ganttlane/v2/' },
        { major: 2, version: '2.0.0', path: 'https://example.com/ganttlane/' },
        { major: 2, version: '2.0.0', path: '//example.com/' },
        null,
      ]),
    ).toEqual([current, first]);
    expect(parseVersions({ versions: [] })).toEqual([]);
  });

  it('offers the current documentation first, then the newer before the older', () => {
    const second = { major: 2, version: '2.1.0', path: '/ganttlane/v2/' };
    expect(versionChoices([first, current, second], current)).toEqual([
      { value: '/ganttlane/', label: '3.x', selected: true },
      { value: '/ganttlane/v2/', label: '2.x', selected: false },
      { value: '/ganttlane/v1/', label: '1.x', selected: false },
    ]);
  });

  it('always offers an archive itself and the current documentation', () => {
    expect(versionChoices([], first)).toEqual([
      { value: '/ganttlane/', label: 'Latest', selected: false },
      { value: '/ganttlane/v1/', label: '1.x', selected: true },
    ]);
  });
});

describe('the archive build', () => {
  const archive = { base: '/ganttlane/v1/', ref: '%40ganttlane/core%401.4.2' };
  const tag = 'https://github.com/ganttlane/ganttlane';

  it.each([
    [
      `${tag}/blob/main/packages/dom/README.md#theme`,
      `${tag}/blob/${archive.ref}/packages/dom/README.md#theme`,
    ],
    [`${tag}/tree/main/examples/basic`, `${tag}/tree/${archive.ref}/examples/basic`],
    [`${tag}/tree/main`, `${tag}/tree/${archive.ref}`],
    [`${tag}/blob/dev/MIGRATION.md`, `${tag}/blob/${archive.ref}/MIGRATION.md`],
    [`${tag}/raw/refs/heads/main/a.png`, `${tag}/raw/${archive.ref}/a.png`],
    [
      'https://raw.githubusercontent.com/ganttlane/ganttlane/main/a.png',
      `https://raw.githubusercontent.com/ganttlane/ganttlane/${archive.ref}/a.png`,
    ],
    [`${tag}/blob/maintenance/a.md`, `${tag}/blob/maintenance/a.md`],
    [`${tag}#the-playground`, `${tag}/tree/${archive.ref}#the-playground`],
    ['https://ganttlane.github.io/ganttlane/guides/task-list/', '/ganttlane/v1/guides/task-list/'],
    ['https://ganttlane.github.io/ganttlane', '/ganttlane/v1/'],
    [tag, tag],
    [`${tag}/releases`, `${tag}/releases`],
    [
      'https://github.com/ganttlane/ganttlane.github.io',
      'https://github.com/ganttlane/ganttlane.github.io',
    ],
    ['/ganttlane/', '/ganttlane/'],
  ])('keeps the reader of %s in the version', (href, expected) => {
    expect(archiveHref(href, archive)).toBe(expected);
  });

  it('is asked for by the major version of the packages and nothing else', () => {
    const { major } = siteVariant({});
    expect(siteVariant({})).toMatchObject({ archive: false, base: '/ganttlane/' });
    expect(siteVariant({ GANTTLANE_SITE_ARCHIVE: `v${major}` })).toMatchObject({
      archive: true,
      base: `/ganttlane/v${major}/`,
    });
    for (const name of ['', `${major}`, `v${major + 1}`]) {
      expect(() => siteVariant({ GANTTLANE_SITE_ARCHIVE: name })).toThrow('GANTTLANE_SITE_ARCHIVE');
    }
  });

  it('takes the list of versions of the composed site, whole or not at all', () => {
    const list = JSON.stringify([{ major: 2, version: '2.0.0', path: '/ganttlane/' }]);
    expect(siteVariant({ GANTTLANE_SITE_VERSIONS: list }).versions).toHaveLength(1);
    for (const bad of ['[]', '{}', '[{"major":2}]']) {
      expect(() => siteVariant({ GANTTLANE_SITE_VERSIONS: bad })).toThrow('not a list');
    }
  });
});
