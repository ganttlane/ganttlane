/**
 * The code of the files an example does not show at first, in the browser. The built page has an
 * empty `<pre data-code-src>` in place of each (`integrations/example-code.ts`), as tall as the
 * file will be; its code is loaded once its tab is open and it comes near the window, and stays.
 * A tab opens in every example of the page at once, so the ones far away wait for the reader.
 *
 * When the code cannot be loaded, the block says so and leads to GitHub, and the next time it comes
 * into view it is tried again. The dev server leaves the code in the page, and this has nothing to do.
 */

/** How near the window a file is loaded: within one window's height above or below it. */
const NEAR = '100% 0px';

/** The blocks whose code is on its way. */
const loading = new WeakSet<Element>();

/** Says in the block that its code is missing, and where else it is. */
function showFailure(block: HTMLElement): void {
  const github = block
    .closest('section.example')
    ?.querySelector<HTMLAnchorElement>('.demo__github')?.href;
  const line = document.createElement('span');
  line.className = 'code-failed';
  line.append('The code did not load. ');
  if (github !== undefined) {
    const link = document.createElement('a');
    link.href = github;
    link.textContent = 'See it on GitHub';
    line.append(link, '.');
  }
  block.querySelector('code')?.replaceChildren(line);
}

async function load(block: HTMLElement): Promise<void> {
  const source = block.dataset.codeSrc;
  if (source === undefined || loading.has(block)) return;
  loading.add(block);
  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error(`${source}: ${String(response.status)}`);
    const holder = document.createElement('template');
    holder.innerHTML = await response.text(); // written by the build of this site
    near.unobserve(block);
    block.replaceWith(holder.content);
  } catch (error) {
    console.error(error);
    showFailure(block);
  } finally {
    loading.delete(block);
  }
}

// A file in a closed tab has no box, and so is near nothing until the tab opens.
const near = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (isIntersecting) void load(target as HTMLElement);
    }
  },
  { rootMargin: NEAR },
);

for (const block of document.querySelectorAll('pre[data-code-src]')) near.observe(block);
