// Everything specific to Warframe lives in this folder. To add a game, copy the shape of this file.
import { fetchSnapshot, validate } from './feed.js';
import { refreshCatalogue, retype } from './catalogue.js';

import notices from './notices.js';
export default {
  notices,
  id: 'warframe',
  gameName: 'Warframe',
  siteName: 'Warframe Today',
  // Change this one line once you own a domain. Used for Google, link previews and the sitemap.
  siteUrl: 'https://warframetoday.com',
  tagline: "What's in the Warframe store right now",
  description: "Today's Warframe store: Baro Ki'Teer, Prime Resurgence, Darvo's daily deal and limited-time skins, with prices, countdowns and when each item was last sold.",
  publisher: 'Digital Extremes Ltd.',
  sourceNote: "Live stock comes from Warframe's public game feed, read directly or through the community service warframestat.us. Past stock comes from daily copies of that same feed: near-daily since 10 June 2024, with gaps before that back to May 2023, and two since: 16 to 21 August and 1 to 14 November 2026. Baro's visit on 6 November 2026 fell in the second, so its stock list comes from the community-run Warframe wiki (wiki.warframe.com, CC BY-NC-SA). Other offers that came and went inside a gap are missing, so treat counts as minimums.",
  recordsFrom: 'May 2023',
  charts: true, // the extra chart pages in core/insights.js need this game's sellers
  // Listed as discontinued by the community wiki, so left out of the "longest away" ranking.
  retired: ["Corrupted Bombard Specter", "Corrupted Bombard Specter Blueprint", "Elixis Latron Chest Plate", "Elixis Latron Leg Plate", "Elixis Latron Shoulder Plate"],
  // Daily records start here. Waits and monthly totals ignore anything earlier, because gaps would distort them.
  solidFrom: Date.UTC(2024, 5, 10),
  // Order and shades checked so neighbouring colours stay distinct, including for colour-blind visitors.
  chart: { sales: '#e0566f', baro: '#2fa394', darvo: '#d9692a', market: '#7c74e0', prime: '#b98a25' },
  shops: [
    { id: 'baro', name: "Baro Ki'Teer", via: "from Baro Ki'Teer", blurb: 'Travelling Void Trader. Usually lands at a relay every two weeks and stays 48 hours.', accent: '#2fb3a3', page: 'baro', calendar: true },
    { id: 'darvo', name: "Darvo's deal", via: "as Darvo's daily deal", ends: 'changes in', blurb: 'One item a day, limited stock.', accent: '#ee7a35', small: true },
    { id: 'sales', name: 'Market sales', via: 'in a Market sale', blurb: 'Short discounts on regular Market items.', accent: '#e0566f', small: true },
    { id: 'prime', name: 'Prime Resurgence', via: 'from Varzia', ends: 'rotates in', blurb: "Varzia's vaulted Prime gear and relics, in Maroo's Bazaar on Mars.", accent: '#dba63a', page: 'prime-resurgence' },
    { id: 'market', name: 'Limited-time Market items', via: 'as a limited-time Market item', blurb: 'Seasonal and event items that leave on a set date.', accent: '#7c74e0' },
  ],
  currencies: {
    platinum: { name: 'Platinum', short: 'platinum' }, ducats: { name: 'Ducats', short: 'ducats' },
    credits: { name: 'Credits', short: 'credits' }, regal: { name: 'Regal Aya', short: 'Regal Aya' }, aya: { name: 'Aya', short: 'Aya' },
  },
  help: [
    ['Platinum', 'The premium currency. Bought with real money or earned by trading with other players.'],
    ['Credits', 'The everyday currency you earn by playing.'],
    ['Ducats', "Used only by Baro Ki'Teer. You get them by handing in spare Prime parts at a relay's Ducat Kiosk."],
    ['Aya', 'Earned in missions and bounties. Buys Void Relics and some cosmetics from Varzia.'],
    ['Regal Aya', 'Bought with real money and spent on ready-made Prime gear at Prime Resurgence.'],
  ],
  // Paste your ad network's code here once you are approved. Empty = nothing is shown.
  // GoatCounter account name, e.g. 'warframetoday'. Empty means no visitor counter. Only fill it in once the owner has created the account.
  counter: '',
  ads: { head: '', store: '', item: '' },
  // Names a past stock window, e.g. "Sevagoth Prime, Hydroid Prime".
  windowTitle: (shop, items) => (shop === 'prime' ? (l => (l.length > 5 ? `${l.slice(0, 4).join(', ')} and ${l.length - 4} more` : l.join(', ')))(items.filter(i => i.type === 'Warframe').map(i => i.name)) : ''),
  fetchSnapshot, validate, refreshCatalogue, retype,
};
