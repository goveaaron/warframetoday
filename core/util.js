import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const gameDir = id => path.join(ROOT, 'games', id);
const wait = t => new Promise(r => setTimeout(r, t));

export async function fetchRetry(url, { timeout = 20e3, tries = 3 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    if (i) await wait(1500 * i);
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'shop-tracker/1.0' } });
      if (r.ok) return r;
      last = new Error(`${new URL(url).host} answered with error ${r.status}`);
      if ([401, 403, 404].includes(r.status)) break; // a clear "no": don't keep asking
    } catch (e) { last = new Error(`Could not reach ${new URL(url).host} (${e.cause?.code ?? e.name})`); }
  }
  throw last;
}
export async function getJson(url, o) {
  const text = await (await fetchRetry(url, o)).text();
  try { return JSON.parse(text); } catch { throw new Error(`${new URL(url).host} sent something that is not valid data`); }
}
export async function pool(list, n, fn) {
  const q = [...list.entries()];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const [i, v] = q.shift(); await fn(v, i); } }));
}
export async function readJson(file, fallback) { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return fallback; throw new Error(`${file} is damaged: ${e.message}`); } }
// Write to a temporary file first, so a crash can never leave a half-written data file.
export async function writeSafe(file, text) { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file + '.tmp', text); await fs.rename(file + '.tmp', file); }
export async function loadGame(id) { return (await import(`../games/${id}/game.js`)).default; }
export async function gameIds() {
  if (process.env.GAME) return [process.env.GAME];
  const out = [];
  for (const d of await fs.readdir(path.join(ROOT, 'games'))) if (await fs.stat(path.join(ROOT, 'games', d, 'game.js')).catch(() => 0)) out.push(d);
  return out;
}
