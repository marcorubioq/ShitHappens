/* global process, console, URL */
// Packs the built client into one HTML file that runs with no network, for
// phone tests against bots. Needs ffmpeg and `npm run build -w @sh/client`.
// Usage: node --import tsx scripts/offline/build.mjs <output.html>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const output = process.argv[2];
if (!output)
  throw new Error(
    'Usage: node --import tsx scripts/offline/build.mjs out.html',
  );
const client = fileURLToPath(new URL('../../apps/client/', import.meta.url));
const dist = join(client, 'dist');
const temporary = mkdtempSync(join(tmpdir(), 'sh-offline-'));

const bundles = readdirSync(join(dist, 'assets')).filter((name) =>
  name.startsWith('index-'),
);
const only = (extension) => {
  const found = bundles.filter((name) => name.endsWith(extension));
  if (found.length !== 1) throw new Error(`Expected one index${extension}`);
  return readFileSync(join(dist, 'assets', found[0]), 'utf8');
};
const script = only('.js');
const style = only('.css');

const assets = {};
const types = { '.svg': 'image/svg+xml', '.png': 'image/png' };
for (const name of readdirSync(join(dist, 'ui-v3'))) {
  const type = types[extname(name)];
  if (type)
    assets[`/ui-v3/${name}`] =
      `data:${type};base64,${readFileSync(join(dist, 'ui-v3', name), 'base64')}`;
}
for (const name of readdirSync(join(dist, 'models')))
  assets[`/models/${name}`] =
    `data:model/gltf-binary;base64,${readFileSync(join(dist, 'models', name), 'base64')}`;
// Only the sounds the mixer asks for: older versions stay in the same folder.
const { files } = await import(
  new URL('../../apps/client/src/mixer.ts', import.meta.url).href
);
for (const [, file] of files) {
  const small = join(temporary, `${basename(file)}.ogg`);
  const music = file.endsWith('.mp3');
  execFileSync('ffmpeg', [
    ...['-loglevel', 'error', '-y', '-i', join(dist, 'sound', file)],
    ...['-map', '0:a', '-map_metadata', '-1', '-ac', '1', '-c:a', 'libopus'],
    ...['-b:a', music ? '32k' : '40k', small],
  ]);
  assets[`/sound/${file}`] =
    `data:audio/ogg;base64,${readFileSync(small, 'base64')}`;
}
const pack = (text) => gzipSync(text, { level: 9 }).toString('base64');
const html = `<!doctype html>
<html lang="es"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#111713">
<title>Shit Happens (sin internet)</title>
<style>${style}.v3-menu .settings a{display:none}</style></head>
<body><div id="app"><div id="scene" aria-label="Escena física 3D"></div><div id="ui"></div></div>
<p id="boot" style="padding:24px;font-size:18px">Cargando el juego. Si este texto no desaparece, abre el archivo con Chrome.</p>
<script type="text/plain" id="assets">${pack(JSON.stringify(assets))}</script>
<script type="text/plain" id="game">${pack(script)}</script>
<script>
(async () => {
  const boot = document.getElementById('boot');
  try {
    const unpack = async (id) => {
      const bytes = Uint8Array.from(atob(document.getElementById(id).textContent), (c) => c.charCodeAt(0));
      return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    };
    globalThis.shAssets = JSON.parse(await unpack('assets'));
    const game = document.createElement('script');
    game.type = 'module';
    game.textContent = await unpack('game');
    boot.remove();
    document.body.append(game);
  } catch (error) {
    boot.textContent = 'No se pudo abrir el juego: ' + error;
  }
})();
</script></body></html>
`;
writeFileSync(resolve(output), html);
console.log(`${output}: ${(html.length / 1e6).toFixed(1)} MB`);
