/**
 * The version switcher in the browser (`VersionSelect.astro`). Choosing a version opens the page
 * being read in it, if it has one, and its start page if not: the pages of two major versions are
 * not the same, above all those of the API reference.
 */
import { parseVersions, versionChoices } from './versions';

/** One request for the whole page: the header and the menu have a switcher each. */
const lists = new Map<string, Promise<unknown>>();

function loadList(url: string): Promise<unknown> {
  let list = lists.get(url);
  if (list === undefined) {
    // Revalidated: GitHub Pages lets a browser keep a file for ten minutes.
    list = fetch(url, { cache: 'no-cache' })
      .then((response) => (response.ok ? (response.json() as Promise<unknown>) : undefined))
      .catch(() => undefined);
    lists.set(url, list);
  }
  return list;
}

/** Opens the page being read in the version whose start page is `to`. */
async function open(base: string, to: string): Promise<void> {
  const rest = location.pathname.startsWith(base) ? location.pathname.slice(base.length) : '';
  const page = `${to}${rest}`;
  let found = rest === '';
  if (!found) {
    try {
      found = (await fetch(page, { method: 'HEAD' })).ok;
    } catch {
      // Offline or blocked: the start page, which the browser reports on in its own way.
    }
  }
  location.assign(found ? `${page}${location.search}${location.hash}` : to);
}

class VersionSelect extends HTMLElement {
  connectedCallback(): void {
    const select = this.querySelector('select');
    const base = this.dataset.base;
    if (select === null || base === undefined) return;
    select.addEventListener('change', () => void open(base, select.value));
    // Back from the version chosen: the browser shows the page as it was left, the choice too.
    addEventListener('pageshow', () => (select.value = base));
    const source = this.dataset.source;
    if (source !== undefined) void this.#fill(select, source, base);
  }

  /** The list an archive learns of at runtime. Without it the switcher stays as it was built. */
  async #fill(select: HTMLSelectElement, source: string, base: string): Promise<void> {
    const versions = parseVersions(await loadList(source));
    if (versions.length === 0) return;
    const own = { major: Number(/\/v(\d+)\/$/.exec(base)?.[1]), path: base };
    select.replaceChildren(
      ...versionChoices(versions, own).map(
        ({ value, label, selected }) => new Option(label, value, selected, selected),
      ),
    );
  }
}

customElements.define('ganttlane-version-select', VersionSelect);
