import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function buildIdServiceWorker() {
  return {
    name: 'codeplay-build-id-service-worker',
    apply: 'build' as const,
    closeBundle() {
      const target = resolve(process.cwd(), 'dist/sw.js');
      const buildId = Date.now().toString(36);
      const source = readFileSync(target, 'utf8');
      writeFileSync(target, source.replaceAll('__BUILD_ID__', buildId));
    },
  };
}

export default defineConfig({
  plugins: [react(), buildIdServiceWorker()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@codemirror') || id.includes('@lezer')) return 'editor';
          if (id.includes('framer-motion')) return 'motion';
          if (id.includes('node_modules/react')) return 'react-vendor';
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
});
