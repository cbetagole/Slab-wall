// One small try of CompSniper's PSA price lookup. The key is never printed or saved.
import fs from 'node:fs';
const KEY = (process.env.COMPSNIPER_KEY || '').trim(); if (!KEY) { console.log('no key'); process.exit(0) }
const L = [['2002 Yu-Gi-Oh Legend of Blue Eyes 1st Edition Flame Swordsman 003', '10'], ['2002 Yu-Gi-Oh Legend of Blue Eyes 1st Edition Follow Wind 098', '10'], ['2002 Yu-Gi-Oh Legend of Blue Eyes 1st Edition Machine Conversion Factory 096', '10'], ['2003 Yu-Gi-Oh Game Boy Advance Secret Slifer the Sky Dragon 001', '10'], ['1968 Topps Johnny Bench 247', '2']], out = [];
for (const [keyword, grade] of L) {
  const r = await fetch('https://api.compsniper.com/v1/psa/card?' + new URLSearchParams({ keyword, grade, count: '10', timeRange: '24' }), { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(90000) });
  const body = await r.json().catch(() => null); out.push({ keyword, grade, status: r.status, body }); console.log(keyword, r.status);
  if ([401, 402, 403, 429].includes(r.status)) break; await new Promise(k => setTimeout(k, 2500));
}
fs.writeFileSync('psa/result.json', JSON.stringify(out, null, 1));
