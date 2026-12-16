/**
 * The versions of the documentation, shared by the build, the composing of the published site
 * (`scripts/compose-site.ts`, which Node runs as it is: no import here) and the version switcher in
 * the browser.
 *
 * The current documentation is at the root of the site, and the last release of each older major
 * line is beside it at `v<major>/`: an archive, a build of the site of that release, served as it
 * was built for ever. So two things here are a contract with every archive already published, and
 * must keep holding: the address of the list (`/ganttlane/versions.json`) and the shape of its
 * entries, `{ major, version, path }`. Fields may be added.
 */

/** The base of the current site, on GitHub Pages: a project site, hence the folder. */
export const ROOT = '/ganttlane/';
export const SITE_ORIGIN = 'https://ganttlane.github.io';
export const REPOSITORY = 'https://github.com/ganttlane/ganttlane';

/** The list of versions, at the root of the current site. */
export const VERSIONS_FILE = 'versions.json';
export const VERSIONS_URL = `${ROOT}${VERSIONS_FILE}`;

export interface DocsVersion {
  major: number;
  /** The release the documentation is of: `1.4.2`. */
  version: string;
  /** Its start page, from the root of the domain: `/ganttlane/v1/`. */
  path: string;
}

/** An option of the switcher: `value` is the start page of a version. */
export interface VersionChoice {
  value: string;
  label: string;
  selected: boolean;
}

export const majorOf = (version: string): number => Number(version.split('.')[0]);

/** Where the archive of a major version is served. */
export const archivePath = (major: number): string => `${ROOT}v${major}/`;

/**
 * The entries of a list of versions that are what {@link DocsVersion} says, the rest left out: an
 * archive reads the list of a site built years after it. A path stays on this site.
 *
 * @param value - The parsed JSON.
 * @returns The versions.
 */
export function parseVersions(value: unknown): DocsVersion[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null) return [];
    const { major, version, path } = entry as Record<string, unknown>;
    if (!Number.isInteger(major) || typeof version !== 'string' || typeof path !== 'string') {
      return [];
    }
    if (!path.startsWith(ROOT) || !path.endsWith('/') || path.includes('//')) return [];
    return [{ major: major as number, version, path }];
  });
}

/**
 * The options of the switcher, the current documentation first and then the newer before the
 * older.
 *
 * @param versions - The list: the one the site was built with, or the one an archive has loaded
 * (empty until then, or if it could not).
 * @param own - The documentation the reader is in: it and the current one are always offered.
 * @returns The options.
 */
export function versionChoices(
  versions: readonly DocsVersion[],
  own: { major: number; path: string },
): VersionChoice[] {
  const entries: { major: number | undefined; path: string }[] = versions.map(
    ({ major, path }) => ({ major, path }),
  );
  if (!entries.some(({ path }) => path === own.path)) entries.push(own);
  if (!entries.some(({ path }) => path === ROOT)) entries.push({ major: undefined, path: ROOT });
  return entries
    .sort(
      (a, b) =>
        Number(b.path === ROOT) - Number(a.path === ROOT) || (b.major ?? 0) - (a.major ?? 0),
    )
    .map(({ major, path }) => ({
      value: path,
      // Only an archive without the list does not know the major of the current documentation.
      label: major === undefined ? 'Latest' : `${major}.x`,
      selected: path === own.path,
    }));
}

/**
 * Where a link of an archive leads, for one that would leave the version of the archive: a file of
 * the repository on a branch is the file of the tag of the release, and the public address of the
 * site is the archive. Every other link is left as it is.
 *
 * @param href - The `href` of a built page.
 * @param archive - The base of the archive, and the tag of its release as it goes into a URL.
 * @returns The `href` for the archive.
 */
export function archiveHref(href: string, archive: { base: string; ref: string }): string {
  const published = `${SITE_ORIGIN}${ROOT}`;
  if (href.startsWith(published)) return `${archive.base}${href.slice(published.length)}`;
  if (href === published.slice(0, -1)) return archive.base;
  if (BRANCH.test(href)) {
    return href.replace(BRANCH, (_match, start: string) => `${start}${archive.ref}`);
  }
  if (!href.startsWith(REPOSITORY)) return href;
  const rest = href.slice(REPOSITORY.length);
  // A heading of the README, which the front page of the repository shows.
  if (rest.startsWith('#') || rest.startsWith('/#')) {
    return `${REPOSITORY}/tree/${archive.ref}${rest.slice(rest.indexOf('#'))}`;
  }
  return href;
}

/** A file of the repository on a branch: its page, or the file itself. */
const BRANCH =
  /^(https:\/\/(?:github\.com\/ganttlane\/ganttlane\/(?:blob|tree|raw)|raw\.githubusercontent\.com\/ganttlane\/ganttlane)\/)(?:refs\/heads\/)?(?:main|dev)(?=$|[/#?])/;

/** Any address of a branch of the repository, which an archive must not have. */
export const BRANCH_LINK =
  /(?:github\.com\/ganttlane\/ganttlane\/(?:blob|tree|raw|edit)|raw\.githubusercontent\.com\/ganttlane\/ganttlane)\/(?:refs\/heads\/)?(?:main|dev)\b/;
