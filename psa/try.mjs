// Reads eBay's own details for the sold listings that are still readable. Only the grade details are kept. Keys are never printed or saved.
import fs from 'node:fs';
const ID = (process.env.EBAY_APP_ID || '').trim(), SEC = (process.env.EBAY_CERT_ID || '').trim(); if (!ID || !SEC) { console.log('no key'); process.exit(0) }
const S = JSON.parse(fs.readFileSync('psa/sold.json')), out = {}, code = {}, H = 'https://api.ebay.com';
const t = await (await fetch(H + '/identity/v1/oauth2/token', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${ID}:${SEC}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope') })).json();
for (const [k, v] of Object.entries(S)) for (const r of v.rows) {
  const x = await fetch(`${H}/buy/browse/v1/item/get_item_by_legacy_id?legacy_item_id=${r[3]}`, { headers: { Authorization: `Bearer ${t.access_token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' }, signal: AbortSignal.timeout(30000) }).catch(() => null), s = x?.status || 0; const key = s + ' ' + r[0].slice(0, 7); code[key] = (code[key] || 0) + 1;
  if (s === 429) break; if (s === 200) { const b = await x.json(), D = (b.conditionDescriptors || []).map(d => [d.name, (d.values || []).map(v => v.content).join(' ')]), A = (b.localizedAspects || []).map(a => [a.name, a.value]), of = n => (D.find(x => x[0] === n) || A.find(x => x[0] === n) || [])[1] || ''; out[r[3]] = [k, r[0], r[1], r[2], b.conditionId, of('Professional Grader'), of('Grade'), of('Language')] }
  await new Promise(z => setTimeout(z, 150));
}
fs.writeFileSync('psa/soldfacts.json', JSON.stringify({ code, out }, null, 0)); console.log(JSON.stringify(code));
