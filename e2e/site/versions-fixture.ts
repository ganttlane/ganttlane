/**
 * Builds the site as it is published once a newer major version is out, for `versions.spec.ts`
 * (`pnpm test:e2e:versions`), into `apps/site/.versions/dist`:
 *
 * 1. the archive of the version in the tree, as `release.yml` builds and packs it;
 * 2. the current site with it beside, as `pages.yml` composes them (`scripts/compose-site.ts`), with
 *    the archive read from a folder instead of a GitHub release, and the current site counted as the
 *    next major version, which there is none of yet;
 * 3. one page taken from each of the two, for the switcher to meet a page the other side lacks.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const folder = join(root, 'apps/site/.versions');
const { version } = JSON.parse(readFileSync(join(root, 'packages/core/package.json'), 'utf8')) as {
  version: string;
};
const major = Number(version.split('.')[0]);

const run = (command: string, args: string[], env: Record<string, string> = {}): void => {
  execFileSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...env },
    // `pnpm` is `pnpm.cmd` on Windows.
    shell: process.platform === 'win32' && command === 'pnpm',
  });
};

rmSync(folder, { recursive: true, force: true });

const archive = join(folder, 'archive');
run('pnpm', ['--filter', 'site', 'build', '--outDir', archive], {
  GANTTLANE_SITE_ARCHIVE: `v${major}`,
});

const release = join(folder, 'releases', version);
mkdirSync(release, { recursive: true });
// macOS would add its `._` files of metadata.
run('tar', ['-czf', join(release, `ganttlane-docs-v${major}.tar.gz`), '-C', archive, '.'], {
  COPYFILE_DISABLE: '1',
});

const out = join(folder, 'dist');
run(process.execPath, [
  'scripts/compose-site.ts',
  '--out',
  out,
  '--releases',
  join(folder, 'releases'),
  '--first-major',
  String(major),
  '--current-version',
  `${major + 1}.0.0`,
]);

rmSync(join(out, 'guides/faq/index.html'));
rmSync(join(out, `v${major}/guides/toolbar/index.html`));
