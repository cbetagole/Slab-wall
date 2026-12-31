// Counts the eBay listings open right now for each card in sales/cards.json, finds the lowest Buy It Now price, and saves both in live.json.
// It uses eBay's free Browse API. The two keys come from the repository secrets EBAY_APP_ID and EBAY_CERT_ID and are never printed or saved.
// Titles hide what the slab really is, so it also reads the printed label in the listing's photos (free, with tesseract). Photos are never kept, and nothing about sellers is.

import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const here = f => new URL(f, import.meta.url), HOST = process.env.API || 'https://api.ebay.com', ID = (process.env.EBAY_APP_ID || '').trim(), SECRET = (process.env.EBAY_CERT_ID || '').trim(), WAIT = +(process.env.WAIT ?? 300);
if (!ID || !SECRET) { console.log('No eBay keys yet, so nothing was looked up.'); process.exit(0) }
const mod = { exports: {} }; new Function('module', fs.readFileSync(here('../data.js'), 'utf8') + fs.readFileSync(here('../cards.js'), 'utf8'))(mod); // the app's own matching rules
const { saleKey, saleWords, saleFits, isPack } = mod.exports, cards = ['cards', 'more'].flatMap(f => JSON.parse(fs.readFileSync(here(`../sales/${f}.json`), 'utf8'))), // more.json: cards still missing from the set
  old = JSON.parse(fs.readFileSync(here('live.json'), 'utf8')), out = {};
const t = await fetch(`${HOST}/identity/v1/oauth2/token`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${ID}:${SECRET}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope'), signal: AbortSignal.timeout(30000) });
if (!t.ok) { console.log(`eBay didn’t accept the keys (error ${t.status}). Check that they are the Production ones.`); process.exit(1) }
const token = (await t.json()).access_token; let failed = 0, found = 0, read = 0, out_ = 0;

// what eBay's own details say about a listing, since a title can claim anything: [day read, graded, company, grade, language, cert, label: 'ok', what's wrong, or '' when it can't be read]. Each listing is read once.
const seen = JSON.parse(fs.existsSync(here('checked.json')) ? fs.readFileSync(here('checked.json'), 'utf8') : '{}'), today = new Date().toISOString().slice(0, 10), COMPANY = { PSA: /\bPSA\b|Professional Sports Auth/i, BGS: /\bBGS\b|Beckett/i, CGC: /\bCGC\b|Certified Guaranty/i, SGC: /\bSGC\b|Sportscard Guaranty/i };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-')), WAYS = [['42%', '2000x', [], '11'], ['30%', '2600x', ['-sharpen', '0x1.5'], '6'], ['100%', '2400x', [], '11'], ['42%', '2200x', ['-lat', '60x60+6%'], '11']];
let canRead = true; try { execFileSync('tesseract', ['--version'], { stdio: 'ignore' }) } catch { canRead = false; console.log('No label reader here, so labels are not checked.') }
// what a PSA label says: LOB's North American one reads LEGEND/BLUE EYES - 1ST ED, the others 1ST EDITION - ASIAN-ENGLISH, SPANISH and so on, or number the card E086 or A052
function labelSays(t) {
  t = t.toUpperCase().replace(/[—–_]/g, '-'); const m = [[/BECKETT|\bBCCG\b|\bBGS\b/, 'a Beckett slab'], [/CERTIFIED GUARANTY|\bCGC\b/, 'a CGC slab'], [/AS[IL1]AN\b|SIAN.{0,4}ENG[IL1]/, 'Asian English'], [/AUSTRAL[IL1]A/, 'Australian'], [/SPAN[IL1]SH/, 'Spanish'], [/\bGERMAN\b/, 'German'], [/\bFRENCH\b/, 'French'], [/\bITAL[IL1]AN\b/, 'Italian'], [/PORTUGU/, 'Portuguese'], [/\bKOREAN\b/, 'Korean'], [/EUROPEAN|LOB ?#? ?[E€][O0-9]\d\d\b/, 'European']].find(x => x[0].test(t));
  return m ? m[1] : /LEG[A-Z]{1,3} ?\/|\/ ?BLUE|EYES ?-? ?1ST ?ED\b|\b1ST ED\b(?!IT)/.test(t) ? 'ok' : '';
}
async function label(urls) {
  if (!canRead) return ['', '']; const f = path.join(TMP, 'i.jpg'), o = path.join(TMP, 'o.png'), P = []; let cert = '';
  for (const u of urls.slice(0, 3)) { const p = await fetch(u.replace(/s-l\d+/, 's-l1600'), { signal: AbortSignal.timeout(30000) }).catch(() => null); if (p?.ok) P.push(Buffer.from(await p.arrayBuffer())) }
  for (const [crop, size, more, psm] of WAYS) for (const b of P) try {
    fs.writeFileSync(f, b); execFileSync('convert', [f, '-gravity', 'north', '-crop', `100%x${crop}+0+0`, '+repage', '-colorspace', 'Gray', '-resize', size, '-normalize', ...more, o], { stdio: 'ignore', timeout: 60000 });
    const t = execFileSync('tesseract', [o, '-', '--psm', psm], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 90000 }).toString().replace(/\s+/g, ' '), s = labelSays(t); cert ||= /\b\d{8,9}\b/.exec(t)?.[0] || ''; if (s) return [s, cert];
  } catch {}
  return ['', cert];
}
const UNTIL = Date.now() + 20 * 6e4; // labels left after twenty minutes are read on the next run
async function facts(id, c) {
  const lob = c.set === 'LOB' || isPack(c); if (seen[id]?.length >= (lob ? 7 : 5)) return seen[id];
  const r = await fetch(`${HOST}/buy/browse/v1/item/get_item_by_legacy_id?legacy_item_id=${id}`, { headers: { Authorization: `Bearer ${token}`, 'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US' }, signal: AbortSignal.timeout(30000) }); await new Promise(k => setTimeout(k, WAIT));
  if (!r.ok) { if ([401, 403, 429].includes(r.status)) { const e = new Error(`error ${r.status}`); e.stop = true; throw e } return null }
  const b = await r.json(), D = (b.conditionDescriptors || []).map(d => [d.name, (d.values || []).map(v => v.content).join(' ')]), A = (b.localizedAspects || []).map(a => [a.name, a.value]), of = n => (D.find(x => x[0] === n) || A.find(x => x[0] === n) || [])[1] || '';
  const late = Date.now() > UNTIL, [says, num] = !lob || late ? ['', ''] : await label([b.image, ...(b.additionalImages || [])].map(x => x?.imageUrl).filter(Boolean));
  return seen[id] = [today, b.conditionId === '2750' || b.conditionId !== '4000' && (/^yes$/i.test(of('Graded')) || of('Professional Grader')) ? 1 : b.conditionId || /^no$/i.test(of('Graded')) ? 0 : null, of('Professional Grader'), of('Grade'), of('Language'), of('Certification Number').replace(/\D/g, '') || num, ...(lob && !late ? [says] : [])];
}
// why a listing isn't this card after all; '' when nothing contradicts it
function wrong(c, f) {
  if (!f) return ''; const [, graded, who, grade, lang, , says] = f, n = /\d+(\.\d)?/.exec(grade)?.[0];
  return graded === 0 && !isPack(c) ? 'not graded' : who && COMPANY[c.co] && !COMPANY[c.co].test(who) ? `graded by ${who}` : n && n !== String(c.grade) ? `grade ${grade}` : lang && (!/english/i.test(lang) || /asia|austral|europ/i.test(lang) && !/asian|europ/i.test(c.ed)) ? lang : (c.set === 'LOB' || isPack(c)) && says && says !== 'ok' && !(/asian/i.test(c.ed) && /asian/i.test(says)) && !(/europ/i.test(c.ed) && /europ/i.test(says)) && !(c.co === 'BGS' && /beckett/i.test(says)) && !(c.co === 'CGC' && /cgc/i.test(says)) ? `the label says ${says}` : '';
}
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
  try { const all = [...new Map([...await ask(c, false), ...(c.no ? await ask(c, true) : [])].map(x => [x[3], x])).values()], L = []; all.sort((a, b) => a[0] - b[0]); const slabs = new Set(); for (const x of all) { const f = await facts(x[3], c), no = wrong(c, f) || (f?.[5] && slabs.has(f[5]) ? 'the same slab listed twice' : ''); if (f?.[5]) slabs.add(f[5]); x[5] = f?.[6] === 'ok' ? 0 : 1; read++; if (!no && x[5] && c.set === 'LOB') console.log(`label not readable: ${c.name}, ${x[0]}, ${x[2]}, ${x[3]}`); if (no) { out_ += 1; console.log(`left out, ${no}: ${c.name}, ${x[0]}, ${x[2]}, ${x[3]}`) } else { L.push(x); if (!f || f[1] !== 1 || !f[2] || !f[3]) console.log(`not confirmed ${JSON.stringify(f)}: ${c.name}, ${x[0]}, ${x[2]}, ${x[3]}`) } } const low = L.filter(x => x[4]).sort((a, b) => a[0] + (a[1] || 0) - b[0] - (b[1] || 0))[0]; out[k] = { at: new Date().toISOString().slice(0, 16) + 'Z', n: L.length, low: low ? [...low.slice(0, 4), ...(low[5] && (c.set === 'LOB' || isPack(c)) ? [1] : [])] : null }; if (L.length) found++; failed = 0 }
  catch (e) { if (old[k]) out[k] = old[k]; console.log(`${c.name}: ${e.message}`); if (e.stop || ++failed >= 4) { console.log(e.stop ? 'eBay refused the search. The keys may still need approval, or today’s searches are used up.' : 'eBay isn’t answering, so it stopped.'); for (const x of cards) out[saleKey(x)] ||= old[saleKey(x)]; process.exitCode = 1; break } }
}
fs.writeFileSync(here('live.json'), '{\n' + Object.keys(out).filter(k => out[k]).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(out[k])).join(',\n') + '\n}\n');
// recent sales get the same check while eBay still shows them; one that isn't this card is taken out and kept out
const SF = here('../sales/sales.json'), NF = here('../sales/not.json');
if (fs.existsSync(SF)) try {
  const S = JSON.parse(fs.readFileSync(SF, 'utf8')), N = fs.existsSync(NF) ? JSON.parse(fs.readFileSync(NF, 'utf8')) : {}; let cut = 0, looked = 0;
  for (const c of cards) { const s = S[saleKey(c)]; if (!s) continue; const keep = [];
    for (const x of s.rows) { const f = x[3] && new Date(today) - new Date(x[0]) < 80 * 864e5 ? (looked++, await facts(x[3], c)) : null, no = N[x[3]] || wrong(c, f); if (no) { N[x[3]] = no; cut++; console.log(`sale taken out, ${no}: ${c.name}, ${x[0]}, ${x[1]}, ${x[2]}`) } else keep.push(x) }
    s.rows = keep }
  if (cut) { const put = (f, o) => fs.writeFileSync(f, '{\n' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(o[k])).join(',\n') + '\n}\n'); put(SF, S); put(NF, N) }
  console.log(`${looked} recent sales checked, ${cut} taken out.`);
} catch (e) { console.log(`Sales not checked: ${e.message}`) }
for (const k of Object.keys(seen)) if (new Date(today) - new Date(seen[k][0]) > 90 * 864e5) delete seen[k]; // read again after three months
fs.writeFileSync(here('checked.json'), '{\n' + Object.keys(seen).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(seen[k])).join(',\n') + '\n}\n');
console.log(`${found} of ${cards.length} cards are for sale now. ${read} listings read, ${out_} left out.`);
