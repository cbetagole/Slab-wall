// Finds two more PSA sets and their counts. The key is never printed or saved.
import fs from 'node:fs';
const KEY = (process.env.COMPSNIPER_KEY || '').trim(); if (!KEY) { console.log('no key'); process.exit(0) }
const out = [], ask = async p => { const r = await fetch('https://api.compsniper.com/v1/psa/' + p, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(90000) }); const body = await r.json().catch(() => null), left = r.headers.get('x-usage-remaining'); out.push({ p, status: r.status, left, body }); console.log(p, r.status, 'left', left); await new Promise(k => setTimeout(k, 2500)); return body };
const S = await ask('sets?game=yugioh&count=100&keyword=' + encodeURIComponent('YU-GI-Oh! Promo'));
for (const y of ['2004', '2005']) { const m = (S?.items || []).find(i => String(i.year) === y && /^yu-gi-oh!? promo( jump magazine)?$/i.test(i.name.trim())); if (m) await ask('set?headingId=' + m.headingId) }
fs.writeFileSync('psa/more.json', JSON.stringify(out));
