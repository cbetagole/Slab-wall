// Counts PSA's recorded sales of each card in its exact edition and grade: the last 12 months, 2 years and 5 years.
// It also counts the different slabs behind those sales by cert number, so the app can show how many have no recorded sale.
// Most cards take one CompSniper search and busy ones two or three. The key comes from the repository secret COMPSNIPER_KEY and is never printed or saved.
import fs from 'node:fs';
const here = f => new URL(f, import.meta.url), read = f => JSON.parse(fs.readFileSync(here(f), 'utf8')), API = process.env.API || 'https://api.compsniper.com/v1/psa/card', KEY = (process.env.COMPSNIPER_KEY || '').trim();
const MOST = 130, OLD = 85 * 864e5, WAIT = +(process.env.WAIT ?? 2500);
if (!KEY) { console.log('No COMPSNIPER_KEY secret yet, so nothing was looked up.'); process.exit(0) }
const cards = read('cards.json'), all = read('counts.json'), rows = read('sales.json'), now = new Date(), today = now.toISOString().slice(0, 10);
const ago = m => { const d = new Date(now); d.setMonth(d.getMonth() - m); return d.toISOString().slice(0, 10) };
let used = 0, left = null; class Stop extends Error {}
async function ask(c, months) {
  if (used >= MOST || +left > 0 && +left <= 6) /* 0 with answers still coming means bought credits are in use */ throw new Stop('The last few searches are kept for the pop report.'); await new Promise(k => setTimeout(k, WAIT));
  const r = await fetch(`${API}?${new URLSearchParams({ specId: c.spec, grade: c.grade, timeRange: months, count: 50 })}`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(90000) }), b = await r.json().catch(() => null);
  if (r.status === 402 || r.status === 429) throw new Stop(`No searches left for now. More on ${b?.reset_at || b?.error?.reset_at || b?.details?.reset_at || 'an unknown date'}.`);
  if (r.status === 401 || r.status === 403) { process.exitCode = 1; throw new Stop('CompSniper didn’t accept the key. Check the COMPSNIPER_KEY secret.') }
  if (!r.ok) throw new Error(`error ${r.status}`); used++; left = r.headers.get('x-usage-remaining');
  if (String(b?.card?.specId) !== c.spec) throw new Error('PSA answered with a different card');
  const n = (b.priceByGrade || []).find(g => String(g.grade) === c.grade)?.sales || 0, L = (b.items || []).map(x => [String(x.saleDate).slice(0, 10), x.salePrice, x.saleType, x.marketplace, x.url, String(x.certNumber || '')]);
  return { n, L, full: L.length >= n };
}
const old = c => !all[c.key] || now - new Date(all[c.key].at) > OLD, due = cards.filter(c => old(c) || !all[c.key].u); let done = 0, bad = 0;
for (const c of due) {
  try {
    const ever = await ask(c, 0), L = ever.L.sort((a, b) => a[0] < b[0] ? 1 : -1);
    // the list holds the latest 50 sales, so it can be counted only as far back as it reaches
    const count = m => ever.full || L.at(-1)?.[0] < ago(m) ? L.filter(x => x[0] >= ago(m)).length : null;
    let n = all[c.key]?.n, at = all[c.key]?.at;
    if (old(c)) { n = []; at = today; for (const m of [60, 24, 12]) n.unshift(count(m) ?? (await ask(c, m)).n) }
    const [one, two, five] = n; if (!(one <= two && two <= five && five <= ever.n)) throw new Error(`the counts don’t add up: ${one}, ${two}, ${five}, ${ever.n}`);
    // [different slabs seen, sales whose slab isn't known]: sales past the 50 listed, or listed without a cert number
    const slabs = (rows, total) => { const certs = rows.map(x => x[5]).filter(Boolean); return [new Set(certs).size, Math.max(0, total - certs.length)] }, late = L.filter(x => x[0] >= ago(24));
    all[c.key] = { at, n, u: { at: today, two: slabs(late, count(24) ?? Math.max(two, late.length)), ever: slabs(L, ever.n) } }; rows[c.key] = L; done++; bad = 0; console.log(`${c.name}: ${one}, ${two}, ${five}, ${ever.n} ever`);
  } catch (e) { console.log(e instanceof Stop ? e.message : `${c.name}: ${e.message}`); if (e instanceof Stop || ++bad >= 4) break }
}
const put = (f, o) => fs.writeFileSync(here(f), '{\n' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(o[k])).join(',\n') + '\n}\n'); put('counts.json', all); put('sales.json', rows);
console.log(`${done} of ${due.length} cards counted with ${used} searches. ${left ?? 'Unknown'} left.`);
