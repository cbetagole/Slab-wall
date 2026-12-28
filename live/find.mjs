// Counts the eBay listings open right now for each card in sales/cards.json, finds the lowest Buy It Now price, and saves both in live.json.
// It uses eBay's free Browse API. The two keys come from the repository secrets EBAY_APP_ID and EBAY_CERT_ID and are never printed or saved.
// Only the price, title and item number are kept; nothing about sellers.
import fs from 'node:fs';
const here = f => new URL(f, import.meta.url), HOST = process.env.API || 'https://api.ebay.com', ID = (process.env.EBAY_APP_ID || '').trim(), SECRET = (process.env.EBAY_CERT_ID || '').trim(), WAIT = +(process.env.WAIT ?? 300);
if (!ID || !SECRET) { console.log('No eBay keys yet, so nothing was looked up.'); process.exit(0) }
const mod = { exports: {} }; new Function('module', fs.readFileSync(here('../data.js'), 'utf8') + fs.readFileSync(here('../cards.js'), 'utf8'))(mod); // the app's own matching rules
const { saleKey, saleWords, saleFits } = mod.exports, cards = JSON.parse(fs.readFileSync(here('../sales/cards.json'), 'utf8')), old = JSON.parse(fs.readFileSync(here('live.json'), 'utf8')), out = {};
const t = await fetch(`${HOST}/identity/v1/oauth2/token`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${ID}:${SECRET}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope'), signal: AbortSignal.timeout(30000) });
if (!t.ok) { console.log(`eBay didn’t accept the keys (error ${t.status}). Check that they are the Production ones.`); process.exit(1) }
const token = (await t.json()).access_token; let failed = 0, found = 0;

// every open listing that is exactly this card: [price, shipping, title, item number, has a Buy It Now price]
async function ask(c, wide) {
  const L = [];
  for (let at = 0; at < 600; at += 200) {
    const q = new URLSearchParams({ q: saleWords(c, wide), sort: 'price', limit: '200', offset: String(at), filter: 'buyingOptions:{FIXED_PRICE|AUCTION|BEST_OFFER},deliveryCountry:US' });
    const r = await fetch(`${HOST}/buy/browse/v1/item_summary/search?${q}`, { headers: { Authorization: `Bearer ${token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' }, signal: AbortSignal.timeout(30000) }); await new Promise(k => setTimeout(k, WAIT));
    if (!r.ok) { const e = new Error(`error ${r.status}`); e.stop = [401, 403, 429].includes(r.status); throw e }
    const b = await r.json(); for (const i of b.itemSummaries || []) {
      const id = /(?:^|\|)(\d{9,})(?:\||$)/.exec(i.itemId || '')?.[1] || i.legacyItemId, p = i.price?.currency === 'USD' ? +i.price.value : 0, s = i.shippingOptions?.[0]?.shippingCost;
      // a listing for several different cards isn't one copy of this card, so it is left out
      if (id && !i.itemGroupType && !i.itemGroupHref && saleFits(c, i.title || '')) L.push([p, s?.currency === 'USD' ? +s.value : null, i.title, String(id), p > 0 && (i.buyingOptions || []).includes('FIXED_PRICE')]);
    }
    if (!(b.total > at + 200)) break;
  }
  return L;
}
for (const c of cards) {
  const k = saleKey(c);
  try { const L = [...new Map([...await ask(c, false), ...(c.no ? await ask(c, true) : [])].map(x => [x[3], x])).values()], low = L.filter(x => x[4]).sort((a, b) => a[0] + (a[1] || 0) - b[0] - (b[1] || 0))[0]; out[k] = { at: new Date().toISOString().slice(0, 16) + 'Z', n: L.length, low: low ? low.slice(0, 4) : null }; if (L.length) found++; failed = 0 }
  catch (e) { if (old[k]) out[k] = old[k]; console.log(`${c.name}: ${e.message}`); if (e.stop || ++failed >= 4) { console.log(e.stop ? 'eBay refused the search. The keys may still need approval, or today’s searches are used up.' : 'eBay isn’t answering, so it stopped.'); for (const x of cards) out[saleKey(x)] ||= old[saleKey(x)]; process.exitCode = 1; break } }
}
fs.writeFileSync(here('live.json'), '{\n' + Object.keys(out).filter(k => out[k]).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(out[k])).join(',\n') + '\n}\n');
console.log(`${found} of ${cards.length} cards are for sale now.`);
