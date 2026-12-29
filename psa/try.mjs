// Tries SellerComps on three cards. The key is never printed or saved.
import fs from 'node:fs';
const K = (process.env.SELLERCOMPS_KEY || '').trim(); if (!K) { fs.writeFileSync('psa/sc.json', '{"error":"no key"}'); process.exit(0) }
const out = {};
for (const [n, s] of [['Flame Swordsman', 464243], ['Dark Gray', 464253], ['Basic Insect', 464250]]) {
  const r = await fetch(`https://api.sellercomps.com/psa/card?specId=${s}&grade=10&timeRange=0&count=50`, { headers: { Authorization: `Bearer ${K}` }, signal: AbortSignal.timeout(120000) }), t = await r.text(); let b; try { b = JSON.parse(t) } catch { b = t.slice(0, 300) }
  out[n] = { status: r.status, headers: Object.fromEntries([...r.headers].filter(h => /limit|remain|usage|quota|reset/i.test(h[0]))), b }; await new Promise(z => setTimeout(z, 2500));
}
fs.writeFileSync('psa/sc.json', JSON.stringify(out));
// run 2
