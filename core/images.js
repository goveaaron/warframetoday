import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { gameDir, fetchRetry, pool } from './util.js';
export const imageName = url => crypto.createHash('sha1').update(url).digest('hex').slice(0, 14) + '.webp';
// Download each picture once, shrink it and keep our own copy, so pages stay fast.
export async function syncImages(id, catalogue, { log = false } = {}) {
  const dir = path.join(gameDir(id), 'images'); await fs.mkdir(dir, { recursive: true });
  const have = new Set(await fs.readdir(dir));
  const need = [...new Set(Object.values(catalogue).flatMap(c => [c.image, ...(c.contents ?? []).map(x => x.image)]).filter(Boolean))].filter(u => !have.has(imageName(u)));
  // Warframes are shown large, so keep those sharper.
  const large = new Set(Object.values(catalogue).filter(c => c.type === 'Warframe').map(c => c.image));
  let done = 0, failed = 0;
  await pool(need, 10, async url => {
    try {
      const buf = Buffer.from(await (await fetchRetry(url)).arrayBuffer());
      await sharp(buf).resize(large.has(url) ? 512 : 288, large.has(url) ? 512 : 288, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 74 }).toFile(path.join(dir, imageName(url)));
    } catch { failed++; }
    if (log && ++done % 250 === 0) console.log(`  ${done} of ${need.length} pictures`);
  });
  return { added: need.length - failed, failed };
}
