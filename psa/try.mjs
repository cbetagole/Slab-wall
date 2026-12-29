// Reads the slab label in each listing's photos with free text recognition, to tell Asian-English copies apart. Photos are never saved. Keys are never printed.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const ID = (process.env.EBAY_APP_ID || '').trim(), SEC = (process.env.EBAY_CERT_ID || '').trim(), H = 'https://api.ebay.com', D = JSON.parse(fs.readFileSync('psa/listings.json'));
const t = await (await fetch(H + '/identity/v1/oauth2/token', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${ID}:${SEC}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope') })).json(), out = {};
const read = (f, a, psm) => { try { execFileSync('convert', [f, ...a, '/tmp/o.png']); return execFileSync('tesseract', ['/tmp/o.png', '-', '--psm', psm], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().replace(/\s+/g, ' ').trim() } catch { return '' } };
for (const [k, L] of Object.entries(D)) for (const i of L) { const r = await fetch(`${H}/buy/browse/v1/item/get_item_by_legacy_id?legacy_item_id=${i.id}`, { headers: { Authorization: `Bearer ${t.access_token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' } }); if (!r.ok) { out[i.id] = { k, bad: r.status }; continue }
  const b = await r.json(), P = [b.image, ...(b.additionalImages || [])].map(x => x?.imageUrl).filter(Boolean).slice(0, 2), T = [];
  for (const u of P) { const p = await fetch(u.replace(/s-l\d+/, 's-l1600')).catch(() => null); if (!p?.ok) continue; fs.writeFileSync('/tmp/i.jpg', Buffer.from(await p.arrayBuffer())); T.push(read('/tmp/i.jpg', ['-gravity', 'north', '-crop', '100%x42%+0+0', '+repage', '-colorspace', 'Gray', '-resize', '2000x', '-normalize'], '11').slice(0, 400)) }
  out[i.id] = { k, T, n: P.length } }
fs.writeFileSync('psa/ocr.json', JSON.stringify(out));
