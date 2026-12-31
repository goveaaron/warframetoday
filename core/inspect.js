// The quality inspector. Visits the live site like a real person on a phone and a computer, and fails loudly if anything is wrong.
// Runs daily on GitHub (.github/workflows/inspect.yml). Needs Playwright.
import { createRequire } from 'node:module';
import { gameIds, loadGame } from './util.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const problems = [], say = m => { problems.push(m); console.error('::error::' + m); };
const browser = await chromium.launch();
for (const id of await gameIds()) {
  const game = await loadGame(id), base = process.env.SITE ?? game.siteUrl;
  const v = await (await fetch(base + '/version.json', { cache: 'no-store' })).json().catch(() => ({}));
  const hours = (Date.now() - v.checked) / 36e5;
  if (!(hours < 4)) say(`${game.siteName}: store data is ${Math.round(hours) || '?'} hours old. Automatic updates may have stopped.`);
  for (const [name, width] of [['phone', 390], ['computer', 1440]]) {
    const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
    page.on('pageerror', e => say(`${name}: script error: ${e.message}`));
    for (const path of ['/', '/items/', ...game.shops.filter(s => s.page).map(s => `/${s.page}/`)]) {
      const r = await page.goto(base + path, { waitUntil: 'networkidle' });
      if (r.status() !== 200) { say(`${name}: ${path} answered ${r.status()}`); continue; }
      const f = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, tiles: document.querySelectorAll('.tile').length, broken: [...document.images].filter(i => i.complete && !i.naturalWidth).length, cut: [...document.querySelectorAll('.tile .txt')].filter(t => t.offsetHeight > t.parentElement.offsetHeight * 0.85).length, first: document.querySelector('.tile')?.getBoundingClientRect().top }));
      if (f.over > 0) say(`${name}: ${path} scrolls sideways by ${f.over}px`);
      if (f.broken) say(`${name}: ${path} has ${f.broken} broken pictures`);
      if (f.cut) say(`${name}: ${path} has ${f.cut} tiles where the text hides the picture`);
      if (path === '/' && f.tiles < 10) say(`${name}: the store page shows only ${f.tiles} items`);
      if (path === '/' && f.first > 480) say(`${name}: visitors must scroll before seeing any item`);
    }
    await page.goto(base + '/'); await page.fill('#q', 'prime');
    if (!(await page.waitForSelector('#hits a', { timeout: 8000 }).catch(() => 0))) say(`${name}: search is not working`);
  }
}
await browser.close();
console.log(problems.length ? `${problems.length} problem(s) found.` : 'Inspection passed.');
process.exit(problems.length ? 1 : 0);
