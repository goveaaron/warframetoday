// Generic safety checks. If any fail, the new data is thrown away and the last good data stays up.
export function check(snap, history, extra = [], clock = Date.now()) {
  const p = [...extra];
  if (!Number.isFinite(snap.feedTime)) return ['The feed has no valid time stamp.'];
  if (clock - snap.feedTime > 3 * 3600e3) p.push(`The feed is ${Math.round((clock - snap.feedTime) / 3600e3)} hours old.`);
  if (snap.feedTime - clock > 3600e3) p.push('The feed claims to be from the future.');
  if (!snap.offers.length) p.push('The feed has no items at all.');
  const bad = snap.offers.filter(o => !o.item || !Number.isFinite(o.start) || !Number.isFinite(o.end) || o.end <= o.start || (o.price ?? []).some(([a]) => !Number.isFinite(a) || a <= 0));
  if (bad.length) p.push(`${bad.length} item(s) have broken dates or prices.`);
  const before = history.offers.filter(o => o.last === history.observedTo && o.end > snap.feedTime).length;
  const after = snap.offers.filter(o => o.start <= snap.feedTime && o.end > snap.feedTime).length;
  if (before >= 20 && after < before * 0.4) p.push(`Items on sale fell from ${before} to ${after} with no reset to explain it.`);
  return p;
}
