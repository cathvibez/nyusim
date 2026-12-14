import { resolve } from 'node:path';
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

export default defineConfig({
  base: './',
  plugins: [preloadSprites()],
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        compare: resolve(import.meta.dirname, 'compare.html'),
      },
    },
  },
  worker: { format: 'es' },
});
