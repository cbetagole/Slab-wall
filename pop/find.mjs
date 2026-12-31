// Reads PSA's population for whole sets and adds a dated count to pop.json. One search covers a set.
// The key comes from the repository secret COMPSNIPER_KEY and is never printed or saved.
import fs from 'node:fs';
const here = f => new URL(f, import.meta.url), API = process.env.API || 'https://api.compsniper.com/v1/psa/set', KEY = (process.env.COMPSNIPER_KEY || '').trim();
const OLD = 27 * 864e5, KEEP = 36, WAIT = +(process.env.WAIT ?? 2500);
const sets = JSON.parse(fs.readFileSync(here('sets.json'), 'utf8')), all = JSON.parse(fs.readFileSync(here('pop.json'), 'utf8'));
const found = fs.existsSync(here('found.json')) ? JSON.parse(fs.readFileSync(here('found.json'), 'utf8')) : {};
all.sets ||= {}; all.cards ||= {}; all.daily ||= {}; // daily.mjs keeps these from PSA itself
const today = new Date().toISOString().slice(0, 10), GR = ['1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '10'];

// which app card a PSA row is; '' when the app has no exact match for it
function keyOf(s, i) {
  if (s.cards) return s.cards[i.specId] || '';
  if (s.pack) return /^1st edition$/i.test((i.variety || '').trim()) && Object.values(i).some(v => typeof v === 'string' && /^foil pack$/i.test(v.trim())) ? s.pack : ''; // the sealed pack, North American 1st Edition only
  const v = (i.variety || '').trim().toLowerCase(), no = String(i.cardNumber || '').replace(/^#/, '');
  return s.set === 'LOB' && /^\d{3}$/.test(no) ? v === '1st edition' ? `LOB-${no}-1st` : v === '' ? `LOB-${no}-unl` : '' : '';
}
// adds one reading: [date, copies in each grade of GR, copies in every grade]
export function add(s, body, date) {
  const seen = {}; let n = 0;
  for (const i of body.items || []) {
    const k = keyOf(s, i), p = i.population; if (!k || all.daily[k] || !p || !(p.total >= 0)) continue;
    if (seen[k]) { delete found[k]; console.log(`Two rows fit ${k}, so it was left out.`); delete all.cards[k]; continue } seen[k] = 1; if (s.pack) found[k] = String(i.specId); // the sales counts need PSA's own number for it
    const by = Object.fromEntries((p.grades || []).map(g => [String(g.grade), g.count])), L = (all.cards[k] || []).filter(x => x[0] !== date);
    all.cards[k] = [...L, [date, GR.map(g => by[g] || 0), p.total]].sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-KEEP); n++;
  }
  if (s.pack && !n) console.log('No exact match for the pack. Rows: ' + (body.items || []).map(i => JSON.stringify({ ...i, population: i.population?.total })).join(' ').slice(0, 1500));
  if (n || s.pack) all.sets[s.id] = date; return n;
}
export const save = () => { fs.writeFileSync(here('found.json'), JSON.stringify(found) + '\n'); fs.writeFileSync(here('pop.json'), `{"sets":${JSON.stringify(all.sets)},"grades":${JSON.stringify(GR)},"used":${JSON.stringify(all.used || [])},"daily":${JSON.stringify(all.daily)},"cards":{\n${Object.keys(all.cards).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(all.cards[k])).join(',\n')}\n}}\n`) };

if (process.env.SEED) { const S = JSON.parse(fs.readFileSync(process.env.SEED, 'utf8')); for (const s of sets) if (S[s.id]) console.log(s.name, add(s, S[s.id], today)); save(); process.exit(0) }
// this is only the spare: while PSA's own daily counts are coming in, it doesn't spend any searches
if (Object.values(all.daily).some(d => new Date() - new Date(d) < 7 * 864e5)) { console.log('PSA’s daily counts are up to date, so nothing was looked up here.'); process.exit(0) }
if (!KEY) { console.log('No COMPSNIPER_KEY secret yet, so nothing was looked up.'); process.exit(0) }
for (const s of sets.filter(s => !all.sets[s.id] || new Date() - new Date(all.sets[s.id]) > OLD)) {
  try {
    const r = await fetch(`${API}?headingId=${s.id}`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(90000) });
    if (r.status === 401 || r.status === 403) { console.log('CompSniper didn’t accept the key. Check the COMPSNIPER_KEY secret.'); process.exitCode = 1; break }
    if (r.status === 402 || r.status === 429) { console.log('No searches left for now, so the rest wait for the next run.'); break }
    if (!r.ok) throw new Error(`error ${r.status}`);
    console.log(`${s.name}: ${add(s, await r.json(), today)} cards, ${r.headers.get('x-usage-remaining') ?? 'unknown'} searches left`);
  } catch (e) { console.log(`${s.name}: ${e.message}`) }
  await new Promise(k => setTimeout(k, WAIT));
}
save();
