// Names, descriptions, regular prices and pictures. Source: warframe-public-export-plus (MIT licence);
// picture files come from Warframe's own content server.
import { getJson, pool } from '../../core/util.js';

const BASE = 'https://raw.githubusercontent.com/calamity-inc/warframe-public-export-plus/senpai/';
const FILES = { Bundles: 'Bundle', Customs: null, Flavour: null, Resources: null, Relics: 'Relic', Weapons: 'Weapon', Upgrades: 'Mod', Warframes: 'Warframe', Sentinels: 'Companion', Gear: 'Gear', BoosterPacks: 'Pack', Recipes: 'Blueprint', Boosters: 'Booster', Keys: 'Key', Arcanes: 'Arcane' };
// Second open source (MIT licence), used only to fill gaps in names and pictures.
const WFCD = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/';
const GAP_FILES = ['Skins', 'Misc', 'Glyphs', 'Resources', 'Gear', 'Sigils', 'Primary', 'Secondary', 'Melee', 'Warframes', 'Sentinels', 'Mods', 'Relics'];
const strip = p => p.replace(/^\/Lotus\/StoreItems\//, '/Lotus/');
const clean = s => (s ?? '').replace(/<[^>]*>/g, '').replace(/\|[A-Z_]+\|/g, '').replace(/\\n|\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
const title = s => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(&-])\p{L}/gu, c => c.toUpperCase()) : s);

function typeOf(file, k, e, name = '') {
  const byName = file !== 'Bundles' && name.match(/ (Syandana|Glyph|Sigil|Emblem|Ephemera|Sugatra|Signa)( [IVXL]+)?$/)?.[1];
  if (byName) return byName;
  if (FILES[file] && file !== 'Weapons') return FILES[file];
  if (file === 'Weapons') return ({ LongGuns: 'Primary weapon', Pistols: 'Secondary weapon', Melee: 'Melee weapon', SpaceGuns: 'Archgun', SpaceMelee: 'Archmelee', SentinelWeapons: 'Companion weapon' })[e.productCategory] ?? 'Weapon';
  const r = [[/ShipDecos|Plush|Bobble/i, 'Decoration'], [/AvatarImage|Glyph/i, 'Glyph'], [/Sigil/i, 'Sigil'], [/Scar(f|ves)|Cape|Syandana/i, 'Syandana'], [/Armor/i, 'Armour'], [/MeleeDangle/i, 'Sugatra'], [/Ephemera|\/Effects\//i, 'Ephemera'], [/Color|Colour/i, 'Colour palette'], [/Emote|Animations|Agile|Noble/i, 'Animation'], [/Helmet/i, 'Helmet'], [/Liset|Ship|LandingCraft/i, 'Ship skin'], [/Operator/i, 'Operator'], [/Backgrounds|Themes|Sounds|\/UI/, 'Interface'], [/Weapon/i, 'Weapon skin'], [/Skins/i, 'Skin']];
  return r.find(([x]) => x.test(k))?.[1] ?? 'Item';
}

// Players' own words for things the export files only as odds and ends. No match means no label, never a vague one.
export function retype(k, { type, name }) {
  if (/JetPack/.test(k) && type === 'Warframe') return 'Archwing';
  if (/\/(NechroTech|ThanoTech)$/.test(k)) return 'Necramech';
  if (type === 'Armour') return 'Armor';
  if (type !== 'Item') return type;
  const r = [[/SongItem/, 'Login music'], [/Diorama/, 'Vignette'], [/Wallpaper/, 'Stencil'], [/PhotoboothTile/, 'Captura scene'], [/Upgrades\/Focus\//, 'Focus lens'], [/KubrowPetPattern/, 'Fur pattern'], [/CustomUI/, 'Interface'], [/NotePacks/, 'Instrument'], [/\/Research\/|Orokin(Catalyst|Reactor)|\/Forma$|UtilityUnlocker/, 'Resource'], [/KubrowEgg|CatbrowGenetic/, 'Companion']];
  return r.find(([x]) => x.test(k))?.[1] ?? '';
}

export async function refreshCatalogue(keys) {
  const names = Object.keys(FILES), data = {};
  await pool([...names, 'dict', 'Images'], 5, async n => { data[n] = await getJson(BASE + (n === 'dict' ? 'dict.en.json' : `Export${n}.json`), { timeout: 60e3 }); });
  const t = k => { const v = clean(data.dict[k]); return v ? title(v) : null; };
  const find = k => { for (const n of names) if (data[n][k]) return [n, data[n][k]]; return null; };
  const nameOf = k => {
    const hit = find(k); if (!hit) return null;
    const [n, e] = hit;
    if (n === 'Relics') return `${e.era} ${e.category} Relic`;
    if (n === 'Recipes') { const r = nameOf(e.resultType); return r ? `${r} Blueprint` : null; }
    return t(e.name);
  };
  // Everything we need a picture for: the items themselves plus whatever is inside each bundle.
  const parts = keys.flatMap(k => (data.Bundles[k]?.components ?? []).map(c => strip(c.typeName)));
  const wanted = new Set([...keys, ...parts]);
  const iconOf = k => { const h = find(k); return h && (h[1].icon ?? (h[0] === 'Recipes' ? find(h[1].resultType)?.[1]?.icon : null)); };
  const official = k => { const i = iconOf(k), hash = i && data.Images[i]?.contentHash; return hash ? `https://content.warframe.com/PublicExport${i}!${hash}` : null; };
  const extra = {};
  await pool(GAP_FILES, 4, async f => {
    for (const i of await getJson(`${WFCD}json/${f}.json`, { timeout: 60e3 })) if (wanted.has(i.uniqueName) && !extra[i.uniqueName]) extra[i.uniqueName] = { name: i.name, image: i.imageName ? `${WFCD}img/${encodeURIComponent(i.imageName)}` : null };
  });
  const picture = k => official(k) ?? extra[k]?.image ?? null;

  const out = {};
  for (const k of keys) {
    const hit = find(k), name = (hit && nameOf(k)) ?? extra[k]?.name;
    if (!name) { out[k] = { name: null }; continue; }
    const [n, e] = hit ?? ['Customs', {}];
    out[k] = {
      name, type: typeOf(n, k, e, name), desc: n === 'Relics' ? null : clean(data.dict[e.description]) || null,
      regular: e.platinumCost && !e.excludeFromMarket ? e.platinumCost : null,
      image: picture(k),
      contents: n === 'Bundles' ? (e.components ?? []).map(c => ({ item: strip(c.typeName), name: nameOf(strip(c.typeName)) ?? extra[strip(c.typeName)]?.name, qty: c.purchaseQuantity ?? 1, image: picture(strip(c.typeName)) })).filter(c => c.name) : undefined,
    };
  }
  return out;
}
