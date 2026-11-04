import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: { alias: {
    '@': resolve(__dirname, '../../apps/web'),
    '@supabase/ssr': resolve(__dirname, '../../apps/web/node_modules/@supabase/ssr/dist/module/index.js'),
  } },
  esbuild: { jsx: 'automatic' },
  // Concurrent PGlite/WASM databases are memory-heavy during initialization.
  test: { maxWorkers: 2, minWorkers: 1 },
});
