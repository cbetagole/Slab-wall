// Pure logic: identifying cards, reading alert text, money. No page access, so it can be tested in node.
const RAR = { C: 'Common', SP: 'Short print', R: 'Rare', SR: 'Super rare', UR: 'Ultra rare', SCR: 'Secret rare' };
const BYNO = Object.fromEntries(LOB.map(r => [r[0], { no: r[0], name: r[1], kind: r[2], attr: r[3], rar: r[4] }]));
const EDS = ['1st Edition', 'Unlimited', '1st Edition, Asian-English', '1st Edition, European', 'Limited or promo', 'Other'];
const norm = s => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9#]+/g, ' ').trim();
const NAMES = LOB.map(r => [r[0], norm(r[1])]).concat([['012', 'trial of nightmare']]).sort((a, b) => b[1].length - a[1].length);

// Which LOB card is a listing title about? A printed set number beats a name; the set's own name is ignored.
function identify(title) {
  const m = /\blob\s*[- ]?\s*(?:en|a|ae|e|na)?\s*[- ]?0*(\d{1,3})\b/i.exec(title);
  if (m) { const no = m[1].padStart(3, '0'); if (BYNO[no]) return no }
  let t = ' ' + norm(title) + ' '; const inSet = /\blob\b|legend of (the )?blue eyes/.test(t);
  t = t.replace(/ (the )?legend of (the )?blue eyes( white dragon)?/, ' ');
  if (!inSet) return '';
  for (const [no, n] of NAMES) if (t.includes(' ' + n + ' ')) return no;
  const h = /#\s*0*(\d{1,3})\b/.exec(title); if (h && BYNO[h[1].padStart(3, '0')]) return h[1].padStart(3, '0');
  return '';
}
// ---------- your own sets: {id, name, code, color, items:[{no, name, rar, set}]} ----------
const nkey = s => String(s ?? '').toUpperCase().trim().replace(/^[A-Z0-9]{2,6}-(?=[A-Z]{0,3}\d)/, '').replace(/^EN(?=\d)/, '').replace(/^0+(?=\d)/, '');
const RARE = /^(?:(?:short|super short|secret|ultra|super|ultimate|ghost|starlight|quarter century|prismatic|gold|holo|reverse|double|illustration|special|hyper|normal|parallel|mosaic|mythic|chase|base|full art|alt art|promo|uncommon|common|rare|foil|insert|autograph|auto|rookie)\b[\w /-]*)$/i;
// Reads a checklist typed or pasted in almost any layout: "001 Name (Rare)", "MRD-001, Name, Rare", tables, or just names
function parseList(text) {
  const NO = '#?((?:[A-Z0-9]{2,6}-)?[A-Z]{0,3}\\d{1,4}[a-z]?(?:\\/\\d{1,4})?)', lines = String(text).split(/\r?\n/).map(l => l.replace(/^[\s*•·–—-]+/, '').trim()).filter(l => l && !/^[-=|:\s]+$/.test(l)), led = new RegExp('^' + NO + '[\\s.):,–—-]+(?=\\S)', 'i');
  const numbered = lines.filter(l => led.test(l) || /^\|?\s*#?\w*-?\d+\s*[|\t]/.test(l)).length >= lines.length * .6, items = [], seen = new Set(), codes = {};
  for (const l of lines) {
    let no = '', name = '', rar = ''; const f = /[|\t]/.test(l) ? l.split(/[|\t]/).map(x => x.trim()).filter(Boolean) : null;
    if (f && f.length > 1) { for (const x of f) { if (!no && new RegExp('^' + NO + '$', 'i').test(x)) no = x.replace('#', ''); else if (name && !rar && RARE.test(x)) rar = x; else if (!name) name = x } }
    else { let r = l; const m = led.exec(r); if (m && (numbered || /-|\//.test(m[1]))) { no = m[1]; r = r.slice(m[0].length) } const p = /\s*[([]([^()[\]]{2,30})[)\]]\s*$/.exec(r); if (p && RARE.test(p[1].trim())) { rar = p[1].trim(); r = r.slice(0, p.index) } else { const q = /\s*(?:,|\s[-–—])\s*([^,–—]{3,30})$/.exec(r); if (q && RARE.test(q[1].trim())) { rar = q[1].trim(); r = r.slice(0, q.index) } } name = r.trim() }
    name = name.replace(/^["“]|["”]$/g, '').slice(0, 80); if (!name || /^(card )?(name|number|no\.?)$/i.test(name)) continue;
    const c = /^([A-Z0-9]{2,6})-/i.exec(no); if (c) codes[c[1].toUpperCase()] = (codes[c[1].toUpperCase()] || 0) + 1;
    const k = nkey(no) + '|' + norm(name); if (seen.has(k)) continue; seen.add(k); items.push({ no, name, rar }); if (items.length >= 600) break;
  }
  const top = Object.entries(codes).sort((a, b) => b[1] - a[1])[0], code = top && top[1] >= items.length * .6 ? top[0] : '';
  if (code) for (const i of items) if (i.no.toUpperCase().startsWith(code + '-')) i.no = i.no.slice(code.length + 1);
  return { code, items };
}
const listText = items => items.map(i => [i.no, i.name + (i.rar ? ` (${i.rar})` : '')].filter(Boolean).join(' ')).join('\n');
// Does this card fill this spot? Lists without a set code or numbers count any printing of the name.
// the number exactly as printed, EN and all: LOB-005 and LOB-EN005 are different printings
const rawNo = s => String(s ?? '').toUpperCase().trim().replace(/^[A-Z0-9]{2,6}-(?=[A-Z]{0,3}\d)/, '').replace(/^([A-Z]*)0+(?=\d)/, '$1');
function fills(S, it, c) {
  const cs = norm(c.set), here = it.set ? cs === norm(it.set) : !!cs && (cs === norm(S.code) || cs === norm(S.name) || !!S.aka && cs === norm(S.aka));
  if (it.no && c.no) return here && (S.strict ? rawNo(it.no) === rawNo(c.no) : nkey(it.no) === nkey(c.no));
  return norm(it.name) === norm(c.name) && (here || !S.code && !it.set);
}
// ---------- looking cards up the way people say them ----------
const fold = s => norm(String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
const NICKS = [[/(arm|leg) of the forbidden one/, 'exodia piece'], [/^exodia the forbidden one/, 'head piece'], [/^(slifer the sky|obelisk the torm|the winged dragon of ra)/, 'egyptian god card'], [/^slifer the sky/, 'osiris'], [/harpie/, 'harpy harpys harpies'], [/^trial of nightmare/, 'trial of hell'], [/^trial of hell/, 'trial of nightmare'], [/^summoned skull/, 'archfiend demon'], [/^jinzo/, 'android psycho shocker'], [/^gaia the fierce/, 'swift'], [/^magician of faith/, 'mof'], [/^polymerization/, 'fusion'], [/^red eyes b dragon/, 'black rebd'], [/^red eyes black dragon/, 'b'], [/^umbreon vmax/, 'moonbreon'], [/charizard/, 'zard'], [/^pokemon trainer|^imposter|^impostor/, 'imposter impostor']];
// other names for a card: nicknames, and the first letters of its words (BEWD, MST, DMG)
const nicks = new Map(), nick = name => { let v = nicks.get(name); if (v != null) return v; const n = fold(name), w = n.split(' '), k = w.filter(x => !/^(of|the|a|and|to)$/.test(x)); v = [...NICKS.filter(N => N[0].test(n)).map(N => N[1]), ...(w.length > 2 ? [w.map(x => x[0]).join('')] : []), ...(k.length > 2 && k.length < w.length ? [k.map(x => x[0]).join('')] : [])].join(' '); nicks.set(name, v); return v };
const says = (text, name, q) => { const h = ' ' + norm(text) + ' ' + nick(name); return h.includes(norm(q)) || fold(q).split(' ').every(w => h.includes(' ' + w)) };
// how many letters are wrong, up to max
function off(a, b, max) { if (Math.abs(a.length - b.length) > max) return max + 1; let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c[j] = v; if (v < lo) lo = v } if (lo > max) return max + 1; p2 = p; p = c } return p[b.length] }
const alike = (x, words) => { if (x.length < 4 || /\d/.test(x)) return []; const max = x.length > 6 ? 2 : 1, H = []; for (const w of words) { if (w.length < 3 || x.length < 6 && w[0] !== x[0]) continue; const d = Math.min(off(x, w, max), w.length > x.length && x.length > 5 ? off(x, w.slice(0, x.length), max) : 9); if (d <= max) H.push([d + (w[0] !== x[0]) * .5, w]) } const best = Math.min(...H.map(h => h[0])); return H.filter(h => h[0] <= best + .5).slice(0, 24) };
const FILLER = /^(psa|bgs|cgc|sgc|gem|mint|1st|first|ed|edition|unlimited|cards?|yugioh|yu|gi|oh|ygo|pokemon|tcg|the|of|a|an|and|in|from|set|no|number|holo|holographic|foil|reverse|shadowless|rare|full|alt|art)$/;
const rars = new Map(), rarOf = c => { let v = rars.get(c.rar); if (v == null) rars.set(c.rar, v = ' ' + fold(c.rar || '')); return v };
// sets: [{hay: ' words that name the set', cards: n, it(i): {name, no, rar, set, f: ' folded name'}, near: true for sets you use}]
// Every word has to fit the card's name, nickname, number, rarity or set. If nothing does, spelling is forgiven, then one word in three.
function findCards(sets, q, max, words) {
  const w = fold(String(q).toLowerCase().replace(/\b(psa|bgs|cgc|sgc|tag)\s*\d+(\.5)?\b/g, ' ').replace(/(\d+)\s*\/\s*\w*\d+/g, '$1').replace(/\b([a-z]{3,4})-?((?:en|e|a)?\d{1,3})\b/g, '$1 $2').replace(/#/g, ' ')).split(' ').filter(Boolean); if (w.join('').length < 2 || w.every(x => FILLER.test(x))) return [];
  const scan = loose => {
    const alt = loose ? w.map(x => alike(x, words())) : [], out = [], glue = w.length > 1 && w.length < 4 && !/\d/.test(w.join('')) ? w.join('') : '', spare = loose ? Math.floor(w.length / 3) + (w.length === 2) : 0; let least = spare;
    for (const S of sets) {
      const hs = S.hay + ' ', code = w.map(x => hs.startsWith(' ' + x + ' ') || !!S.code && fold(S.code) === x), inSet = w.map((x, i) => code[i] || hs.includes(' ' + x + ' ') || x.length > 3 && hs.includes(' ' + x) || loose && x.length > 4 && alt[i].some(y => hs.includes(' ' + y[1] + ' '))), coded = code.some(Boolean);
      for (let n = 0; n < S.cards; n++) {
        const c = S.it(n), nk = c.nk ??= nkey(c.no), flat = loose || glue ? c.fl ??= c.f.replace(/ /g, '') : ''; let named = [], num = 0, wrong = 0, nicked = 0, miss = 0, set = 0, vague = 0, part = 0;
        for (let i = 0; i < w.length; i++) {
          const x = w[i]; let y;
          if (c.f.includes(' ' + x)) { named.push(x); if (!(c.f + ' ').includes(' ' + x + ' ')) part += .6 }
          else if (/\d/.test(x) && nkey(x) === nk) num++;
          else if (x.length > 1 && (c.al ??= ' ' + nick(c.name)).includes(' ' + x)) nicked++, named.push(x);
          else if (inSet[i]) { set++; if (!code[i] && !FILLER.test(x)) vague++ }
          else if (x.length > 3 && rarOf(c).includes(' ' + x)) set++;
          else if (loose && x.length > 3 && flat.includes(x)) wrong += .6, named.push(x);
          else if (loose && (y = alt[i].find(y => c.f.includes(' ' + y[1])))) wrong += y[0], named.push(y[1]);
          else if (!FILLER.test(x) && ++miss > least) break;
        }
        if (miss > least) { if (glue.length > 4 && flat.startsWith(glue)) miss = 0, nicked = 0, wrong = 0, named = [' ']; else continue }
        if (!named.length && !num && !(set && coded)) continue; if (miss < least) least = miss;
        const t = ' ' + named.join(' '); out.push([miss, (!named.length && !num ? w.length === 1 && S.cards > 20 ? -1 : 6 : num && (set || !named.length) ? 0 : c.f === t ? 0 : nicked ? 2.5 : c.f.startsWith(t) ? 1 : 2) + wrong * 1.5 + vague + part, S.near ? 0 : 1, out.length, { it: c, S: S.S || S, set: c.set }]);
      }
    }
    return out.filter(o => o[0] === least || !loose);
  };
  let R = scan(false); if (!R.length) R = scan(true); R.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);
  const seen = new Set(), times = new Map(), A = [], B = []; for (const [, , , , h] of R) { const k = norm(h.set || '') + '|' + (h.it.no ? rawNo(h.it.no) : norm(h.it.name)) + '|' + h.it.f; if (seen.has(k)) continue; seen.add(k); const t = times.get(h.it.f) || 0; times.set(h.it.f, t + 1); (t < 8 ? A : B).push(h); if (A.length >= max) break } return A.concat(B).slice(0, max);
}
// Finds a card from your own sets in a listing title
function identifyIn(sets, title) {
  const t = ' ' + norm(title) + ' ';
  for (const S of sets) {
    const by = S.items.find(i => i.set && i.no && new RegExp('\\b' + i.set + '\\s*-?\\s*' + i.no + '\\b', 'i').test(title)); if (by) return { S, it: by };
    const code = S.code && S.code.replace(/[^A-Za-z0-9]/g, '');
    if (code) { const m = new RegExp('\\b' + code + '\\s*-?\\s*(?:EN)?\\s*-?\\s*([A-Z]{0,2}\\d{1,4})\\b', 'i').exec(title), it = m && S.items.find(i => i.no && nkey(i.no) === nkey(m[1])); if (it) return { S, it } }
    const named = t.includes(' ' + norm(S.name) + ' ') || code && t.includes(' ' + code.toLowerCase() + ' '), rest = t.replace(' ' + norm(S.name) + ' ', ' ');
    if (named || !S.code) { const it = [...S.items].sort((a, b) => b.name.length - a.name.length).find(i => norm(i.name).length > 3 && rest.includes(' ' + norm(i.name) + ' ') && (named || !i.set)); if (it) return { S, it } }
  }
  return null;
}
function gradeOf(title) { const m = /\b(psa|cgc|bgs|sgc)\s*(?:graded\s*)?(?:gem\s*(?:mint|mt)?\s*|mint\s*|mt\s*)?(10|[1-9](?:\.5)?)\b/i.exec(title); return m ? { co: m[1].toUpperCase(), grade: m[2] } : null }
// Things that make a listing look like the card you want when it isn't
function traps(title) {
  const out = [], t = ' ' + title + ' ';
  if (/\blob\s*-?\s*a(e)?\s*-?\s*\d|asian|\bAE\b|australia/i.test(t)) out.push('Asian-English print, usually worth less');
  else if (/\blob\s*-?\s*e\s*-?\s*\d/i.test(t) || /european/i.test(t)) out.push('European print');
  if (/unlimited|\bunl\b/i.test(t)) out.push('Unlimited, not 1st Edition');
  if (/25th|anniversary|quarter century/i.test(t)) out.push('Anniversary reprint');
  else if (/\blob\s*-?\s*en\s*-?\s*\d/i.test(t)) out.push('LOB-EN number: check it isn’t a later print');
  if (/proxy|orica|custom|replica|\bfake\b|\breprint\b/i.test(t)) out.push('Says custom or reprint');
  return out;
}
const edOf = title => { const t = traps(title).join(' '); return /Asian/.test(t) ? EDS[2] : /European/.test(t) ? EDS[3] : /Unlimited/.test(t) ? EDS[1] : /1st|first ed/i.test(title) ? EDS[0] : EDS[5] };
function huntMatch(h, title) {
  const t = title.toLowerCase(), has = w => t.includes(w.toLowerCase());
  return (h.must || []).every(has) && (!(h.any || []).length || h.any.some(has)) && !(h.not || []).some(has);
}
// Reads the Pi's emails, the old checker's printout, or anything else with an eBay item link in it
function parseAlerts(text) {
  text = String(text); if (/<a\s/i.test(text)) text = text.replace(/<a\s[^>]*href=(["'])(.+?)\1[^>]*>([\s\S]*?)<\/a>/gi, '\n$3\n$2\n').replace(/<(br|\/p|\/div|\/tr|\/li)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
  const L = text.replace(/\\n/g, '\n').split(/\r?\n/).map(s => s.trim()), out = {}, seen = i => /ebay\.[a-z.]+\/itm\//i.test(L[i]);
  for (let i = 0; i < L.length; i++) {
    const u = /https?:\/\/(?:www\.)?ebay\.[a-z.]+\/itm\/(?:[^/\s?]+\/)?(\d{9,15})/i.exec(L[i]); if (!u || out[u[1]]) continue;
    const a = { id: u[1], title: '', price: null, cur: 'USD', buy: '', url: 'https://www.ebay.com/itm/' + u[1] }, take = s => {
      const p = /^price:\s*([\d,]+(?:\.\d+)?)\s*([A-Z]{3})?/i.exec(s) || /(?:US\s*)?\$\s?([\d,]+(?:\.\d{1,2})?)/.exec(s);
      if (p && a.price == null) { a.price = +p[1].replace(/,/g, ''); if (p[2]) a.cur = p[2].toUpperCase() }
      if (/AUCTION|current bid/i.test(s)) a.buy += 'a'; if (/FIXED_PRICE|buy it now/i.test(s)) a.buy += 'b';
    };
    const inline = L[i].replace(/https?:\S+/g, '').trim(); if (inline) { take(inline); if (inline.length > 14 && !/^(price|buying)/i.test(inline)) a.title = inline.replace(/^\$[^|]*\|[^|]*\|\s*/, '') }
    for (let j = i - 1; j >= 0 && j >= i - 6 && !seen(j); j--) { const s = L[j]; if (!s || /^tap to|^open in|^hunt:/i.test(s)) continue; const pipe = s.split('|').map(x => x.trim()); take(s); if (a.title) continue; if (pipe.length === 3 && /\$/.test(pipe[0])) a.title = pipe[2]; else if (!/^(price|buying options?|view|see|shipping|current bid|buy it now|or best offer|new listing)\b/i.test(s) && !/^(US\s*)?\$[\d,.]+/.test(s) && s.length > 8) a.title = s }
    if (a.price == null) for (let j = i + 1; j <= i + 2 && j < L.length && !seen(j); j++) if (/\$|^price/i.test(L[j])) take(L[j]);
    if (a.title) out[a.id] = a;
  }
  return Object.values(out);
}
// #ebay-<item>-<cents>-<a|b|ab|x>-<title in hex>, the link the Pi puts in its emails
function parseLink(h) {
  const m = /^#?ebay-(\d{9,15})-(\d{1,10})-(ab|a|b|x)-((?:[0-9a-f]{2}){4,160})$/.exec(h); if (!m) return null;
  try { return { id: m[1], price: +m[2] / 100, cur: 'USD', buy: m[3] === 'x' ? '' : m[3], title: new TextDecoder().decode(Uint8Array.from(m[4].match(/../g), x => parseInt(x, 16))).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, ''), url: 'https://www.ebay.com/itm/' + m[1] } } catch { return null }
}
// ---------- importing a spreadsheet: PSA's downloads, this app's own export, or anything with sensible headings ----------
function parseCSV(text) {
  text = String(text).replace(/^\uFEFF/, ''); const head = text.split(/\r?\n/).slice(0, 15).join('\n'), n = ch => head.split(ch).length, d = n('\t') > n(',') && n('\t') > 1 ? '\t' : n(';') > n(',') ? ';' : ',';
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i]; if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += ch } else if (ch === '"' && !f.trim()) { q = true; f = '' } else if (ch === d) { row.push(f.trim()); f = '' } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f.trim()); f = ''; if (row.some(Boolean)) rows.push(row); row = [] } else f += ch }
  row.push(f.trim()); if (row.some(Boolean)) rows.push(row); return rows;
}
const HEADS = { cert: /^(psa )?cert(ification)?( ?(number|no|num|#))?$/, grader: /^(grader|grading (company|service)|graded by)$/, grade: /^(psa |card |item |final |numeric )?grade$/, name: /^(subject|player|card name|card|name|player name|subject name|character|product name|product|card title)$/, desc: /^(item |card |full |psa )?(description|title|item)$|^item$/, set: /^(set|brand|set name|brand name|brand title|brand set|card set|expansion|edition name|series)$/, code: /^(set code|set id|set abbreviation)$/, no: /^((card|collector|set) )?(number|no|num|#)$/, year: /^(year|card year|release year)$/, qty: /^(quantity|qty|count|copies|owned|total quantity)$/, rar: /^rarity$/, variety: /^(variety|variation|variety pedigree|parallel|pedigree)$/, ed: /^(edition|printing|1st edition|first edition)$/, paid: /^(paid|average cost paid|avg cost|average cost|cost price|price bought|bought price|buy price|total cost|cost|my cost|price paid|purchase price|purchase cost|cost basis|acquisition (cost|price)|bought for)$/, ship: /^(shipping in|shipping|shipping cost)$/, date: /^(bought|date added|added|date|bought on|date (acquired|purchased|bought)|purchase date|acquired|acquisition date|purchased)$/, value: /^(value|my value|current value|market value|estimated value|psa estimate|psa value|estimate|card value|(tcg )?market price( as of.*)?|current price|price|worth|(cl|card ladder)( (value|estimate|price))?)$/, sold: /^(sold|sold date|date sold|sale date)$/, note: /^(notes?|my notes?|comments?)$/ };
// a card's name out of a whole listing line
const tidy = s => String(s).replace(/\b(psa|bgs|cgc|sgc)\s*(gem\s*(mint|mt)?\s*)?\d{1,2}(\.5)?\b/gi, ' ').replace(/\b(1st|first|limited|unlimited)\s+(edition|ed)\b\.?|\b1st\b|\bunlimited\b|\b(gem )?(mint|mt)\b|\byu-?gi-?oh!?|\b(19|20)\d\d\b/gi, ' ').replace(/^[\s,;:#\-]+|[\s,;:#\-]+$/g, '').replace(/\s+/g, ' ').trim() || String(s).trim();
const nice = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s\-/(#.&])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|In|To|For|With)\b/g, (w, _, i) => i ? w.toLowerCase() : w);
const cash = s => { const n = parseFloat(String(s ?? '').replace(/[^0-9.\-]/g, '')); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0 };
function ymd(s) { s = String(s ?? '').trim(); let m = /^(\d{4})-(\d\d?)-(\d\d?)/.exec(s), y, a, b; if (m) [, y, a, b] = m; else { if (/^[2-6]\d{4}(\.\d+)?$/.test(s)) return new Date(Math.round((+s - 25569) * 864e5)).toISOString().slice(0, 10); m = /^(\d\d?)\/(\d\d?)\/(\d{2,4})/.exec(s); if (m) { [, a, b, y] = m; if (y.length === 2) y = '20' + y } else { const t = /[a-z]{3}/i.test(s) ? new Date(s) : NaN; if (isNaN(t)) return ''; y = t.getFullYear(); a = t.getMonth() + 1; b = t.getDate() } } return +a >= 1 && +a <= 12 && +b >= 1 && +b <= 31 ? `${y}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}` : '' }
// PriceCharting's collection download: one row per card, with money in cents and totals across all copies
function readPC(R) {
  const h = R[0].map(x => x.toLowerCase()), cards = []; let noName = 0; const share = (tot, n) => Array.from({ length: n }, (_, i) => (Math.floor(tot / n) + (i < tot % n ? 1 : 0)) / 100);
  for (const r of R.slice(1)) {
    const g = k => String(r[h.indexOf(k)] ?? '').trim(), m = /^(.*?)\s*(?:\[([^\]]+)\])?\s*(?:#(\S+)|([A-Z0-9]{2,5})-([A-Z]{0,3}\d+[A-Z]?))?$/i.exec(g('product-name')); if (!m || !m[1]) { noName++; continue }
    const con = g('console-name'), tag = m[2] || '', inc = g('include-string'), gn = /\d{1,2}(?:\.5)?/.exec(inc), gr = (g('grading-company') + ' ' + inc).toUpperCase(), n = Math.min(100, Math.max(1, parseInt(g('quantity')) || 1)), paid = parseInt(g('cost-basis-in-pennies')) || 0, val = parseInt(g('price-in-pennies')) || 0; let note = g('notes');
    let name = m[1], set = (m[4] || '').toUpperCase(), no = m[5] || m[3] || ''; const again = /25th|anniversary/i.test(con); if (set === 'LOB' && again) set = 'LOB 25th'; if (set === 'LOB' && BYNO[no]) name = BYNO[no].name; if (!set) set = con.replace(/^(yu-?gi-?oh|pokemon|magic|(baseball|basketball|football|hockey|soccer) cards)\s+/i, '').slice(0, 40);
    const ed = /1st/i.test(tag) ? (/^A/.test(no) ? EDS[2] : /^E\d/.test(no) ? EDS[3] : EDS[0]) : /unlimited/i.test(tag) || set === 'LOB' && /^\d+$/.test(no) ? EDS[1] : EDS[5], co = !gn ? 'Raw' : ['PSA', 'CGC', 'BGS', 'SGC'].find(x => gr.includes(x)) || 'PSA';
    // "$165, $166, $178" beside three copies is what each one cost
    const each = (note.match(/\d[\d,]*(?:\.\d{1,2})?/g) || []).map(x => Math.round(parseFloat(x.replace(/,/g, '')) * 100)), exact = /^[\s$\d.,]+$/.test(note) && each.length === n && each.reduce((a, b) => a + b, 0) === paid; if (exact) note = '';
    if (tag && !/1st|unlimited/i.test(tag)) note = [tag, note].filter(Boolean).join('. '); const P = exact ? each.map(x => x / 100) : share(paid, n), V = share(val, n);
    for (let i = 0; i < n; i++) cards.push({ name: name.slice(0, 80), set, no, ed, co, grade: gn ? gn[0] : '', cert: n === 1 ? g('grading-cert-id') : '', paid: P[i], ship: 0, date: ymd(g('date-purchased')) || ymd(g('date-entered')), value: V[i], note: note.slice(0, 200), pc: g('id'), ...(m[4] && set !== 'LOB' ? { sname: con.replace(/^(yu-?gi-?oh|pokemon|magic)\s+/i, '').slice(0, 48) } : {}) });
  }
  return { cards, noName, sold: 0, from: 'PriceCharting', used: ['name', 'set', 'price', 'grade', 'quantity', 'cost', 'dates', 'notes'], unused: [] };
}
// -> {cards, used, unused, noName, sold} or {bad: headings it saw}
// match: {name: 0, set: 2, ...} when you've said which column is which
function readSheet(text, mySets = [], match = null) {
  const R = Array.isArray(text) ? text : parseCSV(text); if (R[0]?.includes('product-name') && R[0].includes('price-in-pennies')) return readPC(R); const map = r => { const o = {}; r.forEach((h, i) => { const k = Object.keys(HEADS).find(k => o[k] == null && HEADS[k].test(norm(h))); if (k) o[k] = i }); return o };
  let at = -1, H = {}; R.slice(0, 15).forEach((r, i) => { const o = map(r); if (Object.keys(o).length > Object.keys(H).length) { H = o; at = i } });
  // a plain list, one card on each line
  if (!match && Object.keys(H).length < 2 && R.length && R.every(x => x.filter(Boolean).length === 1 || x.length < 3 && /\b[A-Z0-9]{2,5}-[A-Z]{0,3}\d{2,4}\b|\b(psa|bgs|cgc|sgc)\s*\d/i.test(x.join(' ')))) { at = Object.keys(H).length ? 0 : -1; const L = R.slice(at + 1).map(x => [x.filter(Boolean).join(' ')]); return L.length ? { ...readSheet([['Description', 'Notes'], ...L], mySets), unused: [] } : { bad: [] } }
  if (match) { H = match; at = 0 }
  if (at < 0 || Object.keys(H).length < (match ? 1 : 2) || H.name == null && H.desc == null) return { bad: (R[Math.max(0, at)] || []).filter(Boolean).slice(0, 12), rows: R.slice(Math.max(0, at)) };
  const cards = []; let noName = 0, sold = 0;
  for (const r of R.slice(at + 1)) {
    const g = k => H[k] == null ? '' : String(r[H[k]] ?? '').replace(/^=?"?'?|"$/g, '').trim(), desc = g('desc'), rawName = g('name') || desc, qty = H.qty == null ? 1 : Math.min(100, Math.round(parseFloat(g('qty')))), copies = qty >= 0 ? qty : 1; if (!copies) continue; if (g('sold')) { sold++; continue } if (!rawName) { noName++; continue }
    const all = [g('year'), g('set'), g('no') && '#' + g('no').replace(/^#/, ''), g('name'), desc, g('variety'), g('ed')].filter(Boolean).join(' '), reprint = /25th|anniversary|quarter century/i.test(all), isLob = /\blob\b|legend of (the )?blue.eyes/i.test(all) && !reprint;
    let set = (g('set') || g('code')).replace(/^\d{4}\s+/, '').replace(/^yu-?gi-?oh!?:?\s*(tcg\s*)?/i, '').trim(), no = g('no').replace(/^#/, ''), name = rawName, own = null; const code = /^([A-Z0-9]{3})-(?=[A-Z][A-Z' -]+\s)/i.exec(set);
    if (isLob) {
      const byName = identify('LOB ' + rawName.replace(/lob\s*-?\s*[a-z]{0,2}\d{1,3}/i, '')), dig = /(\d{1,3})$/.exec(nkey(no)), byNo = dig && BYNO[dig[1].padStart(3, '0')] ? dig[1].padStart(3, '0') : '', k = byName || byNo || identify(all); set = 'LOB'; if (k) { no = k; name = BYNO[k].name }
    } else if ((own = identifyIn(mySets, all))) { set = own.it.set || own.S.code || own.S.name; no = own.it.no || no; name = own.it.name } else if (reprint && /blue.eyes/i.test(set || all)) set = 'LOB 25th'; else if (code) set = code[1].toUpperCase(); else if (!g('set') && !g('name') && !no && (own = /\b([A-Z][A-Z0-9]{1,4})-([A-Z]{0,3}\d{2,4})\b/.exec(desc))) { set = own[1]; no = own[2]; name = tidy(desc.replace(own[0], ' ')) } else if (g('code') && /^[A-Z0-9]{2,5}$/.test(g('code')) && !/pokemon/i.test(all)) { set = g('code'); no = no.replace(new RegExp('^' + set + '-', 'i'), '') } else if (/^[A-Z][A-Z0-9]{1,4}-[A-Z]{0,3}\d{2,4}$/.test(no)) { [set, no] = no.split(/-(?=[^-]*$)/) } else if (/^(?=.*[A-Z])[A-Z0-9]{3,4}$/.test(set)) ; else set = nice((/^(18|19|20)\d\d\s+(?!yu-?gi-?oh)/i.exec(g('set'))?.[0] || '') + set).slice(0, 40);
    const gt = g('grade'), gm = /\d{1,2}(?:\.5)?/.exec(gt), t = gradeOf(all), cv = g('cert'), cert = /e\+/i.test(cv) ? '' : cv.replace(/\.0+$/, '').replace(/^\D+/, '').replace(/[^0-9A-Za-z-]/g, ''), gr = g('grader').toUpperCase(), co = ['PSA', 'CGC', 'BGS', 'SGC'].find(x => gr.includes(x)) || (/BECKETT/.test(gr) ? 'BGS' : /RAW|UNGRADED/.test(gr) ? 'Raw' : t?.co || (cert || /\d|auth/i.test(gt) && !/raw|ungraded/i.test(gt) ? 'PSA' : 'Raw'));
    const known = EDS.find(e => e === g('ed')), value = cash(g('value')), paid = cash(g('paid'));
    for (let i = 0; i < copies; i++) cards.push({ name: nice(name).slice(0, 80), set, no: no.slice(0, 12), ...(g('rar') ? { rar: g('rar').slice(0, 40) } : {}), ed: known || edOf(all), co, grade: co === 'Raw' ? '' : gm && +gm[0] <= 10 ? gm[0] : /auth/i.test(gt) ? 'Auth' : t?.grade || '', cert: copies === 1 ? cert : '', paid, ship: cash(g('ship')), date: ymd(g('date')), value: value && value !== paid ? value : 0, note: g('note').slice(0, 200) });
  }
  const vh = H.value == null ? '' : norm(R[at][H.value]), from = /^psa/.test(vh) ? 'PSA' : /^(cl|card ladder)\b/.test(vh) ? 'Card Ladder' : undefined;
  const u = new Set(Object.values(H)); return { from, cards, noName, sold, used: R[at].filter((_, i) => u.has(i)), unused: R[at].filter((h, i) => h && !u.has(i)) };
}
// Sorts imported cards into new, already here, and ones that fill in a card you typed by hand
// "1968 Topps" and "Topps" are one set; "1968 Topps" and "1987 Topps" are not
const sameSet = (a, b) => { const p = s => /^(?:((?:18|19|20)\d\d) )?(.*)$/.exec(norm(s || '')), x = p(a), y = p(b); return x[2] === y[2] && (!x[1] || !y[1] || x[1] === y[1]) };
function sortImport(rows, have, now = worth) {
  const seen = new Set(), free = have.filter(c => !c.sold), took = new Set(), key = r => r.co + r.cert, same = (a, b) => a.co === b.co && String(a.grade) === String(b.grade) && (a.pc && a.pc === b.pc || sameSet(a.set, b.set) && (a.no && b.no ? nkey(a.no) === nkey(b.no) : norm(a.name) === norm(b.name)) && (a.ed === b.ed || a.ed === 'Other' || b.ed === 'Other'));
  return rows.map(r => {
    if (r.cert) { if (seen.has(key(r)) || have.some(c => c.sold && c.cert && key(c) === key(r))) return { r, st: 'dup' }; seen.add(key(r)) }
    const open = free.filter(c => !took.has(c.id)), m = r.cert && open.find(c => c.cert && key(c) === key(r)) || open.find(c => same(r, c) && !(r.cert && c.cert)); if (!m) return { r, st: 'new' }; took.add(m.id);
    if (r.cert && !m.cert || !m.vals?.length && !cost(m) && (r.paid || r.value)) return { r, st: 'fill', m }; return r.value ? { r, st: Math.abs(r.value - now(m)) > .015 ? 'val' : 'same', m } : { r, st: 'dup' };
  });
}
// ---------- many photos at once ----------
// Which card is a file about? Its name can hold a number like LOB-011, or the card's name. groups: [{key, set, no, name}]
function matchFile(file, groups) {
  const base = file.split('/').pop().replace(/\.[a-z]+$/i, ''), flat = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  for (const m of base.toUpperCase().matchAll(/([A-Z0-9]{2,5})[-_ ]([A-Z]{0,3}\d{1,4})(?![0-9])/g)) { const g = groups.find(g => flat(g.set) === m[1] && g.no && nkey(g.no) === nkey(m[2])); if (g) return g }
  const t = ' ' + norm(base.replace(/_/g, ' ')) + ' '; return [...groups].sort((a, b) => b.name.length - a.name.length).find(g => norm(g.name).length > 3 && t.includes(' ' + norm(g.name) + ' ')) || null;
}
// Excel: the busiest sheet as rows of text
async function readXlsx(file) {
  const F = new Map((await zipParts(file, n => /^xl\/(sharedStrings|worksheets\/[^/]+)\.xml$/i.test(n))).map(f => [f.name.toLowerCase(), f.text])), un = s => s.replace(/<rPh[\s\S]*?<\/rPh>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&amp;/g, '&');
  const S = [...(F.get('xl/sharedstrings.xml') || '').matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => un(m[1] || '')); let best = [];
  for (const [n, x] of F) { if (!/worksheets/.test(n)) continue; const rows = [];
    for (const [, r] of x.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) { const row = []; let at = 0; for (const [, a, v] of r.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) { const l = /\br="([A-Z]+)\d+"/.exec(a); if (l) at = [...l[1]].reduce((k, ch) => k * 26 + ch.charCodeAt(0) - 64, 0) - 1; const val = /<v[^>]*>([\s\S]*?)<\/v>/.exec(v || ''), t = /\bt="(\w+)"/.exec(a)?.[1]; while (row.length < at) row.push(''); row[at++] = (t === 's' ? S[+val?.[1]] ?? '' : t === 'inlineStr' ? un(v || '') : val ? un(val[1]) : '').trim() } if (row.some(Boolean)) rows.push(row) }
    if (rows.length > best.length) best = rows }
  return best;
}
async function zipParts(file, want) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer), out = []; let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) { const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), at = v.getUint32(p + 42, true); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); if (!want(name)) continue; const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Blob([b.subarray(s, s + size)]); out.push({ name, text: await new Response(how ? raw.stream().pipeThrough(new DecompressionStream('deflate-raw')) : raw).text() }) }
  return out;
}
// JSON: the longest list of records in it, as rows
function readJson(t) {
  let best = []; const look = (x, d) => { if (!x || typeof x !== 'object' || d > 4) return; if (Array.isArray(x)) { if (x.length > best.length && x.every(y => y && typeof y === 'object' && !Array.isArray(y))) best = x; if (x.length < 50) x.forEach(y => look(y, d + 1)) } else Object.values(x).forEach(y => look(y, d + 1)) }; look(JSON.parse(t), 0); if (!best.length) return [];
  const flat = o => { const f = {}; for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && !Array.isArray(v)) { for (const [j, w] of Object.entries(v)) if (typeof w !== 'object') f[j === 'name' ? k : f[j] == null && o[j] == null ? j : k + ' ' + j] = w } else if (typeof v !== 'object') f[k] = v; return f }, L = best.map(flat), K = [...new Set(L.flatMap(Object.keys))];
  return [K.map(k => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ')), ...L.map(o => K.map(k => String(o[k] ?? '')))];
}
// Reads the pictures out of a zip. -> [{name, blob}]
async function unzip(file) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer), out = []; let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), T = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), at = v.getUint32(p + 42, true); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    const type = T[name.split('.').pop().toLowerCase()]; if (!type || /(^|\/)(\.|__MACOSX)/.test(name) || how !== 0 && how !== 8) continue;
    const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(s, s + size);
    out.push({ name, blob: how ? new Blob([await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()], { type }) : new Blob([raw], { type }) });
  }
  return out;
}
// ---------- money ----------
const n0 = v => +v || 0, cost = c => n0(c.paid) + n0(c.ship);
const valOn = (c, d) => { let v = null; for (const x of c.vals || []) if (x.d <= d) v = x.v; return v };
const worth = c => { const v = c.vals?.length ? c.vals[c.vals.length - 1].v : null; return v == null || v === '' || !isFinite(v) ? cost(c) : +v };
const profit = c => c.sold ? n0(c.sold.price) - n0(c.sold.fees) - n0(c.sold.ship) - cost(c) : worth(c) - cost(c);
// value and cost of what was held on each day something changed
function history(cards, today) {
  const days = new Set([today]); for (const c of cards) { if (c.date) days.add(c.date); for (const v of c.vals || []) if (!c.date || v.d >= c.date) days.add(v.d); if (c.sold?.date) days.add(c.sold.date) }
  return [...days].filter(d => d <= today).sort().map(d => { let v = 0, k = 0; for (const c of cards) { if (c.date && c.date > d) continue; if (c.sold && c.sold.date <= d) continue; const x = valOn(c, d); v += x == null ? cost(c) : x; k += cost(c) } return { d, v, k } });
}
function csv(cards) {
  const q = s => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s };
  const days = c => c.sold && c.date ? Math.round((Date.parse(c.sold.date) - Date.parse(c.date)) / 864e5) : '';
  return [['Card', 'Set', 'Number', 'Edition', 'Grader', 'Grade', 'Cert', 'Bought', 'Paid', 'Shipping in', 'Total cost', 'Current value', 'Sold', 'Sale price', 'Fees', 'Shipping out', 'Profit on sale', 'Days held'],
    ...cards.map(c => [c.name, c.set, c.no, c.ed, c.co, c.grade, c.cert, c.date, n0(c.paid).toFixed(2), n0(c.ship).toFixed(2), cost(c).toFixed(2), c.sold ? '' : worth(c).toFixed(2), c.sold?.date, c.sold ? n0(c.sold.price).toFixed(2) : '', c.sold ? n0(c.sold.fees).toFixed(2) : '', c.sold ? n0(c.sold.ship).toFixed(2) : '', c.sold ? profit(c).toFixed(2) : '', days(c)])].map(r => r.map(q).join(',')).join('\r\n');
}
// ---------- price guides ----------
const GUIDES = { pc: 'PriceCharting', psa: 'PSA', cl: 'Card Ladder' };
// a guide's latest price for a card: {v, d}, or null
const guideOf = (c, k) => { if (c.guides?.[k]) return c.guides[k]; const x = (c.vals || []).filter(v => v.s === 'from ' + GUIDES[k]).at(-1); return x ? { v: x.v, d: x.d } : null };
const withVal = (c, v, d, s) => ({ ...c, vals: (c.vals || []).filter(x => x.d !== d).concat({ d, v, s }).sort((a, b) => a.d < b.d ? -1 : 1) });
// store a guide's price; it becomes the card's value when that guide is the one that counts, or the card has no value yet
function withGuide(c, k, v, d, main) { const x = { ...c, guides: { ...c.guides, [k]: { v, d } } }; for (const g of Object.keys(GUIDES)) if (g !== k && !x.guides[g]) { const o = guideOf(c, g); if (o) x.guides[g] = o } return main === k || !c.vals?.length || !guideOf(c, main) && !cost(c) ? withVal(x, v, d, 'from ' + GUIDES[k]) : x }
// Which of your card groups does something Claude read belong to? r: {name, set, number}
function groupFor(r, groups) {
  const set = String(r.set || ''), num = String(r.number || '').replace(/^.*-/, '').replace(/^#/, ''), name = String(r.name || '');
  if (/\blob\b|legend of (the )?blue/i.test(set) && !/25th|anniversary/i.test(set + name)) { const no = identify('LOB ' + name) || (BYNO[num.padStart(3, '0')] ? num.padStart(3, '0') : ''); const g = no && groups.find(g => norm(g.set) === 'lob' && nkey(g.no) === nkey(no)); if (g || no) return g || null }
  const code = /\b([A-Z0-9]{3,4})\b(?=-|$)/.exec(set.toUpperCase())?.[1] || ''; return matchFile(`${code && num ? code + '-' + num + ' ' : ''}${name.replace(/[./]/g, ' ')}`, groups);
}
// Hands a list of things read from pictures (each {name, set, number, grader, grade, cert}) out to your cards, one slab per card.
function dealOut(reads, groups) {
  const used = new Set(), ok = (c, r) => (!r.grade || String(+r.grade) === String(+c.grade)) && (!r.grader || r.grader === c.co), all = groups.flatMap(g => g.cards), digits = r => String(r.cert || '').replace(/[^0-9A-Za-z]/g, '');
  return reads.map(r => { const cert = digits(r); let c = cert && all.find(c => c.cert === cert); if (c) { used.add(c.id); return { r, cert, c, had: true } } const g = groupFor(r, groups); c = g && (g.cards.find(c => !used.has(c.id) && ok(c, r) && !(cert && c.cert)) || null); if (c) used.add(c.id); return { r, cert, c: c || null, g: g || null } });
}
// ---------- eBay searches ----------
// eBay ignores hyphens, reads (a,b) as "either", "a b" as an exact phrase and -(a,b) as "none of these".
// Any of those marks also stops it from adding look-alike words of its own.
const FAKES = ['proxy', 'orica', 'custom', 'reprint'];
const codeWords = (set, no) => `(${set}-${no},${set}${no})`;
const leaveOut = (q, skip) => { let out = []; for (const w of new Set(skip)) if (`${q} -(${[...out, w].join(',')})`.length <= 100) out.push(w); return out.length ? `${q} -(${out.join(',')})` : q };
// the sealed Legend of Blue Eyes pack, graded by PSA
const isPack = c => c.set === 'LOB Pack';
function soldQuery(c) {
  if (isPack(c)) return leaveOut(`legend blue eyes pack ${c.co === 'Raw' ? '' : `"${c.co} ${c.grade}" `}${/^1st/.test(c.ed || '') ? '1st' : ''}`.trim(), ['25th', 'asian', 'european', 'box', 'blister', 'korean', 'empty', ...(c.ed === 'Unlimited' ? ['1st'] : [])]);
  const set = String(c.set || ''), no = String(c.no || '').replace(/^#/, ''), coded = /^(?=.*[A-Z])[A-Z0-9]{2,6}$/.test(set) && no, raw = c.co === 'Raw', ed = c.ed || '', far = /asian/i.test(ed) ? ['asian', 'A'] : /european/i.test(ed) ? ['european', 'E'] : null, first = /^1st/.test(ed), old = /25th|anniversary/i.test(set + c.name);
  const lob = set === 'LOB', full = String(c.name || '').replace(/^[^:]*:\s*/, '').replace(/\s#\d+$/, '').replace(/^the\s/i, '').replace(/[&,"()!?/#]/g, ' ').replace(/\s+/g, ' ').trim(), name = full.split(' ').filter(w => !/^(the|of|a|an|and)$/i.test(w)).join(' ');
  // sellers copy the grading label, which leaves the set letters off promos: "#EN001", "#001"
  const id = !coded ? [set, no].filter(Boolean).join(' ') : far && /^\d+$/.test(no) ? `(${far[0]},${set}-${far[1]}${no},${set}${far[1]}${no})` : /^EN\d{3}$/.test(no) ? `(${set}-${no},${no})` : set === 'GBI' ? `(${set}-${no},${set}${no},${no})` : codeWords(set, no);
  // some promos share one number between a Secret and an Ultra Rare
  const kind = lob ? '' : /\b(secret|ultra)\b/i.exec((c.rar || '') + ' ' + (c.note || ''))?.[1].toLowerCase() || '';
  const q = [lob || !full ? name : `"${full}"`, id, raw ? '' : c.grade ? `"${c.co} ${c.grade}"` : c.co, first ? '1st' : '', kind === 'secret' ? kind : ''].filter(Boolean).join(' ');
  const others = ['BGS', 'CGC', 'SGC', 'PSA'].filter(g => raw || g !== c.co), half = !raw && /^[1-8]$/.test(c.grade) ? [c.grade + '.5'] : [];
  return leaveOut(q, [...(raw ? others : []), ...(ed === 'Unlimited' ? ['1st'] : []), ...(lob && !far ? ['asian'] : []), ...(coded && !old ? ['25th'] : []), ...(kind === 'ultra' ? ['secret'] : []), ...half, ...(lob ? [] : others.slice(0, coded ? 2 : 3)), ...(lob || coded ? [] : ['auto', 'signed', 'reprint']), ...FAKES]);
}
const ebayLink = (c, sold) => { const coded = /^(?=.*[A-Z])[A-Z0-9]{2,6}$/.test(c.set || '') && c.set !== 'LOB'; return 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(soldQuery(c)) + (sold ? '&LH_Sold=1&LH_Complete=1' : '') + (coded ? '&_sacat=183454&_dcat=183454' + (c.co !== 'Raw' && c.grade ? '&Graded=Yes&Grade=' + encodeURIComponent(c.grade) : '') : '') };
const soldLink = c => ebayLink(c, true), liveLink = c => ebayLink(c, false);
// a search he typed: same words, read strictly
function tightQuery(q, skip = []) {
  q = String(q || '').trim(); if (!q || /["()]|(^|\s)-\w/.test(q)) return q;
  let coded = false; q = q.replace(/\b([A-Z][A-Z0-9]{1,5})-([A-Z]{0,2}\d{3})\b/g, (_, s, n) => { coded = true; return codeWords(s, n) }).replace(/\b(PSA|BGS|CGC|SGC)\s*(\d+(?:\.5)?)\b/gi, '"$1 $2"').replace(/\b1st\s+(edition|ed)\b\.?/gi, '1st').replace(/\byu-?gi-?oh!?/gi, coded ? '' : '(yugioh,yu-gi-oh)').replace(/\s+/g, ' ').trim();
  return leaveOut(q, skip.filter(w => /^[a-z0-9]+$/i.test(w)));
}
// ---------- past eBay sales ----------
const plainName = c => String(c.name || '').replace(/^[^:]*:\s*/, '').replace(/\s#\d+$/, '').replace(/[&,"()!?/#]/g, ' ').split(/\s+/).filter(w => w && !/^(the|of|a|an|and)$/i.test(w)).join(' ');
const saleKind = c => c.set === 'LOB' ? '' : (/\b(secret|ultra)\b/i.exec((c.rar || '') + ' ' + (c.note || '')) || [])[1]?.toLowerCase() || '';
// one saved list per card, printing and grade, shared by every copy of it
const saleKey = c => [c.set || 'x', c.no || norm(c.name), c.ed || '', c.co, c.grade || '', saleKind(c)].join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);
// every word has to be in the title; the strict checking happens in saleFits
const saleWords = (c, wide) => isPack(c) ? `blue eyes pack ${c.co} ${c.grade} 1st` : [plainName(c), wide ? '' : c.no || '', c.co === 'Raw' ? '' : `${c.co} ${c.grade || ''}`, /^1st/.test(c.ed || '') ? '1st' : '', wide && !c.no ? c.set || '' : ''].join(' ').replace(/\s+/g, ' ').trim();
function saleFits(c, title) {
  const t = ' ' + norm(title) + ' ', flat = t.replace(/#/g, ' ').replace(/\s+/g, ' '), g = gradeOf(title), set = String(c.set || ''), no = String(c.no || ''), ed = c.ed || '', kind = saleKind(c), coded = /^(?=.*[A-Z])[A-Z0-9]{2,6}$/.test(set);
  if (c.co === 'Raw' ? /\b(psa|bgs|cgc|sgc|beckett)\b/.test(flat) : !g || g.co !== c.co || String(g.grade) !== String(c.grade)) return false;
  if (/\b(proxy|orica|custom|replica|fake|reprint|lot|bundle|you pick|choose|complete set|full set|empty|read)\b/.test(flat) || /\b(auto|autograph|autographed|signed)\b/.test(flat) && !/auto|sign/i.test(c.note || '')) return false;
  // other languages are different cards: named in the title, or by codes like LDB-P007, LOB-P003 and G4-01 (the Japanese Game Boy promos)
  if (/\b(japan(ese)?|portugu[eê]se|portugues|brazil(ian)?|spanish|espanol|french|francais|german|deutsch|italian|italiano|korean|chinese)\b/.test(flat) && !/japan|portug|spanish|french|german|italian|korean|chinese/i.test(ed + (c.note || ''))) return false;
  if (set === 'LOB' && !/Asian|European/.test(ed) && (/\bl[a-z]{2}[\s-]*[pfgiskjde][o\d]{2,3}\b/i.test(title) || /\bldd\b/i.test(title)) || set === 'GBI' && /\bg[34][\s-]*0?\d\b/i.test(title)) return false;
  if (set === 'LOB' && /\b(?!LOB|PSA)[A-Z]{2,4}-(?:EN)?\d{3}\b/.test(title) || /[&+]\s*raw\b/i.test(title)) return false; // names another card's number, or adds an ungraded copy
  if (set === 'JMP' && /ultimate edition/.test(flat)) return false; // PSA counts the 2006 printing separately
  if ((flat.match(/\b(psa|bgs|cgc|sgc) ?\d/g) || []).length > 1 && /[&+]|\band\b/i.test(title)) return false; // two slabs in one listing
  if (/25th|anniversary|quarter century/.test(flat) && !/25th|anniversary/i.test(set + c.name)) return false;
  if (isPack(c)) return /\bpack\b/.test(flat) && /\blob\b|\blegend\b/.test(flat) && /\bblue ?eyes\b|\blob\b/.test(flat) && /\b(1st|first ed)/.test(flat) === /^1st/.test(ed) && !/\b(unlimited|box|blister|tin|deck|case|packs|pack (fresh|pulled)|asian|korean|eu|uk|europe|european|aus|australian?|oceanic)\b/.test(flat) && !/\blob\W*(en|e|a)?\d{3}\b|#\s*\d{3}\b/i.test(title);
  if (set === 'LOB' && /\bbooster\b|\b(foil|sealed) pack\b/.test(flat)) return false; // a sealed pack named after its cover card
  if (!norm(plainName(c)).replace(/#/g, '').split(' ').every(w => flat.includes(' ' + w + ' ') || flat.replace(/ /g, '').includes(w) && w.length > 4)) return false;
  const e = edOf(title), first = /\b(1st|first ed)/.test(flat);
  if (/Asian/.test(ed) ? !/Asian/.test(e) : /European/.test(ed) ? !/European/.test(e) : /Asian|European/.test(e)) return false;
  if (/^1st/.test(ed) ? !first || /\bunlimited\b/.test(flat) : ed === 'Unlimited' && first) return false;
  if (kind === 'secret' ? !flat.includes(' secret ') : kind === 'ultra' && flat.includes(' secret ')) return false;
  if (set === 'LOB' && !/Asian|European/.test(ed)) return !/\blob\s*en\s*\d/.test(flat) && identify(title) === no;
  if (!no) return !set || flat.includes(' ' + norm(set) + ' ');
  const bare = no.replace(/^0+(?=\d)/, ''), num = new RegExp('(#|\\b)0*' + bare.toLowerCase() + '\\b').test(t.replace(/# /g, '#')), printed = new RegExp('\\b' + set.toLowerCase().replace(/[^a-z0-9 ]/g, '') + '\\s*' + no.toLowerCase().replace(/[^a-z0-9]/g, '') + '\\b').test(flat);
  if (printed) return true; const other = coded && /\b[A-Z]{2,5}[A-Z0-9]?-[A-Z]{0,2}\d{3}\b/i.test(title); if (other) return false; // it names a different number
  return num && (/[a-z]/i.test(no) || set === 'GBI' || !coded && norm(set).split(' ').every(w => flat.includes(' ' + w + ' ')));
}
// reads a reply from CompSniper into [day, price, title, item, how many]
function readSales(p) {
  const L = p?.results || p?.items || [], amt = x => x == null ? null : typeof x === 'object' ? amt(x.amount) : isFinite(+x) ? +x : null, out = [];
  for (const r of Array.isArray(L) ? L : []) {
    if (!r || !r.title) continue; const cur = r.soldPrice?.currency || r.averageSoldPrice?.currency || r.soldCurrency || 'USD', v = amt(r.acceptedOfferPrice) ?? amt(r.soldPrice) ?? amt(r.averageSoldPrice), at = Date.parse(r.soldDate || r.lastSoldDate || r.endedAt || '');
    if (cur !== 'USD' || !(v > 0) || !at) continue; const id = (/^\d{9,15}$/.exec(String(r.itemId || '')) || /\/itm\/(?:[^/?]*\/)?(\d{9,15})/.exec(String(r.itemUrl || r.url || '')) || []); out.push([new Date(at).toISOString().slice(0, 10), Math.round(v * 100) / 100, String(r.title).slice(0, 140), id[1] || id[0] || '', Math.max(1, Math.round(+r.soldUnits || 1))]);
  }
  return out;
}
const joinSales = (a, b) => { const seen = new Set(), k = r => r[3] ? r[3] + r[0] : r.slice(0, 3).join('|'); return [...a, ...b].filter(r => !seen.has(k(r)) && seen.add(k(r))).sort((x, y) => x[0] < y[0] ? 1 : x[0] > y[0] ? -1 : 0).slice(0, 400) };
if (typeof module !== 'undefined') module.exports = { isPack, readJson, readXlsx, tidy, saleKey, saleWords, saleFits, readSales, joinSales, soldQuery, soldLink, tightQuery, GUIDES, guideOf, withGuide, withVal, groupFor, dealOut, matchFile, unzip, parseCSV, readSheet, sortImport, ymd, parseList, listText, fills, identifyIn, findCards, nick, alike, fold, nkey, rawNo, identify, gradeOf, traps, edOf, huntMatch, parseAlerts, parseLink, cost, worth, profit, history, csv };
