// Turns the saved data into a finished website in dist/<game>/.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { insights } from './insights.js';
import { ROOT, gameDir, gameIds, loadGame, readJson, writeSafe, pool } from './util.js';
import { loadHistory, appearances, endOf } from './history.js';
import { imageName } from './images.js';
import { priceStats, usualWait, monthly } from './stats.js';

const DAY = 86400e3;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dfmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const day = t => dfmt.format(t).replace('Sept', 'Sep');
const iso = t => new Date(t).toISOString();
const time = (t, cls = '') => `<time datetime="${iso(t)}"${cls && ` class="${cls}"`}>${day(t)}</time>`;
const left = t => `<span data-left="${t}">until ${day(t)}</span>`;
// Reads correctly without JavaScript ("Leaves on 7 Jan 2027"); the page script turns it into "Leaves in 6 days".
const leaving = t => `<span data-leaves="${t}">Leaves on ${day(t)}</span>`;
const apart = ms => { const d = Math.floor(ms / DAY); return d >= 730 ? plural(Math.floor(d / 365), 'year') : d > 60 ? plural(Math.round(d / 30.4), 'month') : plural(d, 'day'); };
const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n.toLocaleString('en-GB')} times`);
const flatSlug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const plural = (n, w) => `${n.toLocaleString('en-GB')} ${w}${n === 1 ? '' : 's'}`;

export async function buildGame(id, { out = path.join(ROOT, 'dist', id), now = Date.now() } = {}) {
  const game = await loadGame(id), dir = gameDir(id);
  const history = await loadHistory(id);
  const cat = (await readJson(path.join(dir, 'data', 'catalogue.json'), { items: {} })).items;
  for (const [k, c] of Object.entries(cat)) { c.type = game.retype?.(k, c) ?? c.type ?? ''; c.contents = c.contents?.filter(x => !/fusionbundle$/i.test(x.name)); }
  const state = await readJson(path.join(dir, 'data', 'state.json'), {});
  if (!state.lastGood) throw new Error(`${game.siteName} has no store data yet. Run "npm run update" while online first.`);
  const files = new Set(await fs.readdir(path.join(dir, 'images')).catch(() => []));
  const shop = Object.fromEntries(game.shops.map(s => [s.id, s]));
  const cssV = (await fs.stat(path.join(ROOT, 'core/assets/site.css'))).mtimeMs.toString(36) + (await fs.stat(path.join(ROOT, 'core/assets/site.js'))).mtimeMs.toString(36);

  const pic = url => { const n = url && imageName(url); return n && files.has(n) ? `/img/${n}` : null; };
  const imgOf = c => pic(c.image) ?? (c.contents ?? []).map(x => pic(x.image)).find(Boolean) ?? null;
  const nameOf = k => cat[k]?.name ?? 'Unidentified item';
  const price = p => (p?.length ? p.map(([a, c]) => `<span class="p c-${c}">${a.toLocaleString('en-GB')} ${esc(game.currencies[c].short.replace(/s$/, a === 1 ? '' : 's'))}</span>`).join(' ') : '<span class="p none">Price not published</span>');

  // Group everything we know by item.
  const items = new Map();
  for (const o of history.offers) { if (!items.has(o.item)) items.set(o.item, []); items.get(o.item).push(o); }
  const live = history.offers.filter(o => o.last === history.observedTo && o.start <= now && o.end > now);
  const liveBy = Map.groupBy(live, o => o.item);
  const standing = state.snapshot.standing ?? [];
  const info = new Map([...items].map(([k, offers]) => { const a = appearances(offers); return [k, { key: k, c: cat[k] ?? {}, a, on: liveBy.get(k) ?? [], name: nameOf(k) }]; }));
  const known = [...info.values()].filter(i => i.c.name);
  const twins = Map.groupBy(known, i => i.c.name), typeSlug = t => flatSlug(t || 'other');
  const full = i => { const t = twins.get(i.c.name); return t.length > 1 && new Set(t.map(x => x.c.type)).size > 1 && i.c.type ? `${i.name} (${i.c.type})` : i.name; };
  const url = k => (cat[k]?.name && items.has(k) ? `/item/${cat[k].slug}/` : null);

  // A bundle without its own picture shows up to three of the things inside it.
  const partsOf = c => (pic(c.image) || !c.contents ? [] : [...new Set(c.contents.filter(x => !/glyph|booster/i.test(x.name)).map(x => pic(x.image)).filter(Boolean))].slice(0, 3));
  const one = (s, eager, alt = '') => `<img src="${s}" alt="" width="288" height="288"${eager ? (eager === 'top' ? ' fetchpriority="high"' : '') : ' loading="lazy"'} decoding="async">`.replace('alt=""', `alt="${esc(alt)}"`);
  const picture = (c, eager, alt) => { const m = partsOf(c); if (m.length > 1) return `<span class="multi m${m.length}">${m.map(s => one(s, eager)).join('')}</span>`; const s = imgOf(c); return s ? one(s, eager, alt) : `<span class="nopic">${esc(c.type || 'Item')}<small>No picture available</small></span>`; };
  const month = t => new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(t).replace('Sept', 'Sep');
  const star = k => `<button class="star" data-s="${cat[k].slug}" aria-pressed="false" aria-label="Watch ${esc(nameOf(k))}"></button>`;
  function tile(o, { eager, when = 'left', sameEnd, big, small, wide, history } = {}) {
    const i = info.get(o.item), c = cat[o.item] ?? {}, u = url(o.item);
    const before = i?.a.find(x => x.start < o.start - 1), away = before ? o.start - before.end : 0, stock = when === 'left' && o.stock ? Math.max(0, o.stock - (o.sold ?? 0)) : null;
    const bits = [];
    if (when === 'left' && !sameEnd && !wide) bits.push(`<b>${left(o.end)}</b>`);
    if (stock !== null && !wide) bits.push(`${stock} of ${o.stock} left`);
    if (history) { const l = lastHere(o); if (o.start >= game.solidFrom) bits.push(l ? `Last here ${day(l.start)}` : earlier(o).length ? 'Only at TennoCon before' : 'New to our records'); }
    else if (when === 'left' && !small && away > 120 * DAY) bits.push(`${bits.length ? 'back' : 'Back'} after ${apart(away)}`);
    const deal = wide ? `<span class="stock">${stock !== null ? `<i style="--v:${Math.round((stock / o.stock) * 100)}%"></i>${stock} of ${o.stock} left` : ''}</span><span class="until">Changes in <b data-count="${o.end}">${day(o.end)}</b></span>` : '';
    return `<li class="tile${big ? ' big' : ''}${wide ? ' wide' : ''}"${when === 'left' ? ` data-end="${o.end}"` : ''}>${u ? `<a class="card" href="${u}">` : '<div class="card">'}<span class="halo"></span><span class="body"><span class="foil"></span><span class="art">${picture(c, eager)}</span></span>${o.off ? `<b class="off">-${o.off}%</b>` : ''}<span class="txt"><strong>${esc(nameOf(o.item))}</strong>${small ? '' : `<span class="cost">${price(o.price)}${o.was ? ` <s>${o.was}</s>` : ''}</span>`}${c.type && !nameOf(o.item).toLowerCase().includes(c.type.toLowerCase()) ? `<span class="type">${esc(c.type)}</span>` : ''}${bits.length ? `<span class="seen">${bits.join(', ')}</span>` : ''}${deal}</span>${u ? `</a>${star(o.item)}` : '</div>'}</li>`;
  }
  // The same seller's visit before this one, if we have it on record.
  // Once a year a trader brings nearly everything (TennoCon). Counting it would make every item look recent.
  const sizes = new Map(); for (const o of history.offers) { const k = `${o.shop} ${o.start}`; sizes.set(k, (sizes.get(k) ?? 0) + 1); }
  const bulk = o => o.shop === 'baro' && sizes.get(`${o.shop} ${o.start}`) > 200;
  const earlier = o => items.get(o.item)?.filter(q => q.shop === o.shop && q.start < o.start - DAY) ?? [];
  const lastHere = o => earlier(o).filter(q => !bulk(q)).sort((a, b) => b.start - a.start)[0];
  const grid = (list, opt) => `<ul class="grid${opt?.small ? ' small' : ''}">${list.map((o, n) => tile(o, { ...opt, big: n < (opt?.lead ?? 0), eager: opt?.eager && (n < 2 ? 'top' : n < 6) })).join('')}</ul>`;

  const entry = (k, note) => { const c = cat[k] ?? {}, u = url(k), im = imgOf(c), x = `${im ? `<img src="${im}" alt="" width="52" height="52" loading="lazy">` : '<span class="ph"></span>'}<span>${esc(nameOf(k))}<small>${note}</small></span>`; return `<li>${u ? `<a href="${u}">${x}</a>` : `<div>${x}</div>`}</li>`; };
  // How many of a trader's well-recorded visits included an item.
  const starts = Object.fromEntries(game.shops.map(q => [q.id, new Set(history.offers.filter(o => o.shop === q.id && o.start >= game.solidFrom && !bulk(o)).map(o => o.start))]));
  const share = (k, id) => { const all = starts[id].size, n = new Set(items.get(k).filter(o => o.shop === id && o.start >= game.solidFrom && !bulk(o)).map(o => o.start)).size; return { n, all }; };
  const css = (await fs.readFile(path.join(ROOT, 'core/assets/site.css'), 'utf8')).replace(/\/\*[^]*?\*\//g, '').replace(/\n\s*/g, '\n');
  const pages = [];
  function page(p, { title, desc, body, cls = '', index = true, image, mod }) {
    pages.push({ p, index, mod });
    const nav = [['/', 'Store'], ['/prices/', 'Prices'], ...game.shops.filter(s => s.page).map(s => [`/${s.page}/`, s.name]), ['/items/', 'All items']];
    const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${game.siteUrl}${p}">${index ? '' : '<meta name="robots" content="noindex">'}<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:site_name" content="${esc(game.siteName)}"><meta property="og:url" content="${game.siteUrl}${p}"><meta property="og:type" content="website"><meta property="og:image" content="${game.siteUrl}${image ?? '/share.png'}"><meta name="twitter:card" content="${image ? 'summary' : 'summary_large_image'}"><meta name="theme-color" content="#0f0e0c"><link rel="alternate" type="application/atom+xml" title="${esc(game.siteName)}" href="/feed.xml"><link rel="icon" href="/icon.svg"><link rel="preload" href="/saira.woff2" as="font" type="font/woff2" crossorigin>${p === '/' ? `<style>${css}</style>` : `<link rel="stylesheet" href="/site.css?${cssV}">`}<script type="speculationrules">{"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script><script>{const h=document.documentElement;h.classList.add("fx");setTimeout(()=>window.fxReady||h.classList.remove("fx"),3000)}</script><script src="/site.js?${cssV}" defer onerror="document.documentElement.classList.remove('fx')"></script>${game.ads.head}${game.counter ? `<script data-goatcounter="https://${game.counter}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>` : ''}</head>
<body class="${cls}" data-checked="${state.lastGood}"><a class="skip" href="#main">Skip to content</a>
<header><div class="wrap bar"><a class="logo" href="/"><svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#d0b070" stroke-width="2.200"><path d="M20.500 6.500 16 2 2 16l14 14 14-14-4.500-4.500"/><path d="M16 9.500V16l8.500-8.500"/></svg>${esc(game.siteName)}</a>
<nav aria-label="Main">${nav.map(([h, n]) => `<a href="${h}"${h === p ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('')}</nav>
<form class="find" action="/items/" role="search"><label class="vh" for="q">Search every item</label><input id="q" name="q" type="search" placeholder="Search ${known.length.toLocaleString('en-GB')} items" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list"><ul id="hits" role="listbox" hidden></ul></form><a class="mine" href="/watchlist/" aria-label="Your watchlist"><i></i><b hidden></b></a></div></header>
<div id="stale" class="stale" role="status" hidden></div>
<main id="main">${body}</main>
<footer><div class="wrap"><p><strong>${esc(game.siteName)}</strong> is an unofficial fan site. It is not made, endorsed or sponsored by ${esc(game.publisher)} ${esc(game.gameName)} and all item pictures belong to ${esc(game.publisher)}</p><p><a href="/follow/">Calendar and feeds</a> &nbsp; <a href="/about/">Where the data comes from</a></p></div></footer></body></html>`;
    return writeSafe(path.join(out, p, p.endsWith('/') ? 'index.html' : ''), html);
  }

  await fs.mkdir(out, { recursive: true });

  // ---------- Store front ----------
  const byShop = Map.groupBy(live, o => o.shop);
  const next = state.snapshot.next ?? {}, current = state.snapshot.current ?? {};
  const events = [];
  for (const s of game.shops) {
    const n = next[s.id], list = byShop.get(s.id) ?? [];
    if (list.length && s.id !== 'market' && s.id !== 'sales') events.push({ s, t: Math.min(...list.map(o => o.end)), label: s.ends ?? 'leaves in' });
    else if (n && n.start > now) events.push({ s, t: n.start, label: 'lands in', place: n.place });
  }
  events.sort((a, b) => a.t - b.t);
  const clock = e => `<a class="clock" href="#${e.s.id}" style="--c:${e.s.accent}"><span>${esc(e.s.name)} ${e.label}</span><b${e.t - Date.now() > 864e5 ? ' class="d"' : ''} data-count="${e.t}">${day(e.t)}</b><small>${time(e.t, 'dt')}${e.place ? `, ${esc(e.place)}` : ''}</small></a>`;
  // Best-looking things first: whole Warframes, then packs, then the rest.
  const rank = o => { const t = cat[o.item]?.type; return t === 'Warframe' ? 0 : t === 'Bundle' ? 1 : /weapon|Companion/i.test(t) ? 2 : /Skin|Syandana|Armour|Ephemera/.test(t) ? 3 : /Glyph|Relic|Item/.test(t) ? 5 : 4; };
  const cheap = live.filter(o => o.price?.length === 1 && o.price[0][1] === 'credits' && o.price[0][0] === 1);
  const cheapEnd = cheap.length && Math.min(...cheap.map(o => o.end)), free = cheap.filter(o => o.end === cheapEnd);
  const blocks = [];
  const leaves = t => ` <span class="ends" data-end="${t}">${leaving(t)}</span>`;
  const fold = (g, n, opt) => (g.length <= n + 6 ? grid(g, opt) : `${grid(g.slice(0, n), opt)}<details><summary>Show ${g.length - n} more</summary>${grid(g.slice(n), { ...opt, lead: 0, eager: false })}</details>`);
const fresh = g => { const n = g.filter(o => !info.get(o.item)?.a.some(x => x.start < o.start - 1)).length; return !n ? '' : n === g.length ? (n === 1 ? ' New to our records.' : ` All ${n} are new to our records.`) : ` ${n} of ${g.length} ${n === 1 ? 'is' : 'are'} new to our records.`; };
  for (const s of game.shops) {
    const all = byShop.get(s.id) ?? [], list = (s.id === 'market' && free.length >= 6 ? all.filter(o => !free.includes(o)) : all).sort((a, b) => rank(a) - rank(b)), n = next[s.id];
    const more = s.page ? `<a class="more" href="/${s.page}/">Past stock</a>` : s.id === 'darvo' ? '<a class="more" href="/darvo/">Is it a good price?</a>' : '';
    if (list.length) {
      const groups = s.id === 'market' ? [...Map.groupBy(list, o => o.end)].sort((a, b) => a[0] - b[0]) : [[0, list]];
      groups.forEach(([, g], k) => { const same = new Set(g.map(o => o.end)).size === 1 && g.length > 1; blocks.push({ s, id: k ? `${s.id}-${k + 1}` : s.id, n: g.length, name: s.name, small: s.small, html: `<div class="sh"><h2>${esc(s.name)}</h2>${same ? leaves(g[0].end) : ''}<p>${esc(s.blurb)}${s.small ? '' : fresh(g)}</p>${more}</div>${s.small && g.length === 1 ? `<ul class="grid" style="grid-template-columns:minmax(0,1fr)">${tile(g[0], { wide: true })}</ul>` : fold(g, 18, { sameEnd: same, lead: s.small || s.id === 'market' || g.length < 6 ? 0 : 2 })}` }); });
    } else {
      const lastStart = Math.max(0, ...history.offers.filter(o => o.shop === s.id && o.end <= now).map(o => o.start));
      if (!lastStart || !s.page) continue;
      const last = history.offers.filter(o => o.shop === s.id && o.start === lastStart).sort((a, b) => rank(a) - rank(b));
      const first = last.filter(o => !info.get(o.item)?.a.some(x => x.start < o.start - 1)).length;
      blocks.push({ s, id: s.id, n: 0, name: s.name, away: true, html: `<div class="sh"><h2>${esc(s.name)}</h2><p>${esc(s.blurb)}</p>${more}</div><div class="gone"><div>${n?.start > now ? `<p class="wait"><b data-count="${n.start}">${day(n.start)}</b></p><p>${n.place ? `Until he lands at ${esc(n.place)}, ` : 'Until the next visit, '}${time(n.start, 'dt')}. We list his stock once he does.</p><p><a class="btn" href="/follow/">Add his visits to your calendar</a></p>` : '<p class="wait">Away</p><p>No return date has been published yet.</p>'}</div><div><h3>Last visit, ${day(lastStart)}${first ? `: ${first} of ${last.length} items ${first === 1 ? 'was' : 'were'} new to our records` : ''}</h3><ul class="mini">${last.slice(0, 8).map(o => entry(o.item, price(o.price))).join('')}</ul><a class="btn" href="/${s.page}/${iso(lastStart).slice(0, 10)}/">All ${last.length} items</a></div></div>` });
    }
  }
  if (free.length >= 6) blocks.push({ s: { id: 'free', accent: '#e667a8' }, id: 'free', n: free.length, name: 'Only 1 credit', free: true, html: `<div class="sh"><h2>Only 1 credit each</h2>${leaves(cheapEnd)}<p>One credit each, no platinum.</p></div>${fold([...free].sort((a, b) => rank(a) - rank(b)), 16, { sameEnd: true, small: true })}` });
  const urgent = free.length >= 6 && cheapEnd - now < 2 * DAY;
  const weight = b => (b.away ? 9 : b.s.id === 'baro' ? 0 : b.free ? (urgent ? 2 : 5) : b.s.id === 'prime' ? 1 : b.small ? 3 : 6);
  blocks.sort((a, b) => weight(a) - weight(b));
  // The pictures on the first screen load straight away; the rest wait until they are near.
  { let k = 0; if (blocks[0]) blocks[0].html = blocks[0].html.replace(/ loading="lazy"/g, m => (++k <= 2 ? ' fetchpriority="high"' : k <= 6 ? '' : m)); }
  let front = '', shown = 0;
  for (const b of blocks) {
    front += `<section id="${b.id}" class="shop" style="--c:${b.s.accent}"><div class="wrap">${b.html}</div></section>`;
    if (++shown === 1 && game.ads.store) front += `<div class="wrap ad">${game.ads.store}</div>`;
  }
  const today = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(now);
  const chips = blocks.filter((b, n) => blocks.findIndex(x => x.name === b.name) === n).map(b => `<a href="#${b.id}" >${esc(b.name)}<b>${b.away ? 'Away' : blocks.filter(x => x.name === b.name).reduce((t, x) => t + x.n, 0)}</b></a>`).join('');
  await page('/', {
    title: `${game.gameName} store today: ${blocks.filter(b => !b.away && !b.free).map(b => b.name).filter((x, i, l) => l.indexOf(x) === i).slice(0, 3).join(', ')}`, desc: game.description, cls: 'home', mod: Math.max(...history.offers.flatMap(o => [o.start, o.end]).filter(t => t <= now)),
    body: `<div class="top"><div class="wrap"><div><h1>${esc(game.gameName)} store today</h1><p class="sub"><time class="today">${today}</time>. ${plural(live.length, 'limited-time item')} on sale, checked <span data-ago="${state.lastGood}">${day(state.lastGood)}</span>.</p></div><div class="clocks">${events.slice(0, 3).map(clock).join('')}</div></div></div><nav class="jump" aria-label="Sellers"><div class="wrap">${chips}</div></nav>${front}`,
  });

  // ---------- One page per item ----------
  const from = Math.min(...history.offers.map(o => o.start < Date.parse('2020-01-01') ? Infinity : o.first));
  const span = now - from, x = t => Math.max(0, Math.min(100, ((t - from) / span) * 100));
  const years = []; for (let y = new Date(from).getUTCFullYear() + 1; Date.UTC(y, 0) < now - (now - from) * 0.05; y++) years.push(y);
  const inBundles = new Map();
  for (const [k, c] of Object.entries(cat)) if (c.contents && url(k)) for (const p of c.contents) { if (!inBundles.has(p.item)) inBundles.set(p.item, new Set()); inBundles.get(p.item).add(k); }
  const alwaysOn = new Map(standing.map(s => [s.item, s]));
  // What the publisher has announced about an item, by its exact name.
  const notices = (game.notices ?? []).filter(n => !n.from || n.from > now);
  const noticeFor = name => { for (const n of notices) { if (n.items.includes(name)) return { n }; const of = Object.keys(n.parts ?? {}).find(k => n.parts[k].includes(name) || name === `${k} Pack`); if (of) return { n, of }; } return null; };
  const source = n => `<a href="${n.source}" rel="noopener">Official page</a>`;

  const charts = !game.charts ? { strip: () => '', build: async () => {} } : insights({ game, history, items, info, cat, url, nameOf, price, imgOf, day, time, plural, esc, bulk, endOf, now, live, notices, source, page, entry });

  await pool(known, 16, async i => {
    const { key, c, a, on } = i, name = full(i);
    const cur = on[0], last = a[0], prev = cur ? a[1] : null, sh = shop[(cur ?? last).shop], stand = alwaysOn.get(key);
    const src = imgOf(c), days = Math.floor((now - last.end) / DAY);
    const lastPrice = [...items.get(key)].sort((p, q) => q.start - p.start).find(o => o.price?.length);
    const told = cur || stand ? null : noticeFor(c.name), kept = told?.n.kind === 'permanent' && !told.of, due = told?.n.kind === 'returns' && !told.of;
    const status = kept ? `<p class="status on"><b>Permanently available</b> through ${esc(told.n.name)}.</p>` : due ? `<p class="status"><b>Returns ${day(told.n.from)}</b> in ${esc(told.n.name)}, until ${day(told.n.to)}.</p>` : cur ? `<p class="status on" data-end="${cur.end}"><b>In store now</b> ${esc(sh.via)}. ${leaving(cur.end)}.</p>` : stand ? `<p class="status on"><b>Always available</b> ${esc(shop[stand.shop].via)}.</p>` : `<p class="status"><b>${c.regular ? 'Not on offer right now.' : 'Not in store.'}</b> Last sold ${days < 1 ? 'today' : `${plural(days, 'day')} ago`} ${esc(sh.via)}.</p>`;
    const nowPrice = cur?.price ?? stand?.price;
    // The question people arrive with. Only facts from the record; no predicted dates.
    const trader = game.shops.find(q => q.page && next[q.id]?.start > now && a.some(v => v.shop === q.id)), sh2 = trader && share(key, trader.id);
    const seen = `We have seen it on sale ${times(a.length)} since ${esc(game.recordsFrom)}, most recently on ${day(last.end)}.`;
    const back = cur || stand ? '' : kept ? `<h2>How to get ${esc(name)}</h2><p class="desc">It is now permanently available through ${esc(told.n.name)}. ${esc(told.n.how)} ${source(told.n)}. The dates and prices below are from before that change.</p>` : due ? `<h2>When is ${esc(name)} coming back?</h2><p class="desc">${esc(name)} returns on ${time(told.n.from, 'dt')} and stays until ${time(told.n.to, 'dt')}. ${source(told.n)}. ${seen}</p>` : told?.n.kind === 'permanent' ? `<h2>When is ${esc(name)} coming back?</h2><p class="desc">It may already be back. ${esc(told.of)} is now permanently available through ${esc(told.n.name)}, which also covers Prime weapons and accessories. We couldn't confirm ${esc(name)} by name, but it belonged to the ${esc(told.of)} set before, so check with Varzia in game. ${source(told.n)}. ${seen}</p>` : told ? `<h2>When is ${esc(name)} coming back?</h2><p class="desc">${esc(told.of)} returns on ${time(told.n.from, 'dt')} with its associated weapons and accessories, until ${time(told.n.to, 'dt')}. ${source(told.n)}. The announcement doesn't list ${esc(name)} by name, but it belonged to the ${esc(told.of)} set last time. ${seen}</p>` : `<h2>When is ${esc(name)} coming back?</h2><p class="desc">We don't know of an announced return date. ${seen}${usualWait(a, game.solidFrom) ? ` It is usually away for about ${plural(usualWait(a, game.solidFrom).days, 'day')}${days ? `, and has now been gone ${plural(days, 'day')}` : ''}.` : ''}${trader && sh2.n ? ` ${esc(trader.name)} had it in ${sh2.n} of ${sh2.all} ${trader.id === 'prime' ? 'rotations' : 'visits'} since June 2024. ${trader.id === 'prime' ? 'The next rotation is' : 'His next visit is'} ${day(next[trader.id].start)}${(w => w ? `. Announced so far: ${w.items.map(esc).join(', ')}. ${source(w)}.` : ', and we list the stock once it is out.')(notices.find(n => n.shop === trader.id && Math.abs(n.from - next[trader.id].start) < DAY))}` : ''}</p>`;
    // A pack against its parts, when at least two parts are on sale separately in the same currency.
    const packPrice = cur?.price?.length === 1 && c.contents ? cur.price[0] : null, sep = packPrice ? c.contents.map(x => liveBy.get(x.item)?.find(o => o.price?.length === 1 && o.price[0][1] === packPrice[1])?.price[0][0]).filter(Boolean) : [];
    const sum = sep.reduce((t, v) => t + v, 0), saves = sep.length > 1 && sum > packPrice[0] ? `<p class="verdict"><b class="good">${(sum - packPrice[0]).toLocaleString('en-GB')} ${esc(game.currencies[packPrice[1]].short)} cheaper</b> than buying ${sep.length} of its parts separately.</p>` : '';
    const ps = priceStats(items.get(key)), wait = usualWait(a, game.solidFrom);
    const amount = n => `${n.toLocaleString('en-GB')} ${esc(game.currencies[ps.currency].short)}`;
    const verdict = !cur?.price || !ps || ps.before == null ? '' : `<p class="verdict">${ps.now < ps.before ? `<b class="good">${amount(ps.before - ps.now)} cheaper</b> than last time` : ps.now > ps.before ? `<b class="bad">${amount(ps.now - ps.before)} dearer</b> than last time` : '<b>Same price</b> as last time'}${ps.now === ps.low && ps.low !== ps.high ? ', and the lowest we have on record' : ''}.</p>`;
    const gaps = a.slice(0, -1).map((v, n) => v.start - a[n + 1].end), longest = gaps.length ? Math.max(...gaps) : 0;
    const rows = a.map(v => { const o = v.offers; const ps = [...new Set(o.map(q => price(q.price) + (q.off ? ` <small>${q.off}% off</small>` : '')))]; const s = shop[v.shop]; return `<tr><td><i style="background:${s.accent}"></i>${esc(s.name)}</td><td>${time(v.start)}</td><td>${v.end > now ? 'On sale now' : time(v.end)}</td><td>${ps.join('<br>')}</td></tr>`; }).join('');
    const sold = [...new Set(a.map(v => v.shop))].map(s => shop[s]);
    const stat = (n, l) => `<div><dt>${l}</dt><dd>${n}</dd></div>`;
    await page(`/item/${c.slug}/`, {
      title: cur ? `${name}: in the ${game.gameName} store until ${day(cur.end)}` : stand ? `${name}: price and where to buy it in ${game.gameName}` : kept ? `How to get ${name} in ${game.gameName}: now permanently available` : due ? `${name} returns ${day(told.n.from)}: ${game.gameName} dates and past prices` : `When is ${name} coming back? ${game.gameName} store history`, image: src, mod: Math.max(...items.get(key).flatMap(o => [o.start, o.end]).filter(t => t <= now)),
      desc: kept ? `${name} is permanently available in ${game.gameName} through ${told.n.name}. How to get it, plus its past store dates and prices.` : due ? `${name} returns to ${game.gameName} on ${day(told.n.from)}, until ${day(told.n.to)}. Past prices and every sale date.` : `${name} ${cur ? `is in the ${game.gameName} store now, until ${day(cur.end)}` : `was last sold on ${day(last.end)} ${sh.via}`}. Seen ${times(a.length)} since ${game.recordsFrom}. Price history and every sale date.`,
      body: `<div class="wrap item" style="--c:${sh.accent}"><nav class="crumb" aria-label="Breadcrumb"><a href="/items/">All items</a>${c.type ? ` / <a href="/items/${typeSlug(c.type)}/">${esc(c.type)}</a>` : ''}</nav><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['All items', '/items/'], ...(c.type ? [[c.type, `/items/${typeSlug(c.type)}/`]] : []), [name, `/item/${c.slug}/`]].map(([n, u], k) => ({ '@type': 'ListItem', position: k + 1, name: n, item: game.siteUrl + u })) }).replace(/</g, '\\u003c')}</script>
<div class="hero"><div class="stand"><div class="card"><span class="halo"></span><span class="body"><span class="foil"></span><span class="art">${picture(c, 'top', name)}</span></span></div></div><div class="facts"><h1>${esc(name)}</h1>${status}
<p class="price">${nowPrice ? price(nowPrice) : lastPrice ? `${price(lastPrice.price)} <small>last time, ${day(lastPrice.start)}</small>` : price(null)}${cur?.was ? ` <s>${cur.was}</s>` : ''}</p>${c.regular ? `<p class="reg">Regular Market price: ${c.regular} ${esc(game.currencies.platinum?.short ?? '')}</p>` : ''}
${verdict}${saves}<p><button class="watch" data-s="${c.slug}" aria-pressed="false"><i></i><span>Add to watchlist</span></button></p>${c.desc ? `<p class="desc">${esc(c.desc)}</p>` : ''}<dl>${stat(cur ? 'On sale now' : day(last.end), 'Last seen')}${stat(a.length, 'Times seen')}${longest > DAY ? stat(plural(Math.floor(longest / DAY), 'day'), 'Longest gap') : ''}${stat(day(Math.min(...a.map(v => v.start))), 'First seen')}${ps && ps.low !== ps.high ? stat(`${ps.low.toLocaleString('en-GB')} ${esc(game.currencies[ps.currency].short)}`, `Lowest price, ${month(ps.lowAt)}`) : ''}${wait ? stat(plural(wait.days, 'day'), 'Usual time away') : ''}</dl></div></div>
${game.ads.item ? `<div class="ad">${game.ads.item}</div>` : ''}
${back}<h2>When it was sold</h2><div class="line" role="img" aria-label="${esc(plural(a.length, 'sale'))} since ${day(from)}, listed in the table below"><div class="track">${a.map(v => `<i title="${esc(shop[v.shop].name)}: ${day(v.start)} to ${day(v.end)}" style="left:${x(v.start).toFixed(2)}%;width:${Math.max(0.5, x(Math.min(v.end, now)) - x(v.start)).toFixed(2)}%;background:${shop[v.shop].accent}"></i>`).join('')}</div>${years.map(y => `<span style="left:${x(Date.UTC(y, 0)).toFixed(2)}%">${y}</span>`).join('')}</div>
${sold.length > 1 ? `<p class="key">${sold.map(s => `<span><i style="background:${s.accent}"></i>${esc(s.name)}</span>`).join('')}</p>` : ''}
${priceChart(items.get(key), game)}
${charts.strip(key)}
<div class="scroll"><table><thead><tr><th>Seller</th><th>From</th><th>To</th><th>Price</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Counts are minimums. Our records start in ${esc(game.recordsFrom)} and have some gaps. <a href="/about/">More about the data</a></p>
${c.contents?.length ? `<h2>What's inside</h2><ul class="mini">${c.contents.map(p => { const u = url(p.item), im = pic(p.image); const inner = `${im ? `<img src="${im}" alt="" width="52" height="52" loading="lazy">` : '<span class="ph"></span>'}<span>${p.qty > 1 ? `${p.qty} × ` : ''}${esc(p.name)}</span>`; return `<li>${u ? `<a href="${u}">${inner}</a>` : `<div>${inner}</div>`}</li>`; }).join('')}</ul>` : ''}
${inBundles.has(key) ? `<h2>Also sold inside</h2><ul class="mini">${[...inBundles.get(key)].slice(0, 12).map(b => `<li><a href="${url(b)}">${imgOf(cat[b]) ? `<img src="${imgOf(cat[b])}" alt="" width="52" height="52" loading="lazy">` : '<span class="ph"></span>'}<span>${esc(cat[b].name)}</span></a></li>`).join('')}</ul>` : ''}</div>`,
    });
  });

  // ---------- Seller pages and one page per past visit ----------
  for (const s of game.shops.filter(q => q.page)) {
    const wins = [...Map.groupBy(history.offers.filter(o => o.shop === s.id), o => o.start)].sort((a, b) => b[0] - a[0]);
    const meta = t => history.visits.find(v => v.shop === s.id && v.start === t);
    const list = byShop.get(s.id) ?? [], n = next[s.id], st = standing.filter(q => q.shop === s.id && cat[q.item]?.name);
    const label = (t, o) => { const m = meta(t); return [m?.place ?? m?.label, game.windowTitle(s.id, o.map(q => cat[q.item] ?? {}))].filter(Boolean).join(', '); };
    const slug = t => iso(t).slice(0, 10), word = s.id === 'prime' ? 'rotation' : 'visit';
    const mineAll = [...new Set(wins.flatMap(([, o]) => o.map(q => q.item)))].filter(k => url(k)).map(k => { const o = items.get(k).filter(q => q.shop === s.id).sort((a, b) => b.start - a.start); return { k, last: o[0], n: new Set(o.map(q => q.start)).size, ...(({ n, all }) => ({ good: n, all }))(share(k, s.id)) }; });
    const top = starts[s.id].size > 5 ? [...mineAll].filter(q => q.good > 1).sort((a, b) => b.good - a.good).slice(0, 8) : [];
    const usual = top.length && s.id !== 'prime' ? `<section class="shop"><div class="wrap"><div class="sh"><h2>What he brings most</h2><p>Out of ${starts[s.id].size} visits since June 2024.</p></div><ul class="mini">${top.map(q => entry(q.k, `${q.good} of ${q.all} visits. ${price(q.last.price)}`)).join('')}</ul></div></section>` : '';
    await page(`/${s.page}/every-item/`, {
      title: `Every ${s.name} item and when it was last sold`, desc: `All ${mineAll.length} items ${s.name} has sold in ${game.gameName} on our records: last ${word}, number of ${word}s and price.`, mod: wins[0]?.[0],
      body: `<div class="top"><div class="wrap"><div><nav class="crumb"><a href="/${s.page}/">${esc(s.name)}</a></nav><h1>Every ${esc(s.name)} item</h1><p class="sub">${mineAll.length.toLocaleString('en-GB')} items, longest gone first. Records start in ${esc(game.recordsFrom)} and have gaps before June 2024.</p></div></div></div><div class="wrap list"><div class="scroll"><table><thead><tr><th>Item</th><th>Last ${word}</th><th>${word[0].toUpperCase() + word.slice(1)}s</th><th>Price</th></tr></thead><tbody>${mineAll.sort((a, b) => a.last.start - b.last.start).map(q => `<tr><td><a href="${url(q.k)}">${esc(nameOf(q.k))}</a></td><td>${time(q.last.start)}</td><td>${q.n}</td><td>${price(q.last.price)}</td></tr>`).join('')}</tbody></table></div></div>`,
    });
    await page(`/${s.page}/`, {
      title: `${s.name}: ${list.length ? 'current stock' : 'next visit'} and full history`, desc: `${s.name} in ${game.gameName}: ${list.length ? `everything on sale until ${day(list[0].end)}` : n ? `next visit ${day(n.start)}${n.place ? ` at ${n.place}` : ''}` : 'past stock'}, plus every past stock list we have on record.`, mod: list.length ? list[0].start : wins[0]?.[1][0].end,
      body: `<div class="top"><div class="wrap"><div><h1>${esc(s.name)}</h1><p class="sub">${esc(s.blurb)}</p></div><div class="clocks one">${list.length ? clock({ s: { ...s, id: 'now' }, t: list[0].end, label: 'x' }).replace(`${esc(s.name)} x`, s.id === 'prime' ? 'Next rotation in' : 'Leaves in') : n?.start > now ? clock({ s: { ...s, id: 'past' }, t: n.start, label: 'lands in', place: n.place }) : ''}</div></div></div>
${list.length ? `<section id="now" class="shop" style="--c:${s.accent}"><div class="wrap"><div class="sh"><h2>On sale now</h2></div>${grid(list.sort((a, b) => rank(a) - rank(b)), { eager: true, sameEnd: true, lead: 2, history: true })}</div></section>` : ''}
${notices.filter(q => q.shop === s.id).map(q => `<section id="next" class="shop" style="--c:${s.accent}"><div class="wrap"><div class="sh"><h2>Coming ${day(q.from)}</h2><p>Announced for ${esc(q.name)}, until ${day(q.to)}. ${source(q)}.</p></div><ul class="mini">${q.items.map(nm => known.find(i => i.c.name === nm)).filter(Boolean).map(i => entry(i.key, `Last here ${day(i.a[0].end)}`)).join('')}</ul></div></section>`).join('')}${usual}<section id="past" class="shop" style="--c:${s.accent}"><div class="wrap"><div class="sh"><h2>Past stock</h2><p>${plural(wins.length, 'stock list')} on record</p><span class="more links">${(s.id === 'baro' ? [['/baro/rarest/', 'Rarest items'], ['/baro/history/', 'Every visit in one chart']] : s.id === 'prime' ? [['/prime-resurgence/gaps/', 'How long each Prime has been away']] : []).map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}<a href="/${s.page}/every-item/">Every item</a></span></div><ol class="visits">${wins.map(([t, o]) => `<li${o.length > 100 ? ' class="lots"' : ''}><a href="/${s.page}/${slug(t)}/"><b>${day(t)}</b><span>${esc(label(t, o))}</span><small>${plural(o.length, 'item')}</small></a></li>`).join('')}</ol></div></section>
${st.length ? `<section class="shop" style="--c:${s.accent}"><div class="wrap"><div class="sh"><h2>Always available</h2><p>These stay on sale between rotations.</p></div>${grid(st, { when: 'standing' })}</div></section>` : ''}`,
    });
    // How one visit compares: its size, what was new, and the bill for all of it.
    const report = (t, o) => { const extra = meta(t)?.unlisted ?? [], debut = t >= game.solidFrom ? o.filter(q => !earlier(q).length).length + extra.length : 0, sum = o.reduce((n, q) => n + (q.price?.find(p => p[1] === 'ducats')?.[0] ?? 0), 0);
      return `. ${debut ? `${debut} new to our records. ` : ''}${sum ? `Buying ${extra.length ? 'all the items below' : 'everything'} once took ${sum.toLocaleString('en-GB')} ducats` : 'Past stock'}${extra.length ? `. He also sold ${extra.map(esc).join(' and ')}, which we have no picture or price for` : ''}${meta(t)?.via === 'wiki' ? '. We missed this visit, so the list comes from the <a href="https://wiki.warframe.com/w/Baro_Ki%27Teer">Warframe wiki</a>' : ''}`; };
    for (let w = 0; w < wins.length; w++) {
      const [t, o] = wins[w], end = Math.max(...o.map(endOf)), older = wins[w + 1], newer = wins[w - 1];
      await page(`/${s.page}/${slug(t)}/`, {
        title: `${s.name} stock, ${day(t)}`, desc: `All ${o.length} items ${s.name} sold from ${day(t)} to ${day(end)} in ${game.gameName}, with prices.`, mod: end <= now ? end : t,
        body: `<div class="top"><div class="wrap"><div><nav class="crumb"><a href="/${s.page}/">${esc(s.name)}</a></nav><h1>${day(t)} to ${day(end)}</h1><p class="sub">${esc([label(t, o), plural(o.length + (meta(t)?.unlisted?.length ?? 0), 'item')].filter(Boolean).join(', '))}${s.id === 'baro' && !bulk(o[0]) ? report(t, o) : ''}${t >= game.solidFrom ? `. Longest away first${s.id === 'baro' ? ', not counting TennoCon' : ''}. Records before June 2024 have gaps.` : ''}</p></div><p class="pager">${older ? `<a href="/${s.page}/${slug(older[0])}/">Older: ${day(older[0])}</a>` : ''}${newer ? `<a href="/${s.page}/${slug(newer[0])}/">Newer: ${day(newer[0])}</a>` : ''}</p></div></div><section class="shop" style="--c:${s.accent}"><div class="wrap">${grid(o.toSorted((a, b) => (t >= game.solidFrom ? (lastHere(a)?.start ?? 0) - (lastHere(b)?.start ?? 0) : 0) || rank(a) - rank(b)), { when: 'past', eager: true, history: true })}</div></section>`,
      });
    }
  }

  await charts.build();

  // ---------- Price tracker ----------
  {
    const stats = new Map(live.map(o => [o, priceStats(items.get(o.item))]));
    const known1 = live.filter(o => url(o.item)), uniq = l => [...new Map(l.map(o => [o.item, o])).values()];
    const deals = uniq(known1.filter(o => o.off).sort((a, b) => b.off - a.off)).slice(0, 12);
    const moved = uniq(known1.filter(o => o.price?.length && stats.get(o)?.before != null && o.price[0][1] === stats.get(o).currency && o.price[0][0] !== stats.get(o).before));
    const twice = known.map(i => items.get(i.key).filter(o => o.price?.length)).filter(l => new Set(l.map(o => o.start)).size > 1), sameShare = Math.floor((twice.filter(l => new Set(l.map(o => JSON.stringify(o.price))).size === 1).length / Math.max(1, twice.length)) * 100);
    const months = monthly(history.offers, game.solidFrom, now), order = Object.entries(game.chart ?? Object.fromEntries(game.shops.map(s => [s.id, s.accent])));
    const row = (i, val) => `<li><a href="${url(i.key)}">${imgOf(i.c) ? `<img src="${imgOf(i.c)}" alt="" width="52" height="52" loading="lazy">` : '<span class="ph"></span>'}<span>${esc(i.name)}<small>${val}</small></span></a></li>`;
    const lists = [
      ['Away the longest', 'Sold at least twice, then not seen since.', known.filter(i => !i.on.length && i.a.length > 1 && !alwaysOn.has(i.key)).sort((a, b) => a.a[0].end - b.a[0].end).slice(0, 9).map(i => row(i, `Last seen ${day(i.a[0].end)}`))],
      ['On sale most often', `Most separate times on sale since ${game.recordsFrom}.`, [...known].sort((a, b) => b.a.length - a.a.length).slice(0, 9).map(i => { const w = usualWait(i.a, game.solidFrom); return row(i, `${plural(i.a.length, 'time')}${w ? `, usually away ${plural(w.days, 'day')}` : ''}`); })],
    ];
    await page('/prices/', {
      title: `${game.gameName} price tracker: deals, price changes and sales over time`, desc: `Today's biggest ${game.gameName} discounts, which prices moved since last time, how often items return and how many go on sale each month.`,
      body: `<div class="top"><div class="wrap"><div><h1>Price tracker</h1><p class="sub">Worked out from ${history.offers.length.toLocaleString('en-GB')} recorded listings since ${esc(game.recordsFrom)}.</p></div></div></div>
${deals.length ? `<section class="shop" style="--c:#e0566f"><div class="wrap"><div class="sh"><h2>Biggest discounts now</h2></div>${grid(deals, { eager: true })}</div></section>` : ''}
<section class="shop" style="--c:#2fb3a3"><div class="wrap"><div class="sh"><h2>Changed since last time</h2><p>On sale now at a different price from its previous sale.</p></div>${moved.length ? `<ul class="mini">${moved.map(o => { const q = stats.get(o), d = o.price[0][0] - q.before; return row(info.get(o.item), `<b class="${d < 0 ? 'good' : 'bad'}">${d < 0 ? 'Down' : 'Up'} ${Math.abs(d).toLocaleString('en-GB')}</b> to ${price([o.price[0]])}`); }).join('')}</ul>` : `<p class="same">Nothing today. ${sameShare}% of items that came back did so at the same price every time.</p>`}</div></section>
${months.length > 2 ? `<section class="shop" style="--c:#7c74e0"><div class="wrap"><div class="sh"><h2>Items put on sale each month</h2></div>${salesChart(months, order.map(([id, accent]) => ({ ...shop[id], accent })))}<p class="note">Full months only, from when our daily records begin. An item put on sale twice counts twice.</p></div></section>` : ''}
${lists.map(([h, p, l]) => `<section class="shop" style="--c:#dba63a"><div class="wrap"><div class="sh"><h2>${h}</h2><p>${p}</p></div><ul class="mini">${l.join('')}</ul></div></section>`).join('')}`,
    });
    await page('/watchlist/', { title: `Your watchlist`, desc: '', index: false, body: `<div class="top"><div class="wrap"><div><h1>Your watchlist</h1><p class="sub">Saved on this device only. Tap the star on any item to add it.</p></div></div></div><div class="wrap list"><p id="wl-note" role="status">Loading your items.</p><div id="wl"></div><noscript><p>The watchlist needs JavaScript.</p></noscript></div>` });
  }

  // ---------- Search ----------
  const types = [...Map.groupBy(known, i => i.c.type)].sort((a, b) => b[1].length - a[1].length).map(([t]) => t);
  await writeSafe(path.join(out, 'items.json'), JSON.stringify({ shops: game.shops.map(s => [s.id, s.name, s.accent]), money: Object.fromEntries(Object.entries(game.currencies).map(([k, v]) => [k, v.short])), items: known.map(i => [i.name, i.c.slug, i.c.type, imgOf(i.c)?.slice(5) ?? 0, i.a[0].end, i.on.length ? Math.max(...i.on.map(o => o.end)) : 0, i.a.length, [...new Set(i.a.map(v => v.shop))], i.on.some(o => cheap.includes(o)) ? 1 : 0, (i.on[0] ?? [...items.get(i.key)].sort((x, y) => y.start - x.start).find(o => o.price?.length))?.price ?? 0]) }));
  // Plain lists by type, so every item can be reached by ordinary links.
  const byType = [...Map.groupBy(known, i => i.c.type)].map(([t, l]) => ({ t: t || 'Other', u: `/items/${typeSlug(t)}/`, l: l.toSorted((a, b) => a.name.localeCompare(b.name)) })).sort((a, b) => a.t.localeCompare(b.t));
  for (const { t, u, l } of byType) await page(u, {
    title: `${t}: ${l.length} ${game.gameName} store items and when each was last sold`, desc: `Every ${t.toLowerCase()} we have seen in the ${game.gameName} store: last sale, times seen and price.`, mod: Math.max(...l.map(i => Math.min(now, i.a[0].end))),
    body: `<div class="top"><div class="wrap"><div><nav class="crumb"><a href="/items/">All items</a></nav><h1>${esc(t)}</h1><p class="sub">${plural(l.length, 'item')} seen on sale since ${esc(game.recordsFrom)}.</p></div></div></div><div class="wrap list"><div class="scroll"><table><thead><tr><th>Name</th><th>Last on sale</th><th>Times seen</th><th>Price</th></tr></thead><tbody>${l.map(i => { const o = [...items.get(i.key)].sort((a, b) => b.start - a.start).find(q => q.price?.length); return `<tr><td><a href="${url(i.key)}">${esc(full(i))}</a></td><td>${i.on.length ? 'Now' : time(i.a[0].end)}</td><td>${i.a.length}</td><td>${price(o?.price)}</td></tr>`; }).join('')}</tbody></table></div></div>`,
  });
  await page('/items/', {
    title: `Every ${game.gameName} store item: last seen, prices and history`, desc: `Search ${known.length} ${game.gameName} store items and see when each was last sold, how often, and for how much.`,
    body: `<div class="top"><div class="wrap"><div><h1>Every item we've seen on sale</h1><p class="sub">${known.length.toLocaleString('en-GB')} items since ${esc(game.recordsFrom)}. Tap one for its full history.</p></div></div></div><div class="wrap list"><form id="filters"><div><label for="f-q">Name</label><input id="f-q" name="q" type="search" placeholder="Try &quot;${esc(known.find(i => i.c.type === 'Warframe')?.name ?? 'name')}&quot;"></div><div><label for="f-show">Show</label><select id="f-show" name="show"><option value="">Everything</option><option value="now">In store now</option><option value="cheap">Only 1 credit, now</option><option value="gone">Not in store</option></select></div><div><label for="f-shop">Seller</label><select id="f-shop" name="shop"><option value="">Any seller</option>${game.shops.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div><div><label for="f-type">Type</label><select id="f-type" name="type"><option value="">Any type</option>${types.map(t => `<option>${esc(t)}</option>`).join('')}</select></div><div><label for="f-sort">Sort by</label><select id="f-sort" name="sort"><option value="">Most recent</option><option value="gone">Longest gone</option><option value="often">Seen most often</option><option value="az">A to Z</option></select></div></form><p id="count" role="status"></p><ul id="results" class="grid"></ul><button id="more" class="btn" hidden>Show more</button><noscript><p>Searching needs JavaScript. The lists below work without it.</p></noscript><section><div class="sh" style="margin-top:36px"><h2>Browse by type</h2></div><ul class="types">${byType.map(({ t, u, l }) => `<li><a href="${u}">${esc(t)}</a> <small>${l.length}</small></li>`).join('')}</ul></section></div>`,
  });

  await page('/about/', { title: `About ${game.siteName}`, desc: `Where ${game.siteName} gets its data and what the numbers mean.`, body: `<div class="wrap prose"><h1>About this site</h1><p>${esc(game.sourceNote)}</p><h2>What the numbers mean</h2><p><b>Times seen</b> counts separate spells on sale. If an item stays on sale without a break, that counts once.</p><p><b>Last seen</b> is the day its most recent sale ended.</p><p><b>Price not published</b> means the game's feed gave no price. We leave it blank.</p>${game.help?.length ? `<h2>The currencies</h2><dl class="help">${game.help.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : ''}<h2>If the data stops</h2><p>If the game's feed breaks, we keep the last good list and show a warning at the top of every page until it recovers.</p>${game.counter ? '<h2>Visitor count</h2><p>We count visits with <a href="https://www.goatcounter.com/help/privacy" rel="noopener">GoatCounter</a>. It sets no cookies and does not follow you to other sites.</p>' : ''}</div>` });
  await page('/404.html', { title: `Page not found`, desc: '', index: false, body: `<div class="wrap prose"><h1>That page doesn't exist</h1><p>Try searching above, or go to <a href="/">today's store</a>.</p></div>` });

  // ---------- Ways to follow without an account ----------
  {
    const at = t => iso(t).replace(/[-:]|\.\d+/g, ''), ic = t => String(t).replace(/([\\,;])/g, '\\$1');
    const fold75 = l => { const out = []; let b = Buffer.from(l); while (b.length > 73) { let n = 73; while ((b[n] & 0xc0) === 0x80) n--; out.push(b.subarray(0, n)); b = b.subarray(n); } return [...out, b].map(String).join('\r\n '); };
    for (const q of game.shops.filter(x => x.page && x.calendar)) {
      const seen = [...Map.groupBy(history.offers.filter(o => o.shop === q.id), o => o.start)].sort((a, b) => b[0] - a[0]).slice(0, 6).map(([t, o]) => ({ start: t, end: Math.max(...o.map(endOf)), place: history.visits.find(v => v.shop === q.id && v.start === t)?.place, n: o.length }));
      const n = next[q.id]; if (n?.start > now && n.end) seen.unshift({ ...n });
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${game.siteName}//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${ic(q.name)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H', ...seen.flatMap(v => ['BEGIN:VEVENT', `UID:${q.id}-${iso(v.start).slice(0, 10)}@${new URL(game.siteUrl).host}`, `DTSTAMP:${at(Math.min(state.lastGood, v.start))}`, `DTSTART:${at(v.start)}`, `DTEND:${at(v.end)}`, `SUMMARY:${ic(q.name)}${v.place ? ic(`, ${v.place}`) : ''}`, `DESCRIPTION:${ic(v.n ? `${v.n} items.` : 'Stock is listed once he lands.')} ${game.siteUrl}/${q.page}/`, `URL:${game.siteUrl}/${q.page}/`, 'END:VEVENT']), 'END:VCALENDAR'];
      await writeSafe(path.join(out, `${q.page}.ics`), lines.map(fold75).join('\r\n') + '\r\n');
    }
    const news = game.shops.filter(q => q.page).flatMap(q => [...Map.groupBy(history.offers.filter(o => o.shop === q.id), o => o.start)].map(([t, o]) => ({ q, t, o }))).sort((a, b) => b.t - a.t).slice(0, 12);
    const plain = p => (p?.length ? p.map(([n, c]) => `${n.toLocaleString('en-GB')} ${game.currencies[c].short}`).join(' + ') : 'price not published');
    await writeSafe(path.join(out, 'feed.xml'), `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>${esc(game.siteName)}</title><id>${game.siteUrl}/</id><link href="${game.siteUrl}/"/><link rel="self" href="${game.siteUrl}/feed.xml"/><updated>${iso(news[0]?.t ?? state.lastGood)}</updated><author><name>${esc(game.siteName)}</name></author>${news.map(({ q, t, o }) => { const u = `${game.siteUrl}/${q.page}/${iso(t).slice(0, 10)}/`, m = history.visits.find(v => v.shop === q.id && v.start === t); return `<entry><title>${esc(`${q.name}${m?.place ? ` at ${m.place}` : ''}: ${plural(o.length, 'item')}`)}</title><id>${u}</id><link href="${u}"/><updated>${iso(t)}</updated><content type="html">${esc(`<ul>${o.toSorted((a, b) => rank(a) - rank(b)).map(x => `<li>${esc(nameOf(x.item))}: ${esc(plain(x.price))}</li>`).join('')}</ul>`)}</content></entry>`; }).join('')}</feed>`);
    await writeSafe(path.join(out, 'store.json'), JSON.stringify({ about: `${game.siteUrl}/follow/`, checked: iso(state.lastGood), next: Object.fromEntries(Object.entries(next).filter(([, n]) => n?.start > now).map(([k, n]) => [k, { start: iso(n.start), end: n.end ? iso(n.end) : null, place: n.place ?? null }])), items: live.map(o => ({ name: nameOf(o.item), type: cat[o.item]?.type || null, seller: shop[o.shop].name, price: o.price?.length ? Object.fromEntries(o.price.map(([n, c]) => [c, n])) : null, discount: o.off ?? null, until: iso(o.end), page: url(o.item) ? game.siteUrl + url(o.item) : null })) }));
    const w = game.shops.find(q => q.calendar), wl = w && (byShop.get(w.id) ?? []), wn = w && next[w.id];
    if (w) await writeSafe(path.join(out, 'embed', w.page, 'index.html'), `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${esc(w.name)}</title><style>@font-face{font-family:Saira;src:url(/saira.woff2);font-weight:400 750;font-stretch:84% 104%}*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;font:400 15px/1.35 Saira,sans-serif;color:#aea591}a{display:block;height:100vh;padding:13px 16px;background:#0f0e0c;border:1px solid #3a3428;color:inherit;text-decoration:none}b{display:block;color:#f1ead9;font-size:27px;font-weight:600;font-stretch:88%;font-variant-numeric:tabular-nums}small{color:#d0b070}</style></head><body><a href="${game.siteUrl}/${w.page}/" target="_blank" rel="noopener">${wl.length ? `${esc(w.name)} is here. Leaves in` : wn?.start > now ? `${esc(w.name)} lands in` : `${esc(w.name)} is away`}<b data-t="${wl.length ? wl[0].end : wn?.start ?? 0}">${wl.length ? day(wl[0].end) : wn?.start > now ? day(wn.start) : ''}</b>${wn?.place && !wl.length ? `${esc(wn.place)}. ` : ''}<small>${new URL(game.siteUrl).host}</small></a><script>const b=document.querySelector('b'),t=+b.dataset.t,p=n=>String(n).padStart(2,0);function f(){const s=Math.floor((t-Date.now())/1e3);if(s<=0){if(t)b.textContent='Changing now';return}const d=Math.floor(s/86400);b.textContent=(d?d+'d ':'')+p(Math.floor(s/3600)%24)+':'+p(Math.floor(s/60)%60)+':'+p(s%60)}f();setInterval(f,1e3);setTimeout(()=>location.reload(),36e5)</script></body></html>`);
    const host = new URL(game.siteUrl).host;
    await page('/follow/', { title: `${w?.name ?? game.gameName} calendar, RSS feed and widget`, desc: `Add ${w?.name ?? 'store'} visits to your calendar, follow new stock by RSS, or put a live countdown on your own site. Free, no account.`,
      body: `<div class="wrap prose"><h1>Keep up without checking</h1><p>All free, with no account and nothing to install.</p>${w ? `<h2>${esc(w.name)} in your calendar</h2><p>His next visit appears as soon as the game publishes it. Calendar apps can take up to a day to refresh.</p><p><a class="btn" href="webcal://${host}/${w.page}.ics">Add to Apple Calendar or Outlook</a><br><a class="btn" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(`webcal://${host}/${w.page}.ics`)}" rel="noopener">Add to Google Calendar</a></p>` : ''}<h2>New stock by RSS</h2><p>One entry each time ${esc(game.shops.filter(q => q.page).map(q => q.name).join(' or '))} changes stock, with every item and price: <a href="/feed.xml">${host}/feed.xml</a></p>${w ? `<h2>A countdown for your clan site</h2><p>Paste this where you want it. It updates itself.</p><p><textarea readonly rows="3" aria-label="Widget code">${esc(`<iframe src="${game.siteUrl}/embed/${w.page}/" width="300" height="104" style="border:0" title="${w.name} countdown" loading="lazy"></iframe>`)}</textarea></p><iframe src="/embed/${w.page}/" width="300" height="104" style="border:0" title="${esc(w.name)} countdown" loading="lazy"></iframe>` : ''}<h2>For developers</h2><p>Everything on sale now, as JSON: <a href="/store.json">${host}/store.json</a>. Free to use. A link back is appreciated.</p></div>` });
  }

  // ---------- Everything else ----------
  const A = path.join(ROOT, 'core/assets');
  for (const f of ['site.css', 'site.js', 'saira.woff2', 'icon.svg', 'share.png']) await fs.copyFile(path.join(A, f), path.join(out, f));
  await fs.mkdir(path.join(out, 'img'), { recursive: true });
  const there = new Set(await fs.readdir(path.join(out, 'img')));
  await pool([...files].filter(f => !there.has(f)), 32, f => fs.copyFile(path.join(dir, 'images', f), path.join(out, 'img', f)));
  await writeSafe(path.join(out, 'version.json'), JSON.stringify({ checked: state.lastGood }));
  await writeSafe(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${game.siteUrl}/sitemap.xml\n`);
  await writeSafe(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.filter(p => p.index).map(p => `<url><loc>${game.siteUrl}${p.p}</loc>${p.mod ? `<lastmod>${iso(p.mod).slice(0, 10)}</lastmod>` : ''}</url>`).join('')}</urlset>`);
  await writeSafe(path.join(out, '_headers'), `/img/*\n  Cache-Control: public, max-age=31536000, immutable\n/saira.woff2\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n`);
  // Remove pages that should no longer exist.
  const keep = new Set(pages.map(p => p.p));
  for (const base of ['item', 'items', ...game.shops.filter(s => s.page).map(s => s.page)]) for (const d of await fs.readdir(path.join(out, base), { withFileTypes: true }).catch(() => [])) if (d.isDirectory() && !keep.has(`/${base}/${d.name}/`)) await fs.rm(path.join(out, base, d.name), { recursive: true });
  return { pages: pages.length, out, live: live.length };
}

// Stacked columns: one per month, one colour per seller. The same numbers are in the table below it.
export function salesChart(months, shops) {
  const W = 1000, H = 300, L = 44, B = 28, T = 10, top = Math.ceil(Math.max(...months.map(m => m.total)) / 100) * 100, step = (W - L) / months.length, w = Math.min(26, step * 0.66), Y = v => T + (1 - v / top) * (H - T - B);
  const name = (t, o) => new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC', ...o }).format(t).replace('Sept', 'Sep');
  const cols = months.map((m, i) => { let y = 0; const x = L + i * step + (step - w) / 2, on = shops.filter(s => m.by[s.id]);
    const bars = on.map((s, k) => { const a = Y(y), b = Y(y += m.by[s.id]), h = Math.max(1, a - b - (k ? 2 : 0)); return `<path fill="${s.accent}" d="${k === on.length - 1 && h > 5 ? `M${x.toFixed(1)} ${(b + h).toFixed(1)}v${(4 - h).toFixed(1)}q0-4 4-4h${(w - 8).toFixed(1)}q4 0 4 4v${(h - 4).toFixed(1)}z` : `M${x.toFixed(1)} ${b.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h-${w.toFixed(1)}z`}"/>`; }).join('');
    return `<g class="col" tabindex="0" role="img" aria-label="${esc(`${name(m.t, { month: 'long', year: 'numeric' })}: ${m.total} items. ${on.map(s => `${s.name} ${m.by[s.id]}`).join(', ')}`)}" data-tip="${esc(JSON.stringify([name(m.t, { month: 'long', year: 'numeric' }), m.total, ...on.map(s => [s.name, m.by[s.id], s.accent])]))}"><rect x="${(L + i * step).toFixed(1)}" y="${T}" width="${step.toFixed(1)}" height="${H - T - B}" fill="transparent"/>${bars}</g>${i % 3 === 0 ? `<text x="${(x + w / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${name(m.t)}${new Date(m.t).getUTCMonth() < 3 || i === 0 ? ` ${new Date(m.t).getUTCFullYear()}` : ''}</text>` : ''}`; }).join('');
  return `<p class="key">${shops.map(s => `<span><i style="background:${s.accent}"></i>${esc(s.name)}</span>`).join('')}</p><div class="scroll months"><svg class="chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="Items put on sale each month, by seller">${[0, top / 2, top].map(v => `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${cols}</svg></div><details class="nums"><summary>Show the numbers</summary><div class="scroll"><table><thead><tr><th>Month</th>${shops.map(s => `<th>${esc(s.name)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${[...months].reverse().map(m => `<tr><td>${name(m.t, { year: 'numeric' })}</td>${shops.map(s => `<td>${m.by[s.id] ?? 0}</td>`).join('')}<td>${m.total}</td></tr>`).join('')}</tbody></table></div></details>`;
}

// Drawn only when the price has actually changed; otherwise one plain sentence.
export function priceChart(offers, game) {
  const pts = [...offers].sort((a, b) => a.start - b.start).filter(o => o.price?.length);
  if (!pts.length) return '';
  const cur = pts.at(-1).price[0][1], p = pts.filter(o => o.price[0][1] === cur).map(o => ({ t: o.start, v: o.price[0][0] }));
  const unit = game.currencies[cur].short, vs = [...new Set(p.map(q => q.v))];
  if (vs.length === 1) return p.length > 1 && pts.length === p.length ? `<p class="same">The price has been the same every time: ${vs[0].toLocaleString('en-GB')} ${esc(unit)}.</p>` : '';
  const W = 720, H = 200, L = 72, R = 16, T = 26, B = 30, max = Math.max(...vs), min = Math.min(...vs), t0 = p[0].t, t1 = p.at(-1).t;
  const X = t => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R), Y = v => T + (1 - v / (max * 1.1)) * (H - T - B);
  const line = p.map((q, i) => (i ? `H${X(q.t).toFixed(1)}V${Y(q.v).toFixed(1)}` : `M${X(q.t).toFixed(1)} ${Y(q.v).toFixed(1)}`)).join('');
  return `<h3>Price over time, in ${esc(unit)}</h3><div class="scroll"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Price ranged from ${min} to ${max} ${esc(unit)}">${[0, min, max].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v.toLocaleString('en-GB')}</text>`).join('')}<path d="${line}"/>${p.map(q => `<g><circle class="hit" cx="${X(q.t)}" cy="${Y(q.v)}" r="14"/><circle cx="${X(q.t)}" cy="${Y(q.v)}" r="4.5"/><title>${day(q.t)}: ${q.v.toLocaleString('en-GB')} ${esc(unit)}</title></g>`).join('')}<text x="${L}" y="${H - 8}">${day(t0)}</text><text x="${W - R}" y="${H - 8}" text-anchor="end">${day(t1)}</text></svg></div>`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) for (const id of await gameIds()) { const r = await buildGame(id); console.log(`Built ${r.pages} pages in ${path.relative(ROOT, r.out)}`); }
