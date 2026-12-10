import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const pickPublicFirebaseEnv = (viteKey: string, secretKey: string): string =>
    (env[viteKey] || env[secretKey] || '').trim();

  return {
    base: './',
    define: {
      __WTP_FIREBASE_ENV__: JSON.stringify({
        apiKey: pickPublicFirebaseEnv('VITE_FIREBASE_API_KEY', 'FIREBASE_API_KEY'),
        authDomain: pickPublicFirebaseEnv('VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_AUTH_DOMAIN'),
        projectId: pickPublicFirebaseEnv('VITE_FIREBASE_PROJECT_ID', 'FIREBASE_PROJECT_ID'),
        storageBucket: pickPublicFirebaseEnv('VITE_FIREBASE_STORAGE_BUCKET', 'FIREBASE_STORAGE_BUCKET'),
        messagingSenderId: pickPublicFirebaseEnv(
          'VITE_FIREBASE_MESSAGING_SENDER_ID',
          'FIREBASE_MESSAGING_SENDER_ID',
        ),
        appId: pickPublicFirebaseEnv('VITE_FIREBASE_APP_ID', 'FIREBASE_APP_ID'),
        firestoreDatabaseId: pickPublicFirebaseEnv(
          'VITE_FIREBASE_DATABASE_ID',
          'FIREBASE_DATABASE_ID',
        ),
      }),
    },
    esbuild:
      mode === 'production'
        ? {
            drop: ['debugger'],
            pure: ['console.log', 'console.info', 'console.debug'],
          }
        : undefined,
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'wtp-live-dev-proxy',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use('/api/wtp', (req, res) => {
            void import('./server/wtpProxyHandler.ts').then(({ handleWtpProxyRequest }) =>
              handleWtpProxyRequest(req, res),
            );
          });
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id: string): string | undefined {
            if (id.includes('node_modules/three')) return 'three';
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'react';
            }
            if (id.includes('/src/modules/trams/')) return 'module-trams';
            if (id.includes('/src/modules/buses/')) return 'module-buses';
            if (
              id.includes('/src/modules/metro/') ||
              id.includes('/src/engine/') ||
              id.includes('/src/scene/') ||
              id.includes('/src/models/') ||
              id.includes('/src/components/hud/') ||
              id.includes('/src/components/modals/')
            ) {
              return 'module-metro';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
