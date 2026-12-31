// Price and timing facts worked out from the record. Nothing here is a guess: too little data gives null.
const DAY = 86400e3;
const priced = offers => offers.filter(o => o.price?.length).sort((a, b) => a.start - b.start);
// Compares only the main currency, and only with earlier sales in that same currency.
export function priceStats(offers) {
  const all = priced(offers); if (!all.length) return null;
  const last = all.at(-1), cur = last.price[0][1], same = all.filter(o => o.price[0][1] === cur), v = same.map(o => o.price[0][0]);
  const before = same.filter(o => o.start < last.start).at(-1);
  return { currency: cur, now: v.at(-1), low: Math.min(...v), high: Math.max(...v), lowAt: same.findLast(o => o.price[0][0] === Math.min(...v)).start, before: before?.price[0][0] ?? null, beforeAt: before?.start ?? null, seen: v.length };
}
// The usual wait between sales: the middle value, from the well-recorded period, and only with three waits or more.
export function usualWait(appearances, since = 0) {
  const w = []; for (let n = 0; n < appearances.length - 1; n++) { const older = appearances[n + 1]; if (older.end >= since) w.push((appearances[n].start - older.end) / DAY); }
  if (w.length < 3) return null;
  w.sort((a, b) => a - b); const m = w.length >> 1; return { days: Math.round(w.length % 2 ? w[m] : (w[m - 1] + w[m]) / 2), waits: w.length };
}
// How many offers each seller started in each full month.
export function monthly(offers, since, now) {
  const out = []; const d = new Date(since); let y = d.getUTCFullYear(), m = d.getUTCMonth() + (d.getUTCDate() > 1 ? 1 : 0);
  for (; Date.UTC(y, m + 1) <= now; m++) out.push({ t: Date.UTC(y, m), end: Date.UTC(y, m + 1), by: {}, total: 0 });
  for (const o of offers) { const b = out.find(q => o.start >= q.t && o.start < q.end); if (b) { b.by[o.shop] = (b.by[o.shop] ?? 0) + 1; b.total++; } }
  return out;
}
