// The record of every offer: { shop, item, start, end, first, last, price, ... }.
// first/last = when WE first and last saw it. "cut" = it vanished before its advertised end.
import path from 'node:path';
import { gameDir, readJson, writeSafe } from './util.js';
const file = id => path.join(gameDir(id), 'data', 'history.json');
export const offerId = o => `${o.shop}|${o.item}|${o.start}`;

export async function loadHistory(id) { return readJson(file(id), { observedTo: 0, offers: [], visits: [] }); }
export async function saveHistory(id, h) {
  const rows = a => '[\n' + a.map(x => JSON.stringify(x)).join(',\n') + '\n]';
  await writeSafe(file(id), `{"observedTo":${h.observedTo},\n"visits":${rows(h.visits)},\n"offers":${rows(h.offers)}}\n`);
}

// Fold one snapshot into the record. Returns what changed.
export function record(h, snap) {
  const t = snap.feedTime;
  if (t <= h.observedTo) return { added: 0, ended: 0 };
  const byId = h.index ??= new Map(h.offers.map(o => [offerId(o), o]));
  Object.defineProperty(h, 'index', { enumerable: false, writable: true, value: byId });
  const now = new Set(); let added = 0, ended = 0;
  for (const o of snap.offers) {
    if (o.start > t) continue; // announced, not on sale yet
    const k = offerId(o); now.add(k);
    const old = byId.get(k);
    if (old) { Object.assign(old, o, { first: old.first, last: t }); delete old.cut; }
    else { const n = { ...o, first: t, last: t }; for (const p of Object.keys(n)) if (n[p] == null) delete n[p]; h.offers.push(n); byId.set(k, n); added++; }
  }
  for (const o of snap.unsure ?? []) { const k = offerId(o), old = byId.get(k); if (old && old.last === h.observedTo) { old.last = t; now.add(k); } }
  for (const o of h.offers) if (o.last === h.observedTo && !now.has(offerId(o)) && o.end > t) { o.cut = true; ended++; }
  for (const v of snap.visits ?? []) if (v.start <= t && !h.visits.some(x => x.shop === v.shop && x.start === v.start)) h.visits.push(v);
  h.observedTo = t;
  return { added, ended };
}
export const endOf = o => (o.cut ? o.last : o.end);

// Join offers that touch or overlap in one shop, so a re-listed item is not counted twice.
export function appearances(offers) {
  const out = [];
  for (const o of [...offers].sort((a, b) => a.shop.localeCompare(b.shop) || a.start - b.start)) {
    const p = out.at(-1);
    if (p && p.shop === o.shop && o.start <= p.end + 3600e3) { p.end = Math.max(p.end, endOf(o)); p.offers.push(o); }
    else out.push({ shop: o.shop, start: o.start, end: endOf(o), offers: [o] });
  }
  return out.sort((a, b) => b.start - a.start);
}
