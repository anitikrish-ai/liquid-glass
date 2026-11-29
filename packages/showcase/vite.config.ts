import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@liquid-glass/engine': resolve(__dirname, '../engine/src/index.ts'),
    },
  },
  plugins: [
    {
      name: 'mirror-dist',
      closeBundle() {
        const showcaseDist = resolve(__dirname, 'dist');
        const rootDist = resolve(__dirname, '../../dist');
        try {
          if (fs.existsSync(showcaseDist)) {
            fs.cpSync(showcaseDist, rootDist, { recursive: true, force: true });
          }
        } catch (e) {
          console.warn('Failed to mirror dist to root:', e);
        }
      },
    },
  ],
  server: {
    port: 5173,
    host: true,
  },
});
