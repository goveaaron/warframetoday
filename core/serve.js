// Runs the site on this computer and keeps it up to date every 10 minutes while it is open.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, gameIds, loadGame } from './util.js';
import { updateGame } from './update.js';
import { buildGame } from './build.js';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
export function serve(root, port) {
  const server = http.createServer(async (req, res) => {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    let file = path.join(root, p.endsWith('/') ? p + 'index.html' : p), code = 200;
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    let body = await fs.readFile(file).catch(() => null);
    if (!body) { code = 404; file = path.join(root, '404.html'); body = await fs.readFile(file).catch(() => Buffer.from('Not found')); }
    const ext = path.extname(file), h = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': ext === '.webp' ? 'max-age=86400' : 'no-cache' };
    if (/html|css|js|json|svg|xml/.test(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) { body = zlib.gzipSync(body); h['content-encoding'] = 'gzip'; }
    res.writeHead(code, h).end(body);
  });
  return new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}
if (process.argv[1]?.endsWith('serve.js')) {
  const ids = await gameIds(); let port = Number(process.env.PORT ?? 4000);
  const refresh = async () => { for (const id of ids) { try { await updateGame(id); await buildGame(id); } catch (e) { console.error(e.message); } } };
  console.log('Getting the latest store. The first run can take a minute.');
  await refresh();
  for (const id of ids) {
    for (;;) { try { await serve(path.join(ROOT, 'dist', id), port); break; } catch (e) { if (e.code !== 'EADDRINUSE') throw e; port++; } }
    console.log(`\n  ${(await loadGame(id)).siteName} is running. Open this in your browser:  http://localhost:${port++}\n`);
  }
  console.log('Leave this window open. Close it to stop the site.');
  const loop = async () => { await refresh(); setTimeout(loop, 10 * 60e3); }; setTimeout(loop, 10 * 60e3);
}
