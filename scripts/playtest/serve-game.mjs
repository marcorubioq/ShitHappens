/* global console, process, URL */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../juego');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};
let origin = '';
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.headers.host !== new URL(origin).host) {
    res.writeHead(403);
    res.end();
    return;
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405);
    res.end();
    return;
  }
  let file;
  try {
    file = path.resolve(
      root,
      '.' + decodeURIComponent(new URL(req.url, origin).pathname),
    );
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  if (file === root) file = path.join(root, 'index.html');
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
      'Content-Length': stat.size,
    });
    if (req.method === 'HEAD') res.end();
    else
      fs.createReadStream(file)
        .on('error', () => res.destroy())
        .pipe(res);
  });
});
server.listen(0, '127.0.0.1', () => {
  origin = `http://127.0.0.1:${server.address().port}/`;
  console.log('SHIT HAPPENS - deja esta ventana abierta mientras juegas.');
  console.log(origin);
  const index = process.argv.indexOf('--headless');
  if (index >= 0) {
    fs.writeFileSync(process.argv[index + 1], origin);
    return;
  }
  spawn('cmd.exe', ['/d', '/c', 'start', '', origin], {
    windowsHide: true,
    stdio: 'ignore',
  }).on('error', () =>
    console.log('Abre la direccion de arriba en tu navegador.'),
  );
});
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
