import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const rootDir = import.meta.dirname;

export default defineConfig({
  root: path.resolve(rootDir, 'frontend'),
  envDir: rootDir,
  publicDir: path.resolve(rootDir, 'frontend/public'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'frontend/src'),
    },
  },
  build: {
    outDir: path.resolve(rootDir, 'dist'),
    emptyOutDir: true,
  },
});
