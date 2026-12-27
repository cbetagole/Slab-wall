// One small try of CompSniper's PSA set counts. The key is never printed or saved.
import fs from 'node:fs';
const KEY = (process.env.COMPSNIPER_KEY || '').trim(); if (!KEY) { console.log('no key'); process.exit(0) }
const L = ['set?headingId=54244', 'set?headingId=54254', 'set?headingId=49709', 'search?count=20&keyword=yu-gi-oh+movie+blue-eyes+shining+dragon', 'search?count=20&keyword=yu-gi-oh+shonen+jump+blue-eyes+ultimate+dragon'], out = [];
for (const p of L) {
  const r = await fetch('https://api.compsniper.com/v1/psa/' + p, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(90000) });
  const body = await r.json().catch(() => null), left = r.headers.get('x-usage-remaining'); out.push({ p, status: r.status, left, body }); console.log(p, r.status, 'left', left);
  if ([401, 402, 403, 429].includes(r.status)) break; await new Promise(k => setTimeout(k, 2500));
}
fs.writeFileSync('psa/sets.json', JSON.stringify(out));
