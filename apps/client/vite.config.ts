import { defineConfig } from 'vite';

const proxy = { '/signal': { target: 'ws://127.0.0.1:8787', ws: true } };
// Shown on the start screen, so a tester can tell which build is open.
// BUILD_LABEL gives the Windows ZIP the label of the link's same version.
const build =
  process.env.BUILD_LABEL ||
  new Intl.DateTimeFormat('es-CL', {
    timeZone: 'America/Santiago',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
export default defineConfig({
  define: { __BUILD__: JSON.stringify(build) },
  envDir: '../..',
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, strictPort: true, proxy },
});
