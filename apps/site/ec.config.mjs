/**
 * The options of Expressive Code, the code blocks of the site. A file of its own because the
 * `<Code>` component cannot take a plugin from `astro.config.ts`.
 */
import process from 'node:process';

import core from '../../packages/core/package.json' with { type: 'json' };
import { pinInstallsPlugin, versionRange } from './src/lib/install-commands.ts';

// Set for the archive of a release alone (`src/lib/site-variant.ts`).
export default process.env.GANTTLANE_SITE_ARCHIVE === undefined
  ? {}
  : { plugins: [pinInstallsPlugin(versionRange(core.version))] };
