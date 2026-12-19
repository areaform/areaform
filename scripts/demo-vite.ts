// The Vite config the demo apps share (playground, expo-booking, cafe-booking, mall-leasing,
// storage-leasing): one `.env` at the root, the brand favicon in development, the Cloudflare beacon
// in a build, relative paths. Mirrored with the playground (scripts/mirror/paths.txt).
//
// No types from `vite` here: the apps may resolve another version of it than the root does, and two
// versions' `Plugin` types don't match. Each app passes the result to its own `defineConfig`.
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

/** `.env` lives at the repository root, shared by every app and tool. */
const envDir = fileURLToPath(new URL('..', import.meta.url));

/**
 * The favicon is the shared `brand/favicon.svg`, outside the app. The build bundles it from index.html;
 * the dev server would answer its relative URL with the page, so point it at `/@fs/` instead.
 */
const favicon = fileURLToPath(new URL('../brand/favicon.svg', import.meta.url));
const devFavicon = {
    name: 'dev-favicon',
    apply: 'serve' as const,
    transformIndexHtml: (html: string) =>
        html.replace('href="../../brand/favicon.svg"', `href="/@fs${favicon}"`),
};

/**
 * Cloudflare Web Analytics on the demo, as on the site (ADR-0026): page views, no cookies. Only in a
 * build with `PUBLIC_CF_BEACON_TOKEN` set, so development and builds without it send nothing.
 */
function beacon(token: string | undefined) {
    return {
        name: 'cloudflare-beacon',
        apply: 'build' as const,
        transformIndexHtml: () =>
            token
                ? [
                      {
                          tag: 'script',
                          attrs: {
                              defer: true,
                              src: 'https://static.cloudflareinsights.com/beacon.min.js',
                              'data-cf-beacon': JSON.stringify({ token }),
                          },
                          injectTo: 'body' as const,
                      },
                  ]
                : [],
    };
}

/**
 * A demo app's config for Vite's `mode`: its port from `portVar` in `.env`, else `defaultPort`.
 * `plugins` are the app's own (React), which come first.
 */
export function demoConfig<P>(mode: string, plugins: P[], portVar: string, defaultPort: number) {
    const env = loadEnv(mode, envDir, '');
    const port = Number(env[portVar]) || defaultPort;
    return {
        envDir,
        // Relative asset paths, so the build works from any folder on a static server.
        base: './',
        plugins: [...plugins, devFavicon, beacon(env.PUBLIC_CF_BEACON_TOKEN)],
        server: { port, strictPort: true },
        preview: { port, strictPort: true },
    };
}
