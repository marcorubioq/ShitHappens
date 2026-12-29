import { defineConfig } from 'vite';

const proxy = { '/signal': { target: 'ws://127.0.0.1:8787', ws: true } };
export default defineConfig({
  envDir: '../..',
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
});
