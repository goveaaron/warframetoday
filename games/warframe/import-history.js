// One-off: loads past stock from a public archive of daily copies of Warframe's feed.
// Needs git installed. You should not need to run this again; the result is saved in data/history.json.
import { execFileSync } from 'node:child_process';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
import { normalise } from './feed.js';
import { loadHistory, saveHistory, record } from '../../core/history.js';
const old = await loadHistory('warframe');
if (old.offers.length && !process.argv.includes('--replace')) { console.error('There is already a history file. Nothing changed.'); process.exit(1); }
const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wf-')), 'a.git');
execFileSync('git', ['clone', '-q', '--bare', 'https://github.com/calamity-inc/warframe-worldstate-history.git', dir]);
const git = (...a) => execFileSync('git', [`--git-dir=${dir}`, ...a], { maxBuffer: 64e6 }).toString();
const h = { observedTo: 0, offers: [], visits: [] }; let n = 0;
for (const c of git('log', '--reverse', '--format=%H', '--', 'worldState.json').trim().split('\n')) {
  let w; try { w = JSON.parse(git('show', `${c}:worldState.json`)); } catch { continue; }
  record(h, normalise(w)); n++;
}
await saveHistory('warframe', h);
console.log(`${n} daily copies read: ${h.offers.length} offers, ${h.visits.length} trader visits.`);
