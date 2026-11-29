import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@liquid-glass/engine': resolve(__dirname, '../engine/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
