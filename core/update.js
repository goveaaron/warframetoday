import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gameDir, gameIds, loadGame, readJson, writeSafe } from './util.js';
import { loadHistory, saveHistory, record, offerId } from './history.js';
import { check } from './check.js';
import { alert } from './alerts.js';
import { syncImages } from './images.js';
const WEEK = 7 * 86400e3;

export function slugs(catalogue) {
  const used = new Set(Object.values(catalogue).map(c => c.slug).filter(Boolean));
  for (const [key, c] of Object.entries(catalogue)) {
    if (c.slug) continue;
    const base = (c.name ?? 'unidentified ' + key.split('/').pop()).normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    let s = base, n = 2; while (used.has(s)) s = `${base}-${n++}`;
    used.add(s); c.slug = s;
  }
}

export async function updateGame(id, { fetcher, clock = Date.now() } = {}) {
  const game = await loadGame(id), dir = path.join(gameDir(id), 'data');
  const stateFile = path.join(dir, 'state.json'), catFile = path.join(dir, 'catalogue.json');
  const state = await readJson(stateFile, { failures: 0 });
  const history = await loadHistory(id);
  const wasOk = state.ok;
  let changed = false, raised = false;
  try {
    const snap = await (fetcher ?? game.fetchSnapshot)();
    const problems = check(snap, history, game.validate?.(snap) ?? [], clock);
    if (problems.length) throw new Error(problems.join(' '));
    const r = record(history, snap); changed = r.added + r.ended > 0;

    // Look items up when something new appears, and refresh everything weekly.
    const cat = await readJson(catFile, { checked: 0, items: {} });
    const keys = new Set([...history.offers.map(o => o.item), ...(snap.standing ?? []).map(s => s.item)]);
    const missing = [...keys].filter(k => !cat.items[k]);
    if (missing.length || clock - cat.checked > WEEK) {
      try {
        const fresh = await game.refreshCatalogue([...keys]);
        for (const [k, v] of Object.entries(fresh)) if (v.name || !cat.items[k]?.name) cat.items[k] = { ...v, slug: v.name && !cat.items[k]?.name ? undefined : cat.items[k]?.slug };
        cat.checked = clock; changed = true;
        slugs(cat.items);
      } catch (e) {
        for (const k of missing) cat.items[k] = { name: null };
        slugs(cat.items); cat.checked = 0;
        await alert(`${game.siteName}: item names are out of date`, `The store itself is fine. New items show as "Unidentified item" until this fixes itself. ${e.message}`);
      }
      await writeSafe(catFile, JSON.stringify(cat, null, 1));
    }
    const pics = await syncImages(id, cat.items); if (pics.added) changed = true;
    await saveHistory(id, history);
    if (state.alerted) await alert(`${game.siteName}: working again`, 'Updates have recovered. Nothing for you to do.');
    const { offers, unsure, ...rest } = snap;
    rest.standing ??= state.snapshot?.standing ?? [];
    Object.assign(state, { ok: true, failures: 0, alerted: false, lastGood: clock, problem: null, snapshot: { ...rest, live: offers.map(offerId) } });
    const unnamed = snap.offers.filter(o => !cat.items[o.item]?.name).length;
    console.log(`${game.siteName}: OK. ${snap.offers.length} items on sale, ${r.added} new${unnamed ? `, ${unnamed} not identified yet` : ''}${pics.failed ? `, ${pics.failed} pictures missing` : ''}.`);
  } catch (e) {
    state.ok = false; state.failures++; state.problem = e.message;
    console.error(`${game.siteName}: update failed (${state.failures} in a row). ${e.message}`);
    // One failed check is usually a blip, so only raise the alarm on the second.
    if (state.failures >= 2 && !state.alerted) { state.alerted = true; raised = true; await alert(`${game.siteName}: store updates have stopped`, `${e.message} The site is still up, showing the last good data and a warning.`); }
  }
  await writeSafe(stateFile, JSON.stringify(state));
  return { ok: state.ok, changed: changed || !state.ok || wasOk === false, raised, state };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let changed = false, broken = false;
  for (const id of await gameIds()) { const r = await updateGame(id); changed ||= r.changed; broken ||= r.raised; }
  if (process.env.GITHUB_OUTPUT) await (await import('node:fs/promises')).appendFile(process.env.GITHUB_OUTPUT, `changed=${changed}\nbroken=${broken}\n`);
}
