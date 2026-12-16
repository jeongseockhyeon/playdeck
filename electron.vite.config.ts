import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

const sharedAliases = {
  '@shared': resolve('src/shared'),
  '@main': resolve('src/main'),
  '@preload': resolve('src/preload'),
  '@renderer': resolve('src/renderer/src')
};

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/main/index.ts'),
          discoveryWorker: resolve('src/main/workers/discoveryWorker.ts')
        }
      }
    },
    resolve: {
      alias: {
        '@shared': sharedAliases['@shared'],
        '@main': sharedAliases['@main']
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': sharedAliases['@shared'],
        '@preload': sharedAliases['@preload']
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@shared': sharedAliases['@shared'],
        '@renderer': sharedAliases['@renderer']
      }
    },
    plugins: [react()]
  }
});
