/**
 * The examples on the site: one page per group (the `category` of an example's README), at
 * `/examples/<group>/`, with every example of the group one after another under a heading whose id
 * is the example's folder (`/examples/<group>/#<slug>`). The address an example had a page at,
 * `/examples/<slug>/`, leads there (`src/components/ExampleMoved.astro`).
 */

/**
 * What each group is about: the description of its page and the start of its first paragraph. A
 * new `category` needs a line here, or the build stops (`groupLead`).
 */
const LEADS: Readonly<Record<string, string>> = {
  Basics:
    'A first chart: four tasks, three links, two event handlers and a few methods, in vanilla JavaScript and in React.',
  'Time scale':
    'The timeline of a chart: the view modes and views of your own, days marked for the eye, a timeline that grows as you scroll, sizes, where the chart opens and scrolls to, and ten thousand tasks.',
  Scheduling:
    'How the chart computes dates: the data step and snapping, phases and their children, the four link types, what an edit does to the linked tasks, milestones, progress, working calendars, and the issues it reports.',
  Data: 'Where the tasks live: every way to write one, your own state as their owner, and an edit session with Save and Cancel.',
  Editing:
    'What a reader can change and how you hear about it: hooks that veto a change, every event, the keyboard, links, changes from code, a read-only chart, selection, and undo and redo.',
  Customization:
    'How a chart looks: its tokens and themes, colours and classes of tasks, labels on the bars, tooltips and menus of your own, its strings, and lists beside it.',
  React:
    'The React bindings past the Gantt component: components that share one chart, state in your own reducer, the hooks, the ref handle, and slots that render your components.',
  Plans:
    'A whole plan: phases, a milestone, locked work, links with leads and lags, a work calendar and colours by status.',
};

/**
 * The folder of a group's page: its `category`, lower-case, with hyphens (`Time scale` is
 * `time-scale`).
 *
 * @param category - The `category` of the examples.
 * @returns The slug.
 */
export function groupSlug(category: string): string {
  return category.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-');
}

/**
 * The address of a group's page.
 *
 * @param base - The base of the site, with a trailing slash (`/ganttlane/`).
 * @param category - The `category` of the group.
 * @returns The address.
 */
export function groupHref(base: string, category: string): string {
  return `${base}examples/${groupSlug(category)}/`;
}

/**
 * The address of an example: its heading on the page of its group.
 *
 * @param base - The base of the site, with a trailing slash.
 * @param category - The `category` of the example.
 * @param slug - The folder of the example.
 * @returns The address.
 */
export function exampleHref(base: string, category: string, slug: string): string {
  return `${groupHref(base, category)}#${slug}`;
}

/**
 * What a group is about, in one sentence (see `LEADS`).
 *
 * @param category - The `category` of the group.
 * @returns The sentence.
 * @throws When the group has none.
 */
export function groupLead(category: string): string {
  const lead = LEADS[category];
  if (lead === undefined) {
    throw new Error(
      `The group "${category}" of the examples has no description: add one to LEADS in apps/site/src/lib/example-groups.ts.`,
    );
  }
  return lead;
}

/**
 * Checks that the page of a group and the address of an example never share a folder: both are
 * `/examples/<name>/`.
 *
 * @param categories - The groups.
 * @param slugs - The folders of the examples.
 * @throws When a group's slug is also an example's.
 */
export function checkSlugs(categories: readonly string[], slugs: readonly string[]): void {
  const taken = new Set(slugs);
  for (const category of categories) {
    const slug = groupSlug(category);
    if (taken.has(slug)) {
      throw new Error(
        `The page of the group "${category}" and the example "${slug}" would both be /examples/${slug}/: rename the folder or the category.`,
      );
    }
  }
}

/**
 * Install commands as a reader compares them: the same words, however they are aligned.
 *
 * @param code - The commands of a README (`splitInstall`).
 * @returns The commands, each run of spaces made one.
 */
export function sameInstall(code: string): string {
  return code.replaceAll(/[ \t]+/g, ' ').trim();
}

/**
 * The install commands a group shows once, above its first example: the ones most of its examples
 * have (the earliest on a tie). An example with other commands shows its own.
 *
 * @param codes - The commands of each example of the group, in order; `undefined` for none.
 * @returns The commands, as the first example that has them writes them.
 */
export function groupInstall(codes: readonly (string | undefined)[]): string | undefined {
  const counts = new Map<string, { code: string; count: number }>();
  for (const code of codes) {
    if (code === undefined) continue;
    const key = sameInstall(code);
    const found = counts.get(key);
    if (found === undefined) counts.set(key, { code, count: 1 });
    else found.count += 1;
  }
  let best: { code: string; count: number } | undefined;
  for (const entry of counts.values()) {
    if (best === undefined || entry.count > best.count) best = entry;
  }
  return best?.code;
}
