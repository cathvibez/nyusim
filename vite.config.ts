import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';
import { STARTUP_SPRITE_FILES } from './src/world/spriteFiles';

/** Start the park's sprites downloading with the page, instead of after the game's code has run. */
const preloadSprites = (): Plugin => ({
  name: 'preload-sprites',
  transformIndexHtml: {
    order: 'post',
    handler: (html, ctx) => (ctx.filename.endsWith('index.html')
      ? html.replace('</head>', `${STARTUP_SPRITE_FILES.map((f) => `    <link rel="preload" as="image" href="./${f}">`).join('\n')}\n  </head>`)
      : html),
  },
});

/** Which commit this is: from the host's environment, or git when building locally. */
function commit() {
  const env = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (env) return env;
  try { return execSync('git rev-parse HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return 'dev'; }
}

function buildEnvironment() {
  if (process.env.GITHUB_PAGES === 'true') return 'GitHub Pages';
  if (process.env.VERCEL_ENV) return `Vercel ${process.env.VERCEL_ENV}`;
  return process.env.GITHUB_ACTIONS ? 'GitHub Actions' : 'Local';
}

const revision = commit();
// Keep the short SHA for older tabs polling the same endpoint.
const build = { sha: revision.slice(0, 7), commit: revision, built: new Date().toISOString(), environment: buildEnvironment() };

/** version.json beside index.html: open games fetch it to notice a newer deploy. */
const versionFile = (): Plugin => ({
  name: 'version-file',
  configureServer(server) {
    server.middlewares.use('/version.json', (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(build));
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(build) });
  },
});

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [preloadSprites(), versionFile()],
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        flight: resolve(import.meta.dirname, 'flight.html'),
        phone: resolve(import.meta.dirname, 'phone.html'),
        compare: resolve(import.meta.dirname, 'compare.html'),
      },
    },
  },
  worker: { format: 'es' },
});
