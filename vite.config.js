import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exhibitionFiles } from './tools/catalog.js';

const publicDir = fileURLToPath(new URL('./public/', import.meta.url));

export default defineConfig({
  base: './',
  build: {
    outDir: 'docs',
    copyPublicDir: false,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  plugins: [{
    name: 'curated-photographs-only',
    apply: 'build',
    buildStart() {
      for (const fileName of exhibitionFiles(publicDir)) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(resolve(publicDir, fileName)) });
      }
    },
  }],
});
