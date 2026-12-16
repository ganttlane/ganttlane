import type { AstroIntegration } from 'astro';
import type { Connect } from 'vite';

/**
 * Opens the site from the root of the dev server: `http://localhost:4380/` leads to
 * `http://localhost:4380/ganttlane/`. Astro answers the root with a 404 page, as the site has a
 * `base`. Only `astro dev` runs this; the built site has nothing of it.
 */
export function devRoot(): AstroIntegration {
  return {
    name: 'dev-root',
    hooks: {
      'astro:config:setup': ({ command, config, updateConfig }) => {
        if (command !== 'dev') return;
        const toBase: Connect.NextHandleFunction = (request, response, next) => {
          if (request.url !== '/') {
            next();
            return;
          }
          response.writeHead(302, { location: config.base }).end();
        };
        updateConfig({
          vite: {
            plugins: [
              {
                name: 'dev-root',
                enforce: 'post',
                configureServer: (server) => () => {
                  // Astro puts the middleware that strips the base (and answers the 404) first,
                  // in a hook like this one: this has to come before it.
                  server.middlewares.stack.unshift({ route: '', handle: toBase });
                },
              },
            ],
          },
        });
      },
    },
  };
}
