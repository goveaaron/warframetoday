// Everything specific to Warframe lives in this folder. To add a game, copy the shape of this file.
import { fetchSnapshot, validate } from './feed.js';
import { refreshCatalogue } from './catalogue.js';

export default {
  id: 'warframe',
  gameName: 'Warframe',
  siteName: 'Warframe Today',
  // Change this one line once you own a domain. Used for Google, link previews and the sitemap.
  siteUrl: 'https://warframetoday.com',
  tagline: "What's in the Warframe store right now",
  description: "Today's Warframe store: Baro Ki'Teer, Prime Resurgence, Darvo's daily deal and limited-time skins, with prices, countdowns and when each item was last sold.",
  publisher: 'Digital Extremes Ltd.',
  sourceNote: "Live stock comes from Warframe's public game feed, read directly or through the community service warframestat.us. Past stock comes from daily copies of that same feed: near-daily since 10 June 2024, with gaps before that back to May 2023. Offers that came and went inside a gap are missing, so treat counts as minimums.",
  recordsFrom: 'May 2023',
  // Daily records start here. Waits and monthly totals ignore anything earlier, because gaps would distort them.
  solidFrom: Date.UTC(2024, 5, 10),
  // Order and shades checked so neighbouring colours stay distinct, including for colour-blind visitors.
  chart: { sales: '#e0566f', baro: '#2fa394', darvo: '#d9692a', market: '#7c74e0', prime: '#b98a25' },
  shops: [
    { id: 'baro', name: "Baro Ki'Teer", blurb: 'Travelling trader. Visits a relay for 48 hours, usually every two weeks.', accent: '#2fb3a3', page: 'baro' },
    { id: 'darvo', name: "Darvo's deal", blurb: 'One item, limited stock.', accent: '#ee7a35', small: true },
    { id: 'sales', name: 'Market sales', blurb: 'Short discounts on regular Market items.', accent: '#e0566f', small: true },
    { id: 'prime', name: 'Prime Resurgence', blurb: "Varzia's rotating Prime gear in Maroo's Bazaar, Mars.", accent: '#dba63a', page: 'prime-resurgence' },
    { id: 'market', name: 'Limited-time Market items', blurb: 'Seasonal and event items that leave on a set date.', accent: '#7c74e0' },
  ],
  currencies: {
    platinum: { name: 'Platinum', short: 'platinum' }, ducats: { name: 'Ducats', short: 'ducats' },
    credits: { name: 'Credits', short: 'credits' }, regal: { name: 'Regal Aya', short: 'Regal Aya' }, aya: { name: 'Aya', short: 'Aya' },
  },
  help: [
    ['Platinum', 'The premium currency. Bought with real money or earned by trading with other players.'],
    ['Credits', 'The everyday currency you earn by playing.'],
    ['Ducats', "Used only by Baro Ki'Teer. You get them by handing in spare Prime parts at a relay kiosk."],
    ['Aya', 'Earned in missions and spent on relics at Prime Resurgence.'],
    ['Regal Aya', 'Bought with real money and spent on ready-made Prime gear at Prime Resurgence.'],
  ],
  // Paste your ad network's code here once you are approved. Empty = nothing is shown.
  ads: { head: '', store: '', item: '' },
  // Names a past stock window, e.g. "Sevagoth Prime, Hydroid Prime".
  windowTitle: (shop, items) => (shop === 'prime' ? items.filter(i => i.type === 'Warframe').map(i => i.name).join(', ') : ''),
  fetchSnapshot, validate, refreshCatalogue,
};
