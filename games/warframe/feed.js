// Turns Warframe's public game feed into the common "snapshot" shape used by the core.
import { getJson } from '../../core/util.js';

export const FEED = 'https://api.warframe.com/cdn/worldState.php';
const DAY = 86400e3;
const ms = d => Number(d?.$date?.$numberLong ?? d?.$date ?? NaN);
export const itemKey = p => p.replace(/^\/Lotus\/StoreItems\//, '/Lotus/');

const PLACES = {
  MercuryHUB: 'Larunda Relay, Mercury', EarthHUB: 'Strata Relay, Earth', SaturnHUB: 'Kronia Relay, Saturn',
  PlutoHUB: 'Orcus Relay, Pluto', TennoConHUB2: 'TennoCon Relay',
};
const num = v => (Number.isFinite(v) && v > 0 ? v : null);
const price = (...pairs) => pairs.filter(([a]) => num(a)).map(([amount, currency]) => [amount, currency]);

export function normalise(w) {
  const out = { feedTime: w.Time * 1000, offers: [], standing: [], visits: [], next: {} };
  for (const t of w.VoidTraders ?? []) {
    const start = ms(t.Activation), end = ms(t.Expiry);
    // Halloween visits use a different in-game character, so label them separately.
    const label = /EvilBaro/.test(t.Character) ? 'Halloween visit' : /TennoCon/.test(t.Node) ? 'TennoCon visit' : null;
    const visit = { shop: 'baro', start, end, place: PLACES[t.Node] ?? null, label };
    if (t.Manifest?.length) {
      out.visits.push(visit);
      for (const i of t.Manifest) out.offers.push({ shop: 'baro', item: itemKey(i.ItemType), start, end, price: price([i.PrimePrice, 'ducats'], [i.RegularPrice, 'credits']) });
    }
    if (start > out.feedTime) out.next.baro = visit;
    else if (end > out.feedTime) out.current = { ...(out.current ?? {}), baro: visit };
  }
  for (const t of w.PrimeVaultTraders ?? []) {
    const start = ms(t.Activation), end = ms(t.Expiry);
    for (const i of t.Manifest ?? []) out.offers.push({ shop: 'prime', item: itemKey(i.ItemType), start, end, price: price([i.PrimePrice, 'regal'], [i.RegularPrice, 'aya']) });
    if (end > out.feedTime) out.next.prime = { shop: 'prime', start: end };
    // The feed also has a newer "PrimeLegendsManifest" list. It is left out: nothing in the feed says whether those packs are on sale yet.
    const always = new Map((t.EvergreenManifest ?? []).map(i => [itemKey(i.ItemType), i]));
    for (const [item, i] of always) out.standing.push({ shop: 'prime', item, price: price([i.PrimePrice, 'regal'], [i.RegularPrice, 'aya']) });
  }
  for (const d of w.DailyDeals ?? []) {
    out.offers.push({ shop: 'darvo', item: itemKey(d.StoreItem), start: ms(d.Activation), end: ms(d.Expiry), price: price([d.SalePrice, 'platinum']), was: num(d.OriginalPrice), off: num(d.Discount), stock: d.AmountTotal, sold: d.AmountSold });
    out.next.darvo = { shop: 'darvo', start: ms(d.Expiry) };
  }
  for (const f of w.FlashSales ?? []) {
    const start = ms(f.StartDate), end = ms(f.EndDate);
    // Skip entries the game hides, and "sales" that run for years (they are ordinary permanent items).
    if (f.HideFromMarket || !(end - start < 400 * DAY)) continue;
    out.offers.push({ shop: f.Discount ? 'sales' : 'market', item: itemKey(f.TypeName), start, end, price: price([f.PremiumOverride, 'platinum'], [f.RegularOverride, 'credits']), off: num(f.Discount) });
  }
  // The same item can be listed twice in one shop window; keep one.
  const seen = new Set();
  out.offers = out.offers.filter(o => { const k = `${o.shop}|${o.item}|${o.start}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return out;
}

// Backup source: a public service made for Warframe fan tools. It repeats the same feed in its own layout,
// so turn it back into the official layout and read both with the same code.
export const BACKUP = 'https://api.warframestat.us/pc';
export function fromBackup(b) {
  const d = t => ({ $date: { $numberLong: String(Date.parse(t)) } });
  const stock = l => (l ?? []).map(i => ({ ItemType: i.uniqueName, PrimePrice: i.ducats, RegularPrice: i.credits }));
  const node = l => Object.keys(PLACES).find(k => PLACES[k].split(',')[0] === (l ?? '').replace(/ \(.*/, ''));
  const w = {
    Time: Date.parse(b.timestamp) / 1000,
    VoidTraders: (b.voidTraders ?? [b.voidTrader]).map(t => ({ Activation: d(t.activation), Expiry: d(t.expiry), Character: t.character, Node: node(t.location), Manifest: stock(t.inventory) })),
    PrimeVaultTraders: [b.vaultTrader].map(t => ({ Activation: d(t.activation), Expiry: d(t.expiry), Manifest: stock(t.inventory) })),
    DailyDeals: b.dailyDeals.map(x => ({ StoreItem: x.uniqueName, Activation: d(x.activation), Expiry: d(x.expiry), Discount: x.discount, OriginalPrice: x.originalPrice, SalePrice: x.salePrice, AmountTotal: x.total, AmountSold: x.sold })),
    FlashSales: b.flashSales.map(x => ({ TypeName: x.uniqueName, StartDate: d(x.activation), EndDate: d(x.expiry), Discount: x.discount, PremiumOverride: x.premiumOverride, RegularOverride: x.regularOverride })),
  };
  const s = normalise(w);
  delete s.standing; // not included in the backup; the last known list is kept
  // The backup doesn't say which items the game hides. An unpriced item might be one of those,
  // so it only counts if we have already seen it listed by the official feed.
  s.unsure = s.offers.filter(o => o.shop === 'market' && !o.price.length);
  s.offers = s.offers.filter(o => !s.unsure.includes(o));
  return s;
}

export async function fetchSnapshot() {
  try { return await official(); } catch (e) {
    console.log(`  Official feed unavailable (${e.message}). Using the backup source.`);
    try { return fromBackup(await getJson(BACKUP)); } catch (b) { throw new Error(`Both sources failed. Official: ${e.message}. Backup: ${b.message}.`); }
  }
}

async function official() {
  const w = await getJson(FEED);
  for (const k of ['VoidTraders', 'PrimeVaultTraders', 'DailyDeals', 'FlashSales']) if (!Array.isArray(w[k])) throw new Error(`The game feed no longer has a "${k}" list, so its format has changed.`);
  return normalise(w);
}

// Warframe-specific sanity checks, on top of the generic ones in core/check.js.
export function validate(s) {
  const problems = [];
  const now = s.feedTime, live = id => s.offers.filter(o => o.shop === id && o.start <= now && o.end > now);
  if (!s.next.prime || !live('prime').length) problems.push('Prime Resurgence is empty, but it should always have stock.');
  if (s.current?.baro && !live('baro').length && now - s.current.baro.start > 30 * 60e3) problems.push("Baro Ki'Teer should be here, but the feed lists no stock for him.");
  if (!s.next.baro && !s.current?.baro) problems.push("The feed has no date for Baro Ki'Teer.");
  return problems;
}
