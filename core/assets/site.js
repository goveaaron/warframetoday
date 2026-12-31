{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const checked = +document.body.dataset.checked, DAY = 86400e3;
const words = ms => { const m = Math.max(1, Math.floor(ms / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24), n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`; return d >= 730 ? n(Math.floor(d / 365), 'year') : d > 60 ? n(Math.floor(d / 30.4), 'month') : d > 1 ? n(d, 'day') : h > 0 ? n(h, 'hour') : n(m, 'minute'); };
const count = ms => { const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), p = n => String(n).padStart(2, '0'); return `${d ? d + 'd ' : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
// Show dates in the visitor's own time zone.
for (const t of $$('time.dt')) t.textContent = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(t.dateTime));

let due = false; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const counters = $$('[data-count]'), lefts = $$('[data-left]'), leaves = $$('[data-leaves]'), ends = $$('[data-end]'), agos = $$('[data-ago]');
// Each countdown is a row of fixed boxes, so digits never push each other about. Only a digit that changed is touched.
const dial = e => { const l = e.dataset.count - Date.now(); if (l <= 0) { if (!e.over) { e.textContent = 'Changing now'; e.over = due = true; } return; }
  const t = count(l) + (calm ? '' : '.' + String(Math.floor(l / 10) % 100).padStart(2, '0'));
  if (e.now?.length !== t.length) { const said = document.createElement('span'); said.className = 'vh'; e.replaceChildren(...[...t].map((c, i) => { const x = document.createElement('i'); x.textContent = c; x.setAttribute('aria-hidden', 'true'); x.className = /\d/.test(c) ? (!calm && i > t.length - 3 ? 'n cs' : 'n') : !calm && i === t.length - 3 ? 'cs' : ''; return x; }), said); e.now = t; said.textContent = words(l); return; }
  if (t.at(calm ? -4 : -7) !== e.now.at(calm ? -4 : -7)) e.lastChild.textContent = words(l); // spoken version, once a minute
  for (let i = 0; i < t.length; i++) if (t[i] !== e.now[i]) e.children[i].firstChild.data = t[i];
  e.now = t; };
function minute() {
  const now = Date.now();
  for (const e of lefts) { const l = e.dataset.left - now; e.textContent = l > 0 ? (e.closest('.tile') ? words(l) + ' left' : words(l)) : 'just left'; }
  for (const e of leaves) { const l = e.dataset.leaves - now; if (l > 0) e.textContent = `Leaves in ${words(l)}`; }
  // Never show something as on sale after its end time, even if the page is old.
  for (const e of ends) if (e.dataset.end <= now) { due = true; if (e.classList.contains('status')) { e.classList.remove('on'); e.textContent = 'This sale has just ended.'; } else if (e.classList.contains('ends')) e.textContent = 'Just ended'; else if (e.classList.contains('tile')) e.classList.add('over'); }
  for (const e of agos) { const l = now - e.dataset.ago; e.textContent = l < 9e4 ? 'just now' : words(l) + ' ago'; }
  const st = $('#stale'); st.hidden = now - checked < 3 * 36e5;
  if (!st.hidden) st.textContent = `The live feed hasn't updated for ${words(now - checked)}. This is the last list we could confirm, so some items may have changed.`;
}
for (const e of counters) dial(e);
// The hundredths run only while a countdown is on screen, so they cost nothing further down the page.
if (calm) setInterval(() => counters.forEach(dial), 1000);
else { const near = new Set(); let run = 0; let was = 0; const spin = t => { if (t - was > 38) { was = t; near.forEach(dial); } run = near.size ? requestAnimationFrame(spin) : 0; };
  const eye = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? near.add(e.target) : near.delete(e.target); run ||= requestAnimationFrame(spin); }); counters.forEach(e => eye.observe(e)); setInterval(() => counters.forEach(e => e.dataset.count <= Date.now() && dial(e)), 1000); }
minute(); setInterval(minute, 30e3);
// When something has changed, load the fresh page as soon as it exists.
setInterval(async () => { if (document.hidden || !(due || Date.now() - checked > 45 * 6e4) || document.activeElement?.matches('input,select')) return; try { const v = await (await fetch('/version.json', { cache: 'no-store' })).json(); if (v.checked > checked && sessionStorage.tried !== String(v.checked)) { sessionStorage.tried = v.checked; location.reload(); } } catch {} }, 60e3);

// Going back puts you where you were, with the same sections open.
const past = performance.getEntriesByType('navigation')[0]?.type === 'back_forward' ? history.state?.spot : null;
if (past) $$('details').forEach((d, i) => { d.open = past.open.includes(i); });
let shown = 0;
addEventListener('pagehide', () => { try { history.replaceState({ ...history.state, spot: { y: scrollY, shown, open: $$('details').flatMap((d, i) => (d.open ? [i] : [])) } }, ''); } catch {} });
// ---------- Motion ----------
window.fxReady = true;
const still = calm, native = CSS.supports('animation-timeline: view()');
// Pictures fade in once they have arrived, instead of popping.
document.addEventListener('load', e => e.target.tagName === 'IMG' && e.target.classList.add('ok'), true);
document.addEventListener('error', e => e.target.tagName === 'IMG' && e.target.classList.add('ok'), true);
for (const i of $$('img[loading=lazy]')) if (i.complete) i.classList.add('ok');
// Newer browsers fade things in from the stylesheet, tied to the scroll. This does the same job for older ones.
const seen = 'IntersectionObserver' in window && !still && !native ? new IntersectionObserver(es => {
  es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
    .forEach((e, n) => { e.target.style.setProperty('--d', Math.min(n * 32, 260) + 'ms'); e.target.classList.add('in'); seen.unobserve(e.target); });
}, { rootMargin: '0px 0px 6% 0px' }) : null;
const arrive = (list, now) => { if (seen && !now) for (const e of list) { e.classList.add('show'); seen.observe(e); } };
arrive($$('.tile,.sh,.shop h3,.visits>li,.mini>li,.item h2'));
// Cards lean towards the mouse. Each one glides to its target a little every frame, so it never jerks.
if (!still && matchMedia('(hover: hover)').matches) {
  const live = new Map(); let over = null, frame = 0, last = 0;
  const step = now => {
    // Based on time, not frames, so it feels the same on every screen.
    const dt = Math.min(50, now - (last || now - 16)), a = 1 - Math.exp(-dt / 120), g = 1 - Math.exp(-dt / 150); last = now;
    for (const [c, s] of live) {
      s.x += (s.tx - s.x) * a; s.y += (s.ty - s.y) * a; s.h += (s.th - s.h) * g;
      if (!s.th && s.h < 0.002 && Math.abs(s.x) + Math.abs(s.y) < 0.004) { live.delete(c); c.classList.remove('lean'); for (const v of ['--x', '--y', '--h']) c.style.removeProperty(v); continue; }
      c.style.setProperty('--x', s.x.toFixed(4)); c.style.setProperty('--y', s.y.toFixed(4)); c.style.setProperty('--h', s.h.toFixed(4));
    }
    frame = live.size ? requestAnimationFrame(step) : 0; if (!frame) last = 0;
  };
  const drop = () => { const s = live.get(over); if (s) s.tx = s.ty = s.th = 0; over = null; };
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const box = e.target.closest?.('.tile,.stand'), c = box && $('.card', box);
    if (c !== over) { drop(); over = c; if (c && !live.has(c)) { live.set(c, { x: 0, y: 0, h: 0, tx: 0, ty: 0, th: 1 }); c.style.setProperty('--x', 0); c.style.setProperty('--y', 0); c.style.setProperty('--h', 0); c.classList.add('lean'); } }
    if (!c) return;
    const r = box.getBoundingClientRect(), k = v => Math.max(-1, Math.min(1, v * 2 - 1)), s = live.get(c);
    s.tx = k((e.clientX - r.left) / r.width); s.ty = k((e.clientY - r.top) / r.height); s.th = 1;
    frame ||= requestAnimationFrame(step);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', drop);
}
// The tab for the section on screen lights up.
const tabs = new Map($$('.jump a').map(a => [a.hash.slice(1), a]));
if (tabs.size) {
  const strip = $('.jump .wrap'); let here;
  const spy = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) {
    const a = tabs.get(e.target.id.replace(/-\d+$/, '')); if (!a || a === here) continue;
    here?.classList.remove('here'); here?.removeAttribute('aria-current'); here = a; a.classList.add('here'); a.setAttribute('aria-current', 'true'); strip.scrollTo({ left: a.offsetLeft - strip.offsetLeft - 40, behavior: still ? 'auto' : 'smooth' });
  } }, { rootMargin: '-38% 0px -60% 0px' });
  $$('section[id]').forEach(s => spy.observe(s));
}
// Opening an item grows its card into the full page, and shrinks it again on the way back.
const name = (a, on) => { if (a) a.style.viewTransitionName = on ? 'card' : ''; };
document.addEventListener('click', e => { const a = e.target.closest?.('.tile>a'); if (a && !e.metaKey && !e.ctrlKey && !$('.hero')) { $$('.tile>a').forEach(x => name(x)); name(a, true); } });
addEventListener('pagereveal', e => { const from = window.navigation?.activation?.from?.url; if (!e.viewTransition || !from || $('.hero')) return; const a = $$('.tile>a').find(x => x.href === from); $$('.tile>a').forEach(x => name(x)); if (a) { name(a, true); e.viewTransition.finished.finally(() => name(a)); } });

// ---------- Search ----------
let data; const load = () => (data ??= fetch('/items.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { data = null; throw e; }));
const flat = s => s.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase();
const match = (items, q) => { const w = flat(q).split(/\s+/).filter(Boolean), full = w.join(' '); return items.map(i => { const n = flat(i[0]); if (!w.every(x => n.includes(x))) return null; return [n === full ? 0 : n.startsWith(full) ? 1 : w.every(x => (' ' + n).includes(' ' + x)) ? 2 : 3, n.length, i]; }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]); };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const photo = i => { if (!i[3]) return el('span', 'ph'); const m = el('img'); m.src = '/img/' + i[3]; m.alt = ''; m.loading = 'lazy'; m.width = m.height = 288; return m; };
const when = i => i[5] > Date.now() ? 'In store now' : `Last sold ${words(Date.now() - (i[5] || i[4]))} ago`;
const q = $('#q'), hits = $('#hits'); let sel = -1;
const close = () => { hits.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); sel = -1; };
async function suggest() {
  const v = q.value.trim(); if (!v) return close();
  let d; try { d = await load(); } catch { hits.replaceChildren(el('li', 'nil', 'Search could not load. Check your connection.')); hits.hidden = false; return; }
  if (v !== q.value.trim()) return;
  const r = match(d.items, v).slice(0, 7); sel = -1;
  hits.replaceChildren(...(r.length ? r.map((i, n) => { const li = el('li'), a = el('a'), t = el('span', '', i[0]); li.role = 'option'; li.id = 'hit' + n; a.href = `/item/${i[1]}/`; a.tabIndex = -1; t.append(el('small', '', [i[2], when(i)].filter(Boolean).join('. '))); a.append(photo(i), t); li.append(a); return li; }) : [el('li', 'nil', `Nothing called "${v}" has been on sale in our records.`)]));
  hits.hidden = false; q.setAttribute('aria-expanded', 'true');
}
q.addEventListener('focus', () => { load().catch(() => {}); if (q.value) suggest(); }); q.addEventListener('input', suggest);
q.addEventListener('keydown', e => { const o = $$('[role=option]', hits); if (e.key === 'Escape') close(); else if (o.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length; o.forEach((x, n) => x.setAttribute('aria-selected', n === sel)); q.setAttribute('aria-activedescendant', o[sel].id); } else if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); $('a', o[sel]).click(); } });
document.addEventListener('click', e => { if (!e.target.closest('.find')) close(); });
$('.find').addEventListener('focusout', e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(); });
document.addEventListener('keydown', e => { if (e.key === '/' && !e.target.matches('input,select,textarea')) { e.preventDefault(); q.focus(); } });

// ---------- Watchlist ----------
// Kept in this browser only. Nothing is sent anywhere.
const KEY = 'watchlist'; let mine; try { mine = new Set(JSON.parse(localStorage.getItem(KEY)) ?? []); } catch { mine = new Set(); }
const paint = () => { for (const b of $$('[data-s]')) { const on = mine.has(b.dataset.s); b.setAttribute('aria-pressed', on); if (b.classList.contains('watch')) b.lastElementChild.textContent = on ? 'On your watchlist' : 'Add to watchlist'; } };
const layers = art => { const b = el('span', 'body'); b.append(el('span', 'foil'), art); return [el('span', 'halo'), b]; };
const starFor = i => { const b = el('button', 'star'); b.dataset.s = i[1]; b.setAttribute('aria-label', 'Watch ' + i[0]); b.setAttribute('aria-pressed', mine.has(i[1])); return b; };
async function tally() {
  const badge = $('.mine b'); if (!mine.size) { badge.hidden = true; if ($('#wl')) { showList([]); load().then(d => { const now = Date.now(), l = d.items.filter(i => i[5] > now && i[3]).sort((a, b) => (b[2] === 'Warframe') - (a[2] === 'Warframe') || b[4] - a[4]).slice(0, 6); if (!mine.size) showList([], d, l); }).catch(() => {}); } return; }
  let d; try { d = await load(); } catch { return; }
  const list = d.items.filter(i => mine.has(i[1])), on = list.filter(i => i[5] > Date.now());
  badge.hidden = !on.length; badge.textContent = on.length; $('.mine').setAttribute('aria-label', `Your watchlist, ${on.length} in store now`);
  if ($('#wl')) showList(list, d);
}
function showList(list, d, ideas = []) {
  const now = Date.now(), on = list.filter(i => i[5] > now), off = list.filter(i => i[5] <= now).sort((a, b) => b[4] - a[4]), shops = new Map(d?.shops.map(s => [s[0], s[2]]));
  $('#wl-note').textContent = list.length ? `${on.length} of ${list.length} in store now.` : 'Nothing here yet. Tap the star on an item to follow it, and this page will show when it is back and for how much.';
  const group = (h, l) => { if (!l.length) return []; const g = el('ul', 'grid'); g.append(...l.map(i => { const li = el('li', 'tile'), a = el('a', 'card'), art = el('span', 'art'), t = el('span', 'txt'), cost = el('span', 'cost'); li.style.setProperty('--c', shops.get(i[7][0])); a.href = `/item/${i[1]}/`; if (i[3]) art.append(photo(i)); for (const [n, c] of i[9] || []) cost.append(el('span', 'p c-' + c, `${n.toLocaleString('en-GB')} ${n === 1 ? d.money[c].replace(/s$/, '') : d.money[c]}`)); if (!i[9]) cost.textContent = 'Price not published'; t.append(el('strong', '', i[0]), cost, el('span', 'type', i[0].toLowerCase().includes(i[2].toLowerCase()) ? '' : i[2]), el('span', 'seen', i[5] > now ? words(i[5] - now) + ' left' : `Last sold ${words(now - i[4])} ago`)); a.append(...layers(art), t); li.append(a, starFor(i)); return li; })); return [el('h2', '', h), g]; };
  $('#wl').replaceChildren(...group('In store now', on), ...group('Waiting for', off), ...group('On sale now, if you need a start', ideas));
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-s]'); if (!b) return; const k = b.dataset.s; mine.has(k) ? mine.delete(k) : mine.add(k); try { localStorage.setItem(KEY, JSON.stringify([...mine])); } catch {} paint(); tally(); if (!b.isConnected || b.closest('#wl')) { const n = $('#wl-note'); n.tabIndex = -1; n.focus({ preventScroll: true }); } });
addEventListener('storage', e => { if (e.key === KEY) { mine = new Set(JSON.parse(e.newValue) ?? []); paint(); tally(); } });
addEventListener('pageshow', e => { if (e.persisted) { try { mine = new Set(JSON.parse(localStorage.getItem(KEY)) ?? []); } catch {} paint(); tally(); } });
paint(); (window.requestIdleCallback ?? setTimeout)(tally);

// ---------- Chart labels ----------
if ($('.col')) {
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  const tip = document.body.appendChild(el('div')); tip.id = 'tip'; tip.hidden = true;
  const show = (g, x, y) => { const [m, total, ...rows] = JSON.parse(g.dataset.tip); tip.replaceChildren(el('strong', '', `${m}: ${total} items`), ...rows.reverse().map(([n, v, c]) => { const r = el('div'), i = el('i'); i.style.background = c; r.append(i, `${n}: ${v}`); return r; })); tip.hidden = false; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x + 14)) + 'px'; tip.style.top = Math.max(8, y - tip.offsetHeight - 12) + 'px'; };
  document.addEventListener('pointermove', e => { const g = e.target.closest?.('.col'); if (g) show(g, e.clientX, e.clientY); else tip.hidden = true; }); document.addEventListener('pointerdown', e => { const g = e.target.closest?.('.col'); if (g) show(g, e.clientX, e.clientY); });
  for (const g of $$('.col')) { g.addEventListener('focus', () => { const r = g.getBoundingClientRect(); show(g, r.left, r.top + 60); }); g.addEventListener('blur', () => { tip.hidden = true; }); }
}

// ---------- Full item list ----------
const form = $('#filters');
if (form) {
  const P = new URLSearchParams(location.search); for (const f of form.elements) if (f.name && P.get(f.name)) f.value = P.get(f.name);
  let list = [], shops, started = false;
  const card = i => { const li = el('li', 'tile'), a = el('a'), art = el('span', 'art'), t = el('span', 'txt'); li.style.setProperty('--c', shops.get(i[7][0])); a.href = `/item/${i[1]}/`; if (i[3]) art.append(photo(i)); else { const n = el('span', 'nopic', i[2] || 'Item'); n.append(el('small', '', 'No picture available')); art.append(n); } a.className = 'card'; t.append(el('strong', '', i[0]), el('span', 'cost', when(i)), el('span', 'type', [i[2], i[6] === 1 ? 'seen once' : `seen ${i[6]} times`].filter(Boolean).join(', '))); a.append(...layers(art), t); li.append(a, starFor(i)); return li; };
  const more = calm => { const c = list.slice(shown, shown += 48).map(card); arrive(c, calm === true); $('#results').append(...c); $('#more').hidden = shown >= list.length; };
  const run = async () => {
    let d; try { d = await load(); } catch { $('#count').textContent = 'The item list could not load. Check your connection and refresh.'; return; }
    shops = new Map(d.shops.map(s => [s[0], s[2]])); const now = Date.now(), v = Object.fromEntries(new FormData(form)), on = i => i[5] > now;
    list = v.q.trim() ? match(d.items, v.q) : [...d.items];
    list = list.filter(i => (!v.type || i[2] === v.type) && (!v.shop || i[7].includes(v.shop)) && (!v.show || (v.show === 'now' ? on(i) : v.show === 'cheap' ? on(i) && i[8] : !on(i))));
    const by = { '': (a, b) => on(b) - on(a) || b[4] - a[4], gone: (a, b) => on(a) - on(b) || a[4] - b[4], often: (a, b) => b[6] - a[6], az: (a, b) => a[0].localeCompare(b[0]) };
    if (v.sort || !v.q.trim()) list.sort(by[v.sort]);
    $('#count').textContent = list.length ? `${list.length.toLocaleString('en-GB')} item${list.length === 1 ? '' : 's'}` : 'Nothing matches. Try a shorter name or fewer filters.';
    $('#results').replaceChildren(); shown = 0; more(started); if (!started && past) { while (shown < past.shown && shown < list.length) more(true); requestAnimationFrame(() => scrollTo({ top: past.y, behavior: 'instant' })); } started = true;
    const u = new URLSearchParams(Object.entries(v).filter(x => x[1])); history.replaceState(history.state, '', u.size ? '?' + u : location.pathname);
  };
  form.addEventListener('input', run); form.addEventListener('submit', e => { e.preventDefault(); run(); }); $('#more').addEventListener('click', more); run();
}
}
