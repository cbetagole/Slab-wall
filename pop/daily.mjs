// Asks PSA's own free API for the population of every card he owns, once a day, and writes pop.json. The rest of the free lookups go to the
// other cards in specs.json, the ones checked longest ago first. A reading is added only when a count changes, so its date is the day it showed up.
// The token comes from the repository secret PSA_TOKEN and is never printed or saved.
import fs from 'node:fs';
const here = f => new URL(f, import.meta.url), read = f => JSON.parse(fs.readFileSync(here(f), 'utf8')), API = process.env.API || 'https://api.psacard.com/publicapi', TOKEN = (process.env.PSA_TOKEN || '').trim().replace(/^bearer\s+/i, '');
const MOST = 95, KEEP = 400, WAIT = +(process.env.WAIT ?? 700); // PSA's free limit is 100 a day
if (!TOKEN) { console.log('No PSA_TOKEN secret yet, so nothing was looked up.'); process.exit(0) }
const all = read('pop.json'), specs = read('specs.json'), today = process.env.TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
all.daily ||= {}; if (all.used?.[0] !== today) all.used = [today, 0];
const names = all.grades.map(g => 'Grade' + g.replace('.', '_')), queue = [...Object.entries(specs.mine).filter(([k]) => all.daily[k] !== today), ...Object.entries(specs.others).filter(([k]) => all.daily[k] !== today).sort((a, b) => (all.daily[a[0]] || '').localeCompare(all.daily[b[0]] || ''))];
let done = 0, moved = 0, bad = 0, why = '';
for (const [k, spec] of queue) {
  if (all.used[1] >= MOST) break;
  try {
    all.used[1]++; const r = await fetch(`${API}/pop/GetPSASpecPopulation/${spec}`, { headers: { Authorization: `bearer ${TOKEN}`, Accept: 'application/json', 'User-Agent': 'Slab-wall pop check (github.com/cbetagole/Slab-wall)' }, signal: AbortSignal.timeout(30000) });
    if (r.status === 401 || r.status === 403) { const said = (await r.text()).split(TOKEN).join('[token]').replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300); console.log(`PSA said: ${said || 'nothing'} (${r.headers.get('content-type')}, server ${r.headers.get('server')}, cf-mitigated ${r.headers.get('cf-mitigated')}). Token shape: ${/^[\w.~+/=-]+$/.test(TOKEN) ? 'normal characters' : 'has spaces, quotes or other odd characters'}, ${TOKEN.length < 60 ? 'short' : TOKEN.length > 2000 ? 'very long' : 'usual length'}.`); if (/approved/i.test(said)) { // the token works, but PSA hasn't opened this lookup to the account; keep trying quietly each morning
      why = 'PSA opens this lookup only to approved customers, so nothing was counted. It tries again tomorrow.'; const c = await fetch(`${API}/cert/GetByCertNumber/44394196`, { headers: { Authorization: `bearer ${TOKEN}`, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) }), d = await c.json().catch(() => null); console.log(`Cert lookup: ${c.status}, ${d?.PSACert ? Object.entries(d.PSACert).map(([k, v]) => `${k}=${v}`).join('; ') : d?.Message || d?.ServerMessage || 'no details'}`); break }
    why = `PSA didn’t accept the token (error ${r.status}). Make a new one and update the PSA_TOKEN secret.`; process.exitCode = 1; break }
    if (r.status === 429) { why = 'Today’s free PSA lookups are used up, so the rest wait for tomorrow.'; break }
    if (!r.ok) throw new Error(`error ${r.status}`);
    const b = await r.json(), p = b?.PSAPop; if (String(b?.SpecID) !== spec || !Number.isInteger(p?.Total) || !Number.isInteger(p.Grade10)) throw new Error('PSA’s answer wasn’t a population');
    const n = names.map(g => p[g] || 0), now = [today, n, p.Total], since = all.daily[k];
    // the first PSA reading starts the card's history over, since the monthly numbers came from another place and can differ
    if (!since) all.cards[k] = [now];
    else { const L = all.cards[k], last = L.at(-1), same = last[2] === p.Total && last[1].every((x, i) => x === n[i]); if (!same) { if (since > last[0] && since < today) L.push([since, last[1], last[2]]); all.cards[k] = [...L.filter(x => x[0] !== today), now].slice(-KEEP); moved++ } }
    all.daily[k] = today; done++; bad = 0;
  } catch (e) { console.log(`${k}: ${e.message}`); if (++bad >= 4) { why = 'PSA isn’t answering, so it stopped.'; process.exitCode = 1; break } }
  await new Promise(r => setTimeout(r, WAIT));
}
const J = JSON.stringify, lines = o => '{\n' + Object.keys(o).sort().map(k => J(k) + ':' + J(o[k])).join(',\n') + '\n}';
fs.writeFileSync(here('pop.json'), `{"sets":${J(all.sets || {})},"grades":${J(all.grades)},"used":${J(all.used)},"daily":${lines(all.daily)},"cards":${lines(all.cards)}}\n`);
if (why) console.log(why); console.log(`${done} cards checked, ${moved} changed. ${Object.keys(specs.mine).filter(k => all.daily[k] === today).length} of ${Object.keys(specs.mine).length} of his are up to date.`);
