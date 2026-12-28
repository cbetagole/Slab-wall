// Looks up the last two years of eBay sales for each card in cards.json and saves them in sales.json.
// Cards.json lists the dearest cards first, so they are looked up first. The key comes from the repository secret COMPSNIPER_KEY and is never printed or saved.
import fs from 'node:fs';
const here = f => new URL(f, import.meta.url), API = process.env.API || 'https://api.compsniper.com/v1/research/sold', KEY = (process.env.COMPSNIPER_KEY || '').trim();
const MOST = 95, OLD = 27 * 864e5, WAIT = +(process.env.WAIT ?? 2500); // the free plan has 100 searches a month
if (!KEY) { console.log('No COMPSNIPER_KEY secret yet, so nothing was looked up.'); process.exit(0) }

// the same matching rules the app uses
const mod = { exports: {} }; new Function('module', fs.readFileSync(here('../data.js'), 'utf8') + fs.readFileSync(here('../cards.js'), 'utf8'))(mod);
const { saleKey, saleWords, saleFits, readSales, joinSales } = mod.exports;
const cards = JSON.parse(fs.readFileSync(here('cards.json'), 'utf8')), all = JSON.parse(fs.readFileSync(here('sales.json'), 'utf8'));
const NOT = fs.existsSync(here('not.json')) ? JSON.parse(fs.readFileSync(here('not.json'), 'utf8')) : {}; // sales eBay's own details say aren't the card
const today = new Date(), day = d => d.toISOString().slice(0, 10), from = new Date(today); from.setFullYear(from.getFullYear() - 2);
let used = 0;

class Stop extends Error {}
async function ask(card, wide) {
  if (used >= MOST) throw new Stop(`Used ${MOST} searches, so the rest wait for the next run.`);
  used++; await new Promise(r => setTimeout(r, WAIT));
  const q = new URLSearchParams({ keyword: saleWords(card, wide), startDate: day(from), endDate: day(today), ebaySite: 'ebay.com', sort: 'lastSoldDescending', limit: '50', page: '1' });
  const r = await fetch(`${API}?${q}`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(90000) });
  if (r.status === 401 || r.status === 403) { const e = new Stop('CompSniper didn’t accept the key. Check the COMPSNIPER_KEY secret.'); e.bad = true; throw e }
  if (r.status === 402 || r.status === 429) throw new Stop('No searches left for now, so the rest wait for the next run.');
  if (!r.ok) throw new Error(`error ${r.status}`);
  return readSales(await r.json());
}

const due = cards.filter(c => { const s = all[saleKey(c)]; return !s || today - new Date(s.at) > OLD });
// cards never checked come first, then the ones checked longest ago
due.sort((a, b) => (all[saleKey(a)]?.at || '').localeCompare(all[saleKey(b)]?.at || ''));
let done = 0, failed = 0, bad = false;
for (const c of due) {
  try {
    const fits = L => L.filter(x => !NOT[x[3]] && saleFits(c, x[2]) && x[0] >= day(from));
    let got = fits(await ask(c, false));
    // nothing under its number: once every card has had a turn, try again without it
    if (!got.length && c.no && used + (due.length - done - 1) < MOST) got = fits(await ask(c, true));
    const k = saleKey(c); all[k] = { at: day(today), rows: joinSales(got, all[k]?.rows || []).filter(x => x[0] >= day(from)) }; done++; failed = 0;
    console.log(`${c.set}-${c.no} ${c.name}: ${all[k].rows.length} sales`);
  } catch (e) {
    if (e instanceof Stop) { console.log(e.message); bad = !!e.bad; break }
    console.log(`${c.set}-${c.no} ${c.name}: ${e.message}`); if (++failed >= 4) { console.log('CompSniper isn’t answering, so it stopped.'); break }
  }
}
fs.writeFileSync(here('sales.json'), '{\n' + Object.keys(all).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(all[k])).join(',\n') + '\n}\n');
console.log(`${done} of ${due.length} cards checked with ${used} searches.`);
if (bad) process.exitCode = 1;
