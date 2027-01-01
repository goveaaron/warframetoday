import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { record, appearances, offerId } from '../core/history.js';
import { check } from '../core/check.js';
import { normalise, validate, fromBackup } from '../games/warframe/feed.js';
import { slugs } from '../core/update.js';
import { serve } from '../core/serve.js';
const H = 3600e3, D = 24 * H, T = Date.UTC(2026, 0, 10);
const offer = (item, o = {}) => ({ shop: 'a', item, start: T - D, end: T + D, price: [[10, 'platinum']], ...o });
const snap = (offers, t = T) => ({ feedTime: t, offers, visits: [], next: {} });
const empty = () => ({ observedTo: 0, offers: [], visits: [] });
const d = t => ({ $date: { $numberLong: String(t) } });
const feed = () => ({ Time: T / 1000,
  VoidTraders: [{ Activation: d(T - H), Expiry: d(T + D), Character: "Baro'Ki Teel", Node: 'PlutoHUB', Manifest: [{ ItemType: '/Lotus/StoreItems/X', PrimePrice: 100, RegularPrice: 5000 }] }],
  PrimeVaultTraders: [{ Activation: d(T - D), Expiry: d(T + D), Manifest: [{ ItemType: '/Lotus/StoreItems/P', PrimePrice: 3 }, { ItemType: '/Lotus/StoreItems/R', RegularPrice: 1 }], EvergreenManifest: [] }],
  DailyDeals: [{ StoreItem: '/Lotus/StoreItems/G', Activation: d(T - H), Expiry: d(T + H), Discount: 50, OriginalPrice: 190, SalePrice: 95, AmountTotal: 150, AmountSold: 42 }],
  FlashSales: [
    { TypeName: '/Lotus/F', PremiumOverride: 40, StartDate: d(T - H), EndDate: d(T + D) },
    { TypeName: '/Lotus/Hidden', HideFromMarket: true, StartDate: d(T - H), EndDate: d(T + D) },
    { TypeName: '/Lotus/NoPrice', ShowInMarket: true, HideFromMarket: false, StartDate: d(T - H), EndDate: d(T + D) },
    { TypeName: '/Lotus/Forever', PremiumOverride: 40, StartDate: d(T - H), EndDate: d(T + 3000 * D) }] });

test('reads each Warframe seller with the right currency', () => {
  const by = Object.fromEntries(normalise(feed()).offers.map(o => [o.item, o]));
  assert.deepEqual(by['/Lotus/X'].price, [[100, 'ducats'], [5000, 'credits']]);
  assert.deepEqual(by['/Lotus/P'].price, [[3, 'regal']]);
  assert.deepEqual(by['/Lotus/R'].price, [[1, 'aya']]);
  assert.equal(by['/Lotus/G'].was, 190);
  assert.equal(by['/Lotus/F'].shop, 'market');
});
test('hidden and permanent items are not shown as limited', () => {
  const k = normalise(feed()).offers.map(o => o.item);
  assert.ok(!k.includes('/Lotus/Hidden') && !k.includes('/Lotus/Forever'));
});
test('a missing price stays missing', () => assert.deepEqual(normalise(feed()).offers.find(o => o.item === '/Lotus/NoPrice').price, []));
test('Baro here with no stock is reported as a problem', () => {
  const f = feed(); delete f.VoidTraders[0].Manifest; assert.match(validate(normalise(f)).join(), /no stock/);
});
test('seeing the same offer again does not count twice', () => {
  const h = empty(); record(h, snap([offer('x')])); record(h, snap([offer('x')], T + H)); assert.equal(h.offers.length, 1); assert.equal(h.offers[0].last, T + H);
});
test('older data can never overwrite newer data', () => {
  const h = empty(); record(h, snap([offer('x')])); record(h, snap([offer('y')], T - H)); assert.equal(h.offers.length, 1);
});
test('an item pulled early is marked, and unmarked if it returns', () => {
  const h = empty(); record(h, snap([offer('x'), offer('y')])); record(h, snap([offer('y')], T + H));
  const x = h.offers.find(o => o.item === 'x'); assert.ok(x.cut); assert.equal(appearances([x])[0].end, T);
  record(h, snap([offer('x'), offer('y')], T + 2 * H)); assert.ok(!x.cut);
});
test('not-yet-started offers are not recorded', () => { const h = empty(); record(h, snap([offer('x', { start: T + H })])); assert.equal(h.offers.length, 0); });
test('back-to-back sales count as one spell, separate sales as two', () => {
  assert.equal(appearances([offer('x', { start: T, end: T + D }), offer('x', { start: T + D, end: T + 2 * D })]).length, 1);
  assert.equal(appearances([offer('x', { start: T, end: T + D }), offer('x', { start: T + 9 * D, end: T + 10 * D })]).length, 2);
});
test('safety checks catch bad feeds', () => {
  const h = empty(); record(h, snap(Array.from({ length: 40 }, (_, i) => offer('i' + i))));
  assert.deepEqual(check(snap([offer('x')]), empty(), [], T), []);
  assert.match(check(snap([]), h, [], T).join(), /no items/);
  assert.match(check(snap([offer('x')]), h, [], T).join(), /fell from 40/);
  assert.match(check(snap([offer('x')]), empty(), [], T + 9 * H).join(), /hours old/);
  assert.match(check(snap([offer('x', { price: [[NaN, 'platinum']] })]), empty(), [], T).join(), /broken/);
  assert.match(check(snap([offer('x')], NaN), empty(), [], T).join(), /time stamp/);
});
test('page addresses are unique and never change', () => {
  const c = { a: { name: 'Same Name' }, b: { name: 'Same Name' }, c: { name: null } }; slugs(c);
  assert.equal(new Set(Object.values(c).map(x => x.slug)).size, 3); const was = c.a.slug; c.d = { name: 'Same Name' }; slugs(c); assert.equal(c.a.slug, was);
});
test('the backup source gives the same result, and never adds items that may be hidden', () => {
  const i = t => new Date(t).toISOString();
  const b = fromBackup({ timestamp: i(T),
    voidTraders: [{ activation: i(T - H), expiry: i(T + D), character: "Baro Ki'Teer", location: 'Orcus Relay (Pluto)', inventory: [{ uniqueName: '/Lotus/StoreItems/X', ducats: 100, credits: 5000 }] }],
    vaultTrader: { activation: i(T - D), expiry: i(T + D), inventory: [{ uniqueName: '/Lotus/StoreItems/P', ducats: 3, credits: null }, { uniqueName: '/Lotus/StoreItems/R', ducats: null, credits: 1 }] },
    dailyDeals: [{ uniqueName: '/Lotus/StoreItems/G', activation: i(T - H), expiry: i(T + H), discount: 50, originalPrice: 190, salePrice: 95, total: 150, sold: 42 }],
    flashSales: [{ uniqueName: '/Lotus/F', premiumOverride: 40, activation: i(T - H), expiry: i(T + D) }, { uniqueName: '/Lotus/NoPrice', isShownInMarket: true, activation: i(T - H), expiry: i(T + D) }] });
  const a = normalise(feed()); assert.deepEqual(b.offers, a.offers.filter(o => o.item !== '/Lotus/NoPrice')); assert.deepEqual(b.visits, a.visits);
  const h = empty(); record(h, b); assert.ok(!h.offers.some(o => o.item === '/Lotus/NoPrice'));
  const g = empty(); record(g, a); b.feedTime += H; record(g, b); const o = g.offers.find(o => o.item === '/Lotus/NoPrice'); assert.ok(!o.cut); assert.equal(o.last, T + H);
});
test('a broken feed keeps old data, alerts once on the second failure, then reports recovery', async t => {
  // Runs against a throwaway copy so real data is never touched.
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'shop-')); const root = new URL('..', import.meta.url).pathname;
  for (const p of ['core', 'package.json']) await fs.cp(path.join(root, p), path.join(tmp, p), { recursive: true });
  await fs.symlink(path.join(root, 'node_modules'), path.join(tmp, 'node_modules'));
  await fs.mkdir(path.join(tmp, 'games/demo'), { recursive: true });
  await fs.writeFile(path.join(tmp, 'games/demo/game.js'), `export default { id:'demo', gameName:'Demo', siteName:'Demo', siteUrl:'https://x.test', description:'d', publisher:'P.', sourceNote:'s', recordsFrom:'now', shops:[{id:'a',name:'Shop A',blurb:'',accent:'#336699',page:'a'}], currencies:{platinum:{name:'P',short:'coins'}}, ads:{head:'',store:'',item:''}, windowTitle:()=>'' , refreshCatalogue: async k => Object.fromEntries(k.map(x => [x, x==='mystery' ? {name:null} : { name: '<b>'+x+'</b>', type:'Hat', image:null }])) }`);
  const http = await import('node:http'); const got = [];
  const hook = http.createServer((q, r) => { let b = ''; q.on('data', c => b += c).on('end', () => { got.push(q.headers.title); r.end(); }); }); await new Promise(r => hook.listen(0, r));
  process.env.ALERT_URL = `http://localhost:${hook.address().port}/x`; t.after(() => { hook.close(); delete process.env.ALERT_URL; return fs.rm(tmp, { recursive: true }); });
  const { updateGame } = await import(path.join(tmp, 'core/update.js')); const { buildGame } = await import(path.join(tmp, 'core/build.js'));
  const file = path.join(tmp, 'games/demo/data/history.json');
  assert.ok((await updateGame('demo', { fetcher: async () => snap([offer('x'), offer('mystery', { price: [] })]), clock: T })).ok);
  const before = await fs.readFile(file, 'utf8'); const bad = { fetcher: async () => { throw new Error('down'); }, clock: T + H };
  await updateGame('demo', bad); assert.equal(got.length, 0);
  await updateGame('demo', bad); await updateGame('demo', bad); assert.equal(got.length, 1); assert.match(got[0], /stopped/);
  assert.equal(await fs.readFile(file, 'utf8'), before);
  await buildGame('demo', { now: T + H }); const html = await fs.readFile(path.join(tmp, 'dist/demo/index.html'), 'utf8');
  assert.match(html, /&lt;b&gt;x/); assert.ok(!html.includes('<b>x')); assert.match(html, /Unidentified item/); assert.match(html, /Price not published/); assert.match(html, new RegExp(`data-checked="${T}"`));
  await updateGame('demo', { fetcher: async () => snap([offer('x')], T + 2 * H), clock: T + 2 * H }); assert.match(got[1], /working again/);
});
test('the real site: every internal link and picture exists, dates make sense', async () => {
  const root = new URL('../dist/warframe/', import.meta.url).pathname; const missing = new Set(); let n = 0;
  const all = (await fs.readdir(root, { recursive: true })); const have = new Set(all.map(f => '/' + f));
  for (const f of all.filter(f => f.endsWith('.html'))) { n++; const h = await fs.readFile(path.join(root, f), 'utf8'); assert.ok(!/undefined|NaN|\[object|Invalid Date/.test(h), f); for (const [, u] of h.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) { const p = u.endsWith('/') ? u + 'index.html' : u; if (!have.has(p)) missing.add(u); } }
  assert.ok(n > 2000); assert.deepEqual([...missing], []);
});
test('the local server cannot be tricked into showing other files', async () => {
  const s = await serve(new URL('../dist/warframe', import.meta.url).pathname, 0); const base = `http://127.0.0.1:${s.address().port}`;
  const http = await import('node:http'); const get = p => new Promise(r => http.get(base, { path: p }, x => { r(x.statusCode); x.resume(); }));
  assert.equal(await get('/'), 200); assert.equal(await get('/nope/'), 404); assert.ok([403, 404].includes(await get('/..%2f..%2fpackage.json'))); s.close(); s.closeAllConnections();
});

test('price facts compare like with like and stay silent without enough data', async () => {
  const { priceStats, usualWait, monthly } = await import('../core/stats.js');
  const D = 86400e3, o = (d, n, c = 'platinum', shop = 'a') => ({ shop, start: d * D, end: (d + 1) * D, price: [[n, c]] });
  const s = priceStats([o(1, 10), o(5, 3, 'aya'), o(9, 8), { shop: 'a', start: 12 * D, end: 13 * D }]);
  assert.deepEqual([s.now, s.before, s.low, s.high, s.currency], [8, 10, 8, 10, 'platinum']);
  assert.equal(priceStats([{ start: 1, end: 2 }]), null);
  assert.equal(priceStats([o(1, 10)]).before, null);
  const a = d => ({ start: d * D, end: (d + 1) * D });
  assert.equal(usualWait([a(30), a(20), a(10)]), null);
  assert.deepEqual(usualWait([a(40), a(30), a(20), a(1)]), { days: 9, waits: 3 });
  assert.equal(usualWait([a(40), a(30), a(20), a(1)], 15 * D), null);
  const m = monthly([o(33, 1), o(34, 1, 'aya', 'b')], 10 * D, 70 * D);
  assert.deepEqual(m.map(x => x.total), [2]);
});

test('the calendar, feed and open data are valid and never invent a visit', async () => {
  const os = await import('node:os'), out = await fs.mkdtemp(path.join(os.tmpdir(), 'follow-'));
  const { buildGame } = await import('../core/build.js'); await buildGame('warframe', { out });
  const ics = await fs.readFile(path.join(out, 'baro.ics'), 'utf8'), state = JSON.parse(await fs.readFile('games/warframe/data/state.json', 'utf8'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
  const starts = [...ics.matchAll(/DTSTART:(\d{8}T\d{6}Z)/g)].map(m => m[1]), next = state.snapshot.next?.baro?.start;
  const stamp = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '');
  assert.ok(starts.every(t => t <= stamp(Date.now()) || t === stamp(next)));
  const feed = await fs.readFile(path.join(out, 'feed.xml'), 'utf8'); assert.equal(feed.match(/<entry>/g).length, feed.match(/<\/entry>/g).length);
  const store = JSON.parse(await fs.readFile(path.join(out, 'store.json'), 'utf8')); assert.ok(store.items.every(i => i.name && i.seller && i.until));
  await fs.rm(out, { recursive: true });
});
test('announcements carry an official link and name real items', async () => {
  const notices = (await import('../games/warframe/notices.js')).default, { items } = JSON.parse(await fs.readFile('games/warframe/data/catalogue.json', 'utf8'));
  const names = new Set(Object.values(items).flatMap(c => [c.name, ...(c.contents ?? []).map(x => x.name)]));
  for (const n of notices) { assert.ok(n.source.startsWith('https://www.warframe.com/')); assert.ok(n.kind === 'permanent' || n.to > n.from); for (const i of n.items) assert.ok(names.has(i), i); }
});

test('TennoCon and gaps never count as regular Baro visits', async () => {
  const h = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../games/warframe/data/history.json', import.meta.url), 'utf8'));
  const { insights } = await import('../core/insights.js'), game = (await import('../games/warframe/game.js')).default;
  const size = Map.groupBy(h.offers.filter(o => o.shop === 'baro'), o => o.start), bulk = o => size.get(o.start)?.length > 200;
  const v = insights({ game, history: h, items: new Map(), info: new Map(), cat: {}, url: () => null, nameOf: k => k, live: [], notices: [], bulk, endOf: o => o.end, now: Date.now() }).visits.map(([t]) => t);
  assert.ok(v.every(t => size.get(t).length < 200));
  // No unexplained hole: regular visits are never more than three weeks apart.
  for (let n = 1; n < v.length; n++) assert.ok(v[n] - v[n - 1] < 22 * 86400e3, new Date(v[n]).toISOString());
});
