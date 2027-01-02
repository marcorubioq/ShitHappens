import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
};
const compressible = new Set(['.html', '.js', '.css', '.json', '.svg']);

/**
 * Serves the built client from memory. Only files found at start have a URL, so
 * a request path never reaches the disk. Returns null without a build.
 */
export function gameFiles(root: string) {
  if (!existsSync(join(root, 'index.html'))) return null;
  const files = new Map<
    string,
    { body: Buffer; gzip: Buffer | null; type: string }
  >();
  for (const entry of readdirSync(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name),
      extension = extname(path),
      body = readFileSync(path);
    files.set('/' + relative(root, path).split(sep).join('/'), {
      body,
      gzip: compressible.has(extension) ? gzipSync(body) : null,
      type: types[extension] ?? 'application/octet-stream',
    });
  }
  return (req: IncomingMessage, res: ServerResponse): boolean => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    const path = (req.url ?? '/').split('?')[0]!;
    const file = files.get(path === '/' ? '/index.html' : path);
    if (!file) return false;
    const gzip =
      file.gzip && /\bgzip\b/.test(String(req.headers['accept-encoding']))
        ? file.gzip
        : null;
    const body = gzip ?? file.body;
    res.writeHead(200, {
      'Content-Type': file.type,
      'Content-Length': body.length,
      // Vite puts a content hash in the names under /assets/.
      'Cache-Control': path.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      ...(file.gzip ? { Vary: 'Accept-Encoding' } : {}),
      ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  };
}
