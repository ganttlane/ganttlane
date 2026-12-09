import type { Locator, Page } from '@playwright/test';

import { groupSlug } from '../../apps/site/src/lib/example-groups';
import { readExamples } from '../../examples/discover';

/**
 * The examples on the built site: each is a section of the page of its group (the `category` of its
 * README), `examples/<group>/#<slug>`, and its demo is mounted once it comes near the window.
 */
export const examples = readExamples(`${import.meta.dirname}/../../examples`);

/** The groups, in the order of the site, with their examples. */
export const groups = [...new Set(examples.map(({ category }) => category))].map((category) => ({
  category,
  slug: groupSlug(category),
  examples: examples.filter((example) => example.category === category),
}));

/**
 * The address of an example, from the base of the site.
 *
 * @param slug - The folder of the example.
 * @returns `examples/<group>/#<slug>`.
 */
export function exampleUrl(slug: string): string {
  const example = examples.find((item) => item.slug === slug);
  if (example === undefined) throw new Error(`No example ${slug}.`);
  return `examples/${groupSlug(example.category)}/#${slug}`;
}

/** The section of an example on the page of its group. */
export const exampleSection = (page: Page, slug: string): Locator =>
  page.locator(`section.example[aria-labelledby="${slug}"]`);

/**
 * Opens the page of an example's group at the example, with its demo in the middle of the window
 * (for the mouse to reach, and for the demo to be mounted).
 *
 * @param page - The page.
 * @param slug - The folder of the example.
 * @returns The section of the example.
 */
export async function openExample(page: Page, slug: string): Promise<Locator> {
  await page.goto(exampleUrl(slug));
  const section = exampleSection(page, slug);
  await section
    .locator('.demo__stage')
    .evaluate((stage) => stage.scrollIntoView({ block: 'center' }));
  return section;
}
