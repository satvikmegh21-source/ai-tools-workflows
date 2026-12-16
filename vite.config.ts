import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { build as buildWithEsbuild } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

function ensureServerlessApiBundlePlugin(): Plugin {
  let isSsr = false;
  let isBuild = false;
  return {
    name: 'koshai-serverless-api-bundle',
    configResolved(resolved) {
      isBuild = resolved.command === 'build';
      isSsr = Boolean(resolved.build?.ssr);
    },
    async closeBundle() {
      if (!isBuild) return;
      const clientHtmlPath = path.resolve(__dirname, 'dist/client/index.html');
      const serverDir = path.resolve(__dirname, 'dist/server');
      if (fs.existsSync(clientHtmlPath)) {
        fs.mkdirSync(serverDir, { recursive: true });
        fs.copyFileSync(clientHtmlPath, path.join(serverDir, 'index.html'));
      }
      if (isSsr) return;
      await buildWithEsbuild({
        entryPoints: [path.resolve(__dirname, 'server/index.ts')],
        bundle: true,
        platform: 'node',
        format: 'cjs',
        outfile: path.resolve(__dirname, 'dist/server/api.cjs'),
      });
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), ensureServerlessApiBundlePlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@shared': path.resolve(__dirname, 'shared'),
    },
  },
  build: {
    outDir: 'dist/client',
    rollupOptions: isSsrBuild
      ? undefined
      : {
          output: {
            manualChunks(id) {
              if (!id.includes('node_modules')) return undefined;
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/scheduler/')
              ) {
                return 'vendor-react';
              }
              if (id.includes('/react-router')) {
                return 'vendor-router';
              }
              if (id.includes('/motion') || id.includes('/framer-motion')) {
                return 'vendor-motion';
              }
              if (id.includes('/recharts') || id.includes('/d3-')) {
                return 'vendor-charts';
              }
              if (
                id.includes('/lucide-react') ||
                id.includes('/react-icons') ||
                id.includes('/@hugeicons')
              ) {
                return 'vendor-icons';
              }
              return undefined;
            },
          },
        },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
}));
