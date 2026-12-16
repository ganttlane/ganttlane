/**
 * Which site is being built. Read by the build alone (`astro.config.ts`, the integrations and the
 * components as they render), never in the browser: it reads the environment.
 *
 * - Without a variable, the current site, at the root: what `pnpm site:build` builds. Its list of
 *   versions is itself, unless `GANTTLANE_SITE_VERSIONS` (set by `scripts/compose-site.ts`) names
 *   the archives that are put beside it.
 * - With `GANTTLANE_SITE_ARCHIVE=v<major>`, the archive of this release (`release.yml` attaches it
 *   to the GitHub release): served under `v<major>/` once a newer major version is out, so it says
 *   that it is old, is not indexed, and every link stays in this version.
 */
import { version } from '../../../../packages/core/package.json';
import { archivePath, type DocsVersion, majorOf, parseVersions, ROOT } from './versions';

export interface SiteVariant {
  version: string;
  major: number;
  archive: boolean;
  /** The base of the site. */
  base: string;
  /** The tag of the release as it goes into a URL of GitHub: only an archive links to it. */
  ref: string;
  /** The versions the switcher of the current site offers. An archive loads its own list. */
  versions: DocsVersion[];
}

type Environment = Readonly<Record<string, string | undefined>>;

function versionList(env: Environment, current: DocsVersion): DocsVersion[] {
  const given = env.GANTTLANE_SITE_VERSIONS;
  if (given === undefined) return [current];
  const parsed: unknown = JSON.parse(given);
  const versions = parseVersions(parsed);
  if (
    !Array.isArray(parsed) ||
    versions.length !== parsed.length ||
    !versions.some(({ path }) => path === ROOT)
  ) {
    throw new Error(`GANTTLANE_SITE_VERSIONS is not a list of versions: ${given}`);
  }
  return versions;
}

export function siteVariant(env: Environment): SiteVariant {
  const major = majorOf(version);
  const name = env.GANTTLANE_SITE_ARCHIVE;
  // Set but empty is a mistake too: it must not quietly build the current site as an archive.
  if (name !== undefined && name !== `v${major}`) {
    throw new Error(
      `GANTTLANE_SITE_ARCHIVE is "${name}": it is "v${major}", the major version of ${version}, or unset.`,
    );
  }
  const archive = name !== undefined;
  return {
    version,
    major,
    archive,
    base: archive ? archivePath(major) : ROOT,
    ref: `%40ganttlane/core%40${version}`,
    versions: archive ? [] : versionList(env, { major, version, path: ROOT }),
  };
}

export const variant = siteVariant(process.env);
