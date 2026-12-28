(() => {
const $ = id => document.getElementById(id), M = $('m'), dlg = $('dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const iso = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const usd = (v, c) => (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', c || Math.abs(v) < 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
const day = s => s ? new Date(s + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const num = v => { const n = parseFloat(String(v).replace(/[$,\s]/g, '')); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null };
const move = (g, c) => Math.abs(g) < .005 ? '<span class="mute">Even</span>' : `<span class="${g < 0 ? 'dn' : 'up'}">${g < 0 ? '−' : '+'}${usd(Math.abs(g), c)}</span>`;
const link = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const money = () => prefs.v === 'value'; // your own dollar amounts show on the Value tab only
const Dx = () => Store.D, all = () => Store.list('cards'), held = () => all().filter(c => !c.sold);
const get = id => Dx().cards[id];
let prefs = { v: 'value', wall: '', f: 'all' }; try { Object.assign(prefs, JSON.parse(localStorage.getItem('slabwall.ui') || '{}')) } catch {} prefs.v = 'value'; // Portfolio opens first
const savePrefs = () => { try { localStorage.setItem('slabwall.ui', JSON.stringify(prefs)) } catch {} };
// A message with Undo waits while a sheet covers it, and a plain “Saved.” doesn't push it away. On screens where it would sit on buttons, it goes to the top.
let tt; const hideToast = () => { if (dlg.open && $('toast').querySelector('button')) return void (tt = setTimeout(hideToast, 1500)); $('toast').hidden = true };
const toast = m => { const t = $('toast'); if (m === 'Saved.' && !t.hidden && t.querySelector('button')) return; t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(hideToast, 2800); clearToast() };
const clearToast = () => requestAnimationFrame(() => { const t = $('toast'); t.classList.remove('up'); const a = t.getBoundingClientRect(); t.classList.toggle('up', !dlg.open && [...M.querySelectorAll('.wt,.tools')].some(x => { const b = x.getBoundingClientRect(); return b.top < a.bottom + 4 && b.bottom > a.top - 4 })) });
let mcpReady; const capMcp = Promise.race([new Promise(r => mcpReady = r), new Promise(r => setTimeout(r, 12000))]); const cap = {}; // optional platform features, filled in when they answer

// ---------- slab drawing: a plain toned panel with the set number, until you add your own photo ----------
const ATT = { DARK: '#2d2937', LIGHT: '#838990', EARTH: '#4b4037', WATER: '#2b3d4c', FIRE: '#5a332d', WIND: '#33463e', S: '#274540', T: '#4a2d3a' }, PLAIN = ['#33383d', '#3d3834', '#2f3a38', '#393441', '#40362f', '#2f3745'];
const nset = c => norm(c.set || '');
// one shape for every set, built in or yours: {id, name, code, color, items:[{no, name, rar, set}]}
const LOBSET = { id: 'LOB', name: 'Legend of Blue Eyes', code: 'LOB', built: true, items: LOB.map(r => ({ no: r[0], name: r[1], rar: RAR[r[4]] })) };
// ---------- card lists: every English Yu-Gi-Oh and Pokemon set, loaded the first time they're needed ----------
const Lists = (() => {
  let go, sets = null; 
  async function read() {
    const parts = await Promise.all(Array.from({ length: 11 }, (_, i) => fetch(`list/${i + 1}.txt`).then(r => { if (!r.ok) throw 0; return r.text() })));
    const b = Uint8Array.from(atob(parts.join('')), c => c.charCodeAt(0)); const t = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text(), P = t.split('\n\n'), rar = P[0].split('|');
    const L = P.slice(1).map(p => { const [h, ...R] = p.split('\n'), [g, name, run, code, ser, y] = h.split('\t'); return { g, name, run, code: g === 'y' ? code : '', abbr: code, ser, y: y === '9999' ? '' : y, strict: !!run, key: [g, code, run, name].join('|'), set: g === 'y' ? code : name, hay: ' ' + fold([name, code, ser, run, y === '9999' ? '' : y, g === 'y' ? 'yugioh yu-gi-oh' : 'pokemon'].join(' ')), cards: R } });
    L.unshift({ g: 'y', name: 'Legend of Blue Eyes White Dragon', run: 'North American', code: 'LOB', abbr: 'LOB', ser: '', y: '', key: 'LOB', set: 'LOB', hay: ' legend of blue eyes white dragon lob north american yugioh', cards: LOBSET.items.map(it => ({ ...it, set: 'LOB', f: ' ' + fold(it.name) })), S: LOBSET });
    for (const S of L) { S.n ??= S.cards.length; S.it = i => { const c = S.cards[i]; if (typeof c !== 'string') return c; const [no, name, rr, set] = c.split('\t'); return S.cards[i] = { no, name, rar: rar[parseInt(rr, 16)], set: set || S.set, f: ' ' + fold(name) } } }
    return sets = L;
  }
  const load = () => go ||= read().catch(e => { go = null; throw e });
  let vocab = null, own = []; const words = () => vocab ||= [...new Set([...(sets || []), ...own].flatMap(S => { const o = S.hay.split(' '); for (let i = 0; i < S.cards.length; i++) o.push(...S.it(i).f.split(' ')); return o }))].filter(Boolean);
  // mine: the sets on your page, which come first; near: codes of the sets you use
  function find(q, max, mine, near) { own = mine; const L = [...mine, ...(sets || [])].map(S => ({ hay: S.hay, code: S.code, cards: S.cards.length, it: S.it, S: S.S || S, near: near.has(norm(S.set || S.code || '')) })); if (!sets) vocab = null; return findCards(L, q, max, words) }
  const spell = q => { const W = new Set(sets.flatMap(S => S.hay.split(' ')).filter(Boolean)); return w => q.map(x => [x, ...alike(x, W).map(y => y[1])])[w] };
  // one sure match for what a label says, or nothing
  function sure(r) { if (!sets) return null; const n = ' ' + fold(r.name || ''), no = rawNo(r.no), s = fold(r.set || ''); if (n === ' ' || !no) return null; const H = sets.flatMap(S => { const at = s && (fold(S.set) === s || fold(S.name) === s || (' ' + s + ' ').includes(' ' + fold(S.name) + ' ')); return at ? S.cards.map((_, i) => S.it(i)).filter(c => c.f === n && nkey(c.no) === nkey(no)).map(it => ({ it, S, set: it.set })) : [] }), X = H.filter(h => rawNo(h.it.no) === no), Y = X.length ? X : H; return Y.length === 1 ? Y[0] : null }
  return { load, find, sure, spell, get sets() { return sets } };
})();
const mine = () => Store.list('sets').filter(S => S.items).sort((a, b) => a.at - b.at);
// built-in sets you own something from; a checklist of your own for the same set takes over
const packs = () => { const M1 = mine(), own = new Set(held().map(c => norm(c.set || ''))); return PACKS.filter(P => P.codes.some(k => own.has(norm(k))) && !M1.some(S => (!S.cat || S.items.length >= P.items.length) && P.codes.some(k => norm(S.code) === norm(k)) || norm(S.name) === norm(P.name))) }, extra = () => [...packs(), ...mine()], sets = () => [LOBSET, ...extra()];
let facts = null; // card -> set item, rebuilt on every render
function info(c) {
  if (c.set === 'LOB' && BYNO[c.no]) return { ...BYNO[c.no], rl: RAR[BYNO[c.no].rar], S: LOBSET };
  if (!facts) { facts = new Map(); for (const S of [...mine(), ...PACKS]) for (const it of S.items) for (const n of it.set ? [it.set] : [S.code, S.name, S.aka]) if (n) { const p = norm(n) + '|'; for (const k of [it.no && p + '#' + nkey(it.no), p + norm(it.name)]) if (k && !facts.has(k)) facts.set(k, { S, it }) } }
  const p = nset(c) + '|', f = c.no && facts.get(p + '#' + nkey(c.no)) || facts.get(p + norm(c.name)); return f ? { rl: c.rar || f.it.rar, S: f.S, kind: '', attr: '' } : { rl: c.rar, kind: '', attr: '' };
}
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const ref = (s, no) => s && no ? (/^(?=.*[A-Z])[A-Z0-9]{2,6}$/.test(s) ? s + '-' + no : s + ' #' + no) : s || (no ? '#' + no : '');
const setLine = c => [ref(c.set, c.no), c.ed === '1st Edition' ? '1st Ed' : c.ed === 'Unlimited' ? 'Unl' : /Asian/.test(c.ed) ? 'Asian-Eng' : ''].filter(Boolean).join(', ');
const shiny = c => /super|ultra|secret|ultimate|holo|foil|ghost|starlight|illustration|hyper|special|gold|prism|alt art|full art|chase|parallel|auto/i.test(info(c).rl || '');
const hash = t => [...t].reduce((a, x) => a * 31 + x.charCodeAt(0) >>> 0, 7), tone = c => { const f = info(c); return f.kind ? ATT[f.attr || f.kind] : PLAIN[hash(c.set || c.name) % 6] };
const mark = c => c.no ? String(c.no).split('/')[0] : c.name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
// photo: {id, k: 'slab' for a picture of the whole slab, otherwise just the card, z: zoom, px, py: which part shows, 0 to 100}
const spot = p => { const z = +p.z || 1, f = (v, old) => Math.max(0, Math.min(100, v ?? (z > 1.01 ? 50 - (+old || 0) * z / (z - 1) : 50))); return [f(p.px, p.x), f(p.py, p.y), z] };
const fitCss = p => { const [x, y, z] = spot(p); return `object-position:${x}% ${y}%;transform-origin:${x}% ${y}%;transform:scale(${z})` };
const PCPICS = 'https://storage.googleapis.com/images.pricecharting.com/', okPic = u => /^(https:\/\/|data:image\/)/.test(u || '');
const hashOf = c => window.PICTURES?.[c.pc] || (c.set && c.no && window.PICTURES?.[c.set + '-' + c.no]) || ''; // by PriceCharting id, or by printed number
const photoOf = c => c.photo && okPic(c.photo.url) ? c.photo : hashOf(c) ? { url: PCPICS + hashOf(c) + '/1600.jpg', k: 'card', z: 1, px: 50, py: 50 } : null;
// some pictures only come in the small size; if neither loads, the plain card shows
document.addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG' || !i.closest('.slab')) return; if (/\/1600\.jpg$/.test(i.src)) i.src = i.src.replace('/1600.jpg', '/240.jpg'); else i.style.visibility = 'hidden' }, true);
const quarter = (w, h, turn) => turn ?? (w > h * 1.05 ? 3 : 0); // quarter turns to the right
document.addEventListener('load', e => { const i = e.target; if (i.tagName !== 'IMG' || !i.closest('.slab .card')) return; const q = quarter(i.naturalWidth, i.naturalHeight, i.dataset.t === '' || i.dataset.t == null ? undefined : +i.dataset.t); if (q) i.classList.add('t' + q) }, true);
function turned(im, q) { if (!q) return im; const w = im.naturalWidth, h = im.naturalHeight, cv = document.createElement('canvas'); cv.width = q % 2 ? h : w; cv.height = q % 2 ? w : h; const x = cv.getContext('2d'); x.translate(cv.width / 2, cv.height / 2); x.rotate(q * Math.PI / 2); x.drawImage(im, -w / 2, -h / 2); cv.naturalWidth = cv.width; cv.naturalHeight = cv.height; return cv }
function slab(c, small) {
  const ph = photoOf(c), img = ph ? `<img src="${esc(small ? ph.url.replace('/1600.jpg', '/240.jpg') : ph.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-t="${c.turn ?? ''}" draggable="false" style="${fitCss(ph)}">` : ''; if (ph?.k === 'slab') return `<div class="slab">${img}</div>`;
  const own = c.label == null ? '' : ` data-l="${esc(c.label)}"`, vars = c.label == null ? '' : Object.entries(labelVars(c.label, DARK)).map(([k, v]) => `;${k}:${v}`).join('');
  return `<div class="slab"${own} style="--a:${tone(c)}${vars}"><div class="in"><div class="lab"><span><em>${esc(c.name)}</em><small>${esc(setLine(c))}</small></span><b>${c.co === 'Raw' ? '' : `<i>${esc(c.co)}</i>`}${esc(c.co === 'Raw' ? 'Raw' : c.grade)}</b></div><div class="art"><div class="card">${ph ? img : `<span>${esc(mark(c))}</span>${shiny(c) ? '<div class="foil"></div>' : ''}`}</div></div></div></div>`;
}
// ---------- sheets ----------
function sheet(html, focus) { clearTimeout(byeT); dlg.classList.remove('bye'); const was = dlg.open; dlg.classList.remove('type', 'tall'); dlg.style.maxHeight = ''; dlg.innerHTML = `<div class="sh">${html}</div>`; dlg.setAttribute('aria-label', dlg.querySelector('h2')?.textContent || 'Details'); if (!was) dlg.showModal(); dlg.scrollTop = 0; dlg.querySelectorAll('[data-x]').forEach(b => b.onclick = close); if (focus) $(focus)?.focus() }
const head = t => `<div class="row"><h2>${t}</h2><button class="x" data-x aria-label="Close">×</button></div>`;
let byeT; const close = () => { if (!dlg.open) return; clearTimeout(byeT); if (calm) return dlg.close(); dlg.classList.add('bye'); byeT = setTimeout(() => { dlg.classList.remove('bye'); dlg.close() }, 170) };
const backTo = f => dlg.querySelectorAll('[data-x]').forEach(b => b.onclick = f); // the × on a sheet opened from another one goes back to it
// what you've typed but not saved, kept until you save it or leave the app
const drafts = new Map(); function keep(key, ids) { const d = drafts.get(key); if (d) for (const i of ids) if ($(i) && d[i] != null) $(i).type === 'checkbox' ? $(i).checked = d[i] : $(i).value = d[i]; const save = () => { const o = { ...drafts.get(key) }; ids.forEach(i => { if ($(i)) o[i] = $(i).type === 'checkbox' ? $(i).checked : $(i).value }); drafts.set(key, o) }; ids.forEach(i => $(i)?.addEventListener('input', save)); ids.forEach(i => $(i)?.addEventListener('change', save)); return save }
// Typing on a phone: the sheet moves to the top of the screen and stops above the keyboard, so the box you're typing in is always in view.
const typed = e => e.matches?.('textarea,input:not([type]),input[type=text],input[type=search],input[type=number]'), small = matchMedia('(max-width:559px),(pointer:coarse)'); let tall = innerHeight;
function room() {
  const f = document.activeElement; if (!dlg.open || !dlg.contains(f) || !typed(f) || !small.matches) return; const v = window.visualViewport, h = v ? v.height * v.scale : innerHeight, seen = Math.min(h, innerHeight) < tall - 120;
  dlg.classList.add('type'); dlg.style.maxHeight = Math.round(seen ? Math.min(h, innerHeight) - 20 : tall * .54) + 'px'; const d = dlg.getBoundingClientRect(), r = f.getBoundingClientRect(), foot = dlg.querySelector('.stick')?.offsetHeight || 0; if (r.top < d.top + 50 || r.bottom > d.bottom - foot - 12) dlg.scrollTop += r.top - d.top - Math.max(50, (d.height - foot - r.height) / 2);
}
dlg.addEventListener('focusin', () => { room(); setTimeout(room, 350) }); window.visualViewport?.addEventListener('resize', room); addEventListener('orientationchange', () => setTimeout(() => tall = innerHeight, 400));
dlg.addEventListener('focusout', () => setTimeout(() => { if (!dlg.contains(document.activeElement) || !typed(document.activeElement)) dlg.style.maxHeight = '' }, 250)); dlg.addEventListener('close', () => { dlg.classList.remove('type'); dlg.style.maxHeight = '' });
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
dlg.addEventListener('close', () => { const t = $('toast'); if (t.hidden) return; if (t.querySelector('button')) { clearTimeout(tt); tt = setTimeout(hideToast, 6000) } clearToast() });
dlg.onclick = e => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) close() } };
const on = (id, f, ev = 'onclick') => { const e = $(id); if (e) e[ev] = f; return e };
// ---------- navigation ----------
const V = {};
let fresh = true, enter = true, landing = null; // fresh: play the page's entrance; enter: bring the wall lights up
function go(v) { if (v !== prefs.v) { fresh = true; if (v === 'wall') enter = true } prefs.v = v; savePrefs(); render(); scrollTo(0, 0) }
function count(el, from, to) { if (calm || from == null || Math.abs(to - from) < 1) return; const t0 = performance.now(), n = el.firstChild, step = t => { if (!el.isConnected || !n) return; const k = Math.min(1, (t - t0) / 800); n.textContent = k < 1 ? usd(Math.round(from + (to - from) * (1 - (1 - k) ** 3))) : usd(to); if (k < 1) requestAnimationFrame(step) }; requestAnimationFrame(step) }
function render() {
  facts = null; M.classList.toggle('still', !fresh);
  document.querySelectorAll('nav [data-v]').forEach(b => b.dataset.v === prefs.v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('demo').hidden = !Store.demo;
  document.documentElement.style.setProperty('--tone', toneOf(here1())); V[prefs.v](); fresh = false;
}
const place = {}; // where you were on each tab; tapping the tab you're on goes to the top
$('nav').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v; if (v === prefs.v) return scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); place[prefs.v] = scrollY; const y = place[v] || 0; go(v); if (y) scrollTo(0, y) };
$('undemo').onclick = () => { Store.endDemo(); vlReset(); prefs.set = 'LOB'; enter = fresh = true; go('value') };

// ---------- wall ----------
const FULL = 100; // cards on one wall
// backdrops keep their old saved names so existing walls still load
const PAINT = { Graphite: ['Graphite', '#1f2123'], Petrol: ['Slate', '#1b2628'], Royal: ['Ink', '#1b2130'], Moss: ['Olive', '#24281f'], Brick: ['Umber', '#2b211d'], Plum: ['Aubergine', '#281f27'], Crimson: ['Oxblood', '#2f1b1f'],
  black: ['Black', '#0d0e0f'], charcoal: ['Charcoal', '#383c40'], navy: ['Navy', '#14274f'], blue: ['Blue', '#1f4c96'], teal: ['Teal', '#0f5557'], forest: ['Forest', '#17432c'], emerald: ['Emerald', '#13694a'], burgundy: ['Burgundy', '#561525'], red: ['Red', '#8e1f25'], purple: ['Purple', '#3d2466'], violet: ['Violet', '#6a4a9c'], rose: ['Rose', '#8a4358'], bronze: ['Bronze', '#6b4a24'], gold: ['Gold', '#a67f30'], stone: ['Stone', '#8b8881'], silver: ['Silver', '#b7bdc3'], sand: ['Sand', '#cdbfa4'], white: ['White', '#efeeea'] };
// colors are #rrggbb, or #rrggbbaa when see-through; over() works out what the eye sees on top of another color
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i, PAGE = '#101112', over = (c, back) => { const a = c.length === 9 ? parseInt(c.slice(7), 16) / 255 : 1; return '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * a + parseInt(back.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('') };
const paintOf = w => HEX.test(w?.paint || '') ? w.paint : (PAINT[w?.paint] || PAINT.Petrol)[1], toneOf = w => over(paintOf(w), PAGE);
// slab label color, kept on each wall; '' is clear. Text turns dark or light to stay readable.
const LABEL = [['Clear', ''], ['White', '#ffffff'], ['Black', '#111213'], ['Silver', '#c4c8cc'], ['Gold', '#d2ab56'], ['Red', '#a32b2b'], ['Blue', '#24508f'], ['Green', '#256447']];
const light = h => { const [R, G, B] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * R + .7152 * G + .0722 * B > .179 };
// dress an element that holds slabs: label color, and text and edges that stay visible on that backdrop. A card's own label color wins over its wall's.
const labelVars = (label, back) => { const solid = HEX.test(label || ''), dark = light(solid ? over(label, back) : back); return { '--lb': solid ? label : 'transparent', '--lt': dark ? '#111213' : '#fff', '--lm': dark ? '#111213c4' : '#ffffffc2' } };
const put = (el, vars) => { for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v) };
function dress(el, label, back) {
  const day = light(back); put(el, { ...labelVars(label, back), '--ed': day ? '#1112136b' : '#ffffff80', '--ed2': day ? '#11121326' : '#ffffff24', '--ex': day ? '#2a2f302e' : '#dcebee2b', '--rim': day ? '#1c1f2094' : '#ffffffa6' });
  el.querySelectorAll('.slab[data-l]').forEach(x => put(x, labelVars(x.dataset.l, back)));
}
const DARK = '#18191b', here1 = () => prefs.v === 'wall' ? wall() : null, dressTone = el => { const w = here1(); dress(el, w?.label, toneOf(w)) };
const walls = () => Store.list('walls').sort((a, b) => a.at - b.at);
function wall() { let w = Dx().walls[prefs.wall] || walls()[0]; return w || { id: 'main', name: 'Main wall', paint: 'Petrol', slots: {}, at: 1 } }
// a wall is an ordered list of card ids, kept as {0: id, 1: id, ...}; sold or deleted cards drop out
const idsOf = w => [...new Set(Object.keys(w.slots).sort((a, b) => a - b).map(k => w.slots[k]))].filter(id => get(id) && !get(id).sold), withIds = (w, ids) => ({ ...JSON.parse(JSON.stringify(w)), slots: Object.fromEntries(ids.map((id, i) => [i, id])) });
const saveWall = w => { prefs.wall = w.id; savePrefs(); return Store.put('walls', JSON.parse(JSON.stringify(w))) };
const onWalls = () => new Set(walls().flatMap(idsOf));
// How many across: the fewest that keep the wall to about one screen, so cards are as big as they can be. Adding a card never makes the others bigger.
const BIG = 240;
function across(n) {
  const W = Math.min(860, document.documentElement.clientWidth) - 56, H = innerHeight * 1.05, most = Math.max(3, Math.floor((W + 12) / 66)), rows = c => Math.ceil(n / c) * (Math.min(BIG, (W - 12 * (c - 1)) / c) / .6 + 30);
  let c = Math.min(n, Math.max(2, Math.floor((W + 12) / (BIG + 12)))); while (c < Math.min(n, most) && rows(c) > H) c++; return c || 1;
}
let shape = 0;
const tool = (id, name, icon) => `<button id="${id}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${name}</button>`;
const blank = () => { M.innerHTML = '<div class="blank"><button class="btn" id="first">New card</button><button class="btn dk" id="im">Import cards</button></div>'; on('im', importer); on('first', () => edit()) };
V.wall = () => {
  const w = wall(), H = held();
  if (!H.length && !Store.ready) { shape = 0; return M.innerHTML = '<div class="vit room"><div class="shelf" style="height:220px"></div><div class="pass"></div></div>' }
  if (!H.length) { shape = 0; return blank() }
  if (!walls().length) { shape = 0; M.innerHTML = '<div class="blank"><button class="plus" id="nw" aria-label="New wall"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>'; return on('nw', () => frame(null)) }
  const ids = idsOf(w), n = ids.length, c = shape = across(n);
  const lean = i => { const k = Math.min(c, n - Math.floor(i / c) * c); return (((k - 1) / 2 - i % c) / c * 6.5).toFixed(2) }; // how far each case's far side shows, seen from the middle of the wall
  const slot = i => { const x = get(ids[i]); return `<button class="slot" data-s="${i}" style="--n:${Math.min(i, 20)};--dx:${lean(i)};--sy:${Math.floor(i / c) % 5 * 9 - 14}" aria-label="${esc(x.name)}, ${esc(x.co)} ${esc(x.grade)}">${slab(x)}</button>` };
  M.innerHTML = `<div class="tabs" role="group" aria-label="Walls">${walls().concat(walls().length ? [] : [w]).map(x => `<button data-w="${esc(x.id)}" aria-pressed="${x.id === w.id}">${esc(x.name)}</button>`).join('')}<button data-w="+" aria-label="New wall"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>
  <div class="vit frame room ${enter ? 'enter' : ''} ${n <= 30 ? 'glow' : ''}">${n ? many(Math.ceil(n / c), y => `<div class="shelf" style="--c:${c};grid-template-columns:repeat(${Math.min(c, n - y * c)},min(${BIG}px,calc((100% - ${12 * (c - 1)}px) / ${c})))">${many(Math.min(c, n - y * c), x => slot(y * c + x))}</div>`) : '<div class="shelf bare"><button class="btn" id="fill">Add cards</button></div>'}<div class="pass"></div></div>
  <div class="wt">${n ? tool('ad', 'Add cards', '<path d="M12 5v14M5 12h14"/>') : ''}${n > 1 ? tool('arr', 'Arrange', '<path d="M8 4v16M4.500 7.500L8 4l3.500 3.500M16 20V4M12.500 16.500L16 20l3.500-3.500"/>') : ''}${tool('fr', 'Edit wall', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>')}${n ? tool('shw', 'Share', '<path d="M12 15V4M8 7.500L12 4l4 3.500M6 11.500V19a1 1 0 001 1h10a1 1 0 001-1v-7.500"/>') : ''}</div>`;
  dressTone(M.querySelector('.vit')); const T = M.querySelector('.tabs'), A = T.querySelector('[aria-pressed=true]'); if (A) T.scrollLeft = Math.max(0, A.offsetLeft - T.offsetLeft - 60);
  enter = false; T.onclick = e => { const b = e.target.closest('[data-w]'); if (!b || Date.now() - justDragged < 350) return; if (b.dataset.w === '+') return frame(null); if (b.dataset.w !== w.id) { enter = true; turnAt = -1 } prefs.wall = b.dataset.w; savePrefs(); render() };
  on('ad', () => choose(w)); on('fill', () => choose(w)); on('fr', () => frame(w)); on('arr', arrange); on('shw', () => shareWall(w)); dragging(w); tabDrag(T);
  if (landing != null) { M.querySelector(`.slot[data-s="${landing}"]`)?.classList.add('land'); landing = null }
};
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (prefs.v === 'wall' && shape && !dlg.open && !$('ghost') && $('show').hidden && across(idsOf(wall()).length) !== shape) render() }, 150) });
// ---------- movement ----------
// full-screen moment; resolves when it's dismissed
function show(html, button) { return new Promise(res => { const d = $('show'); d.innerHTML = html + `<button class="btn" id="shok">${button}</button>`; d.hidden = false; dressTone(d); $('shok').focus({ preventScroll: true }); $('shok').onclick = () => res() }) }
async function unveil(c, i) {
  await show(`<div class="hero"><div>${slab(c)}</div></div><h2>${esc(c.name)}</h2><p>${esc([c.co === 'Raw' ? 'Ungraded' : c.co + ' ' + c.grade, setLine(c)].filter(Boolean).join(', '))}</p>`, i == null ? 'Done' : 'Put on the wall');
  const from = $('show').querySelector('.slab').getBoundingClientRect(), html = $('show').querySelector('.hero>div').innerHTML; $('show').hidden = true; if (i == null) return render();
  prefs.v = 'wall'; savePrefs(); enter = false; render(); const s = M.querySelector(`.slot[data-s="${i}"]`) ; if (!s) return; s.scrollIntoView({ block: 'center' }); if (calm) return; const to = s.getBoundingClientRect(), g = document.createElement('div'); s.style.visibility = 'hidden';
  g.style.cssText = `position:fixed;z-index:24;pointer-events:none;left:${to.left}px;top:${to.top}px;width:${to.width}px;transform-origin:0 0`; g.innerHTML = html; dressTone(g); document.body.append(g);
  await g.animate([{ transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width})` }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.5,0,.15,1)' }).finished.catch(() => {}); g.remove(); s.style.visibility = '';
}
const prog = S => { const n = S.items.filter(it => held().some(c => fills(S, it, c))).length; return { n, of: S.items.length } };
let justDragged = 0;
// Press and hold a wall's name, then drag it along the row to put the walls in a new order. The others slide out of the way.
function tabDrag(T) {
  let el = null, live = false, timer, sx, sy, px, grab = 0, shift = 0, was = ''; const order = () => [...T.querySelectorAll('[data-w]')].filter(b => b.dataset.w !== '+'), ids = () => order().map(b => b.dataset.w).join();
  const slide = (b, go) => { const a = b.getBoundingClientRect().left; go(); const d = a - b.getBoundingClientRect().left; if (!calm && d && b.animate) b.animate({ transform: [`translateX(${d}px)`, 'none'] }, { duration: 180, easing: 'ease-out' }) };
  const place = () => {
    for (let k = 0; k < 20; k++) { const nat = el.getBoundingClientRect().left - shift, want = px - grab, L = order(), i = L.indexOf(el), mid = want + el.offsetWidth / 2, p = L[i - 1], n = L[i + 1];
      if (p && mid < nat - 24 - p.offsetWidth / 2) { el.style.transform = ''; shift = 0; slide(p, () => el.after(p)); navigator.vibrate?.(8); continue } if (n && mid > nat + el.offsetWidth + 24 + n.offsetWidth / 2) { el.style.transform = ''; shift = 0; slide(n, () => el.before(n)); navigator.vibrate?.(8); continue }
      shift = want - nat; if (!p) shift = Math.max(shift, -10); if (!n) shift = Math.min(shift, 10); el.style.transform = `translateX(${shift}px) scale(1.06)`; break }
  };
  const edge = () => { if (!live) return; const r = T.getBoundingClientRect(), v = px < r.left + 44 ? -7 : px > r.right - 44 ? 7 : 0; if (v) { const a = T.scrollLeft; T.scrollLeft += v; if (T.scrollLeft !== a) place() } requestAnimationFrame(edge) };
  const end = keep => {
    clearTimeout(timer); if (!el) return; const b = el, on = live; el = null; live = false; if (!on) return; justDragged = Date.now(); b.classList.remove('lift'); b.style.transform = ''; T.classList.remove('sorting'); const now = ids(); if (!keep || now === was) return render();
    const old = walls(), y = Dx().walls; now.split(',').forEach((id, i) => { if (y[id] && y[id].at !== i + 1) Store.put('walls', { ...y[id], at: i + 1 }) }); render(); undo('Walls reordered.', () => old.forEach(o => { const c = Dx().walls[o.id]; if (c) Store.put('walls', { ...c, at: o.at }) }));
  };
  T.onpointerdown = e => { const b = e.target.closest('[data-w]'); if (!b || b.dataset.w === '+' || e.button || order().length < 2 || !Dx().walls[b.dataset.w]) return; el = b; sx = px = e.clientX; sy = e.clientY; const id = e.pointerId;
    timer = setTimeout(() => { live = true; was = ids(); grab = px - b.getBoundingClientRect().left; shift = 0; b.classList.add('lift'); T.classList.add('sorting'); try { T.setPointerCapture(id) } catch {} navigator.vibrate?.(18); place(); requestAnimationFrame(edge) }, 260) };
  T.onpointermove = e => { if (!el) return; px = e.clientX; if (!live) { if (Math.hypot(px - sx, e.clientY - sy) > 9) { clearTimeout(timer); el = null } return } place() };
  T.onpointerup = () => end(true); T.onpointercancel = () => end(false); T.oncontextmenu = e => e.preventDefault(); T.addEventListener('touchmove', e => { if (live) e.preventDefault() }, { passive: false });
}
function dragging(w) {
  const f = M.querySelector('.frame'); let from = null, timer, ghost, sx, sy, over;
  const slot = (x, y) => document.elementFromPoint(x, y)?.closest('.slot');
  const end = drop => { clearTimeout(timer); if (ghost) { ghost.remove(); ghost = null; justDragged = Date.now(); const to = drop && over; from.classList.remove('held'); over?.classList.remove('over'); if (to && to !== from) { const a = from.dataset.s, b = to.dataset.s, L = idsOf(w); L.splice(+b, 0, L.splice(+a, 1)[0]); landing = b; saveWall(withIds(w, L)); navigator.vibrate?.(12); render() } } from = over = null };
  f.onpointerdown = e => { const s = e.target.closest('.slot'); if (!s || e.button) return; from = s; sx = e.clientX; sy = e.clientY; const w0 = s.offsetWidth;
    timer = setTimeout(() => { ghost = document.createElement('div'); ghost.id = 'ghost'; ghost.style.width = w0 * 1.25 + 'px'; ghost.style.left = sx + 'px'; ghost.style.top = sy + 'px'; ghost.innerHTML = s.innerHTML; dressTone(ghost); document.body.append(ghost); s.classList.add('held'); over = s; try { f.setPointerCapture(e.pointerId) } catch {} navigator.vibrate?.(18) }, 260) };
  f.onpointermove = e => { if (!from) return; if (!ghost) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 9) { clearTimeout(timer); from = null } return } ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; const s = slot(e.clientX, e.clientY); if (s !== over) { over?.classList.remove('over'); over = s; s?.classList.add('over') } };
  f.onpointerup = () => end(true); f.onpointercancel = () => end(false); f.oncontextmenu = e => e.preventDefault();
  f.addEventListener('touchmove', e => { if (ghost) e.preventDefault() }, { passive: false });
  f.onclick = e => { if (Date.now() - justDragged < 350) return; const s = e.target.closest('.slot'); if (!s) return; detail(idsOf(w)[s.dataset.s]) };
}
// which walls a card shows on
// serial number order: LOB-003, LOB-007, ...; cards with no set code come last
const coded = c => /^(?=.*[A-Z])[A-Z0-9]{2,6}$/.test(c.set || '') && c.no, serial = c => c.set && c.no ? (coded(c) ? c.set + '-' + c.no : c.set + ' #' + c.no) : c.set || '';
const bySerial = (a, b) => !coded(a) - !coded(b) || (a.set || '~').localeCompare(b.set || '~') || String(a.no).localeCompare(String(b.no), 'en', { numeric: true }) || a.name.localeCompare(b.name);
// pick any number of cards for a wall, from the whole collection
function choose(w) {
  const start = idsOf(w), dk = 'pick:' + w.id, sv = drafts.get(dk), sel = new Set((sv?.was === start.join() ? sv.ids : start).filter(get)), all = held().sort(bySerial), used = onWalls(), free = all.filter(c => !used.has(c.id)).length; let q = '', only = false;
  sheet(head('Choose cards') + `<input id="cq" type="search" placeholder="Search by name or number" autocomplete="off" aria-label="Search your cards"><div class="row" style="margin:6px 0 10px;justify-content:flex-start;gap:10px">${free && free < all.length ? '<button class="lnk" id="cf1" aria-pressed="false">Not on a wall</button>' : ''}<button class="lnk" id="ca"></button></div><div class="pick many" id="cl"></div><div class="stick"><button class="btn" id="ok"></button></div>`);
  const list = () => all.filter(c => (!only || !used.has(c.id) || sel.has(c.id) && !start.includes(c.id)) && (!q || says([c.name, c.set, c.no, c.set + '-' + c.no].join(' '), c.name, q)));
  const label = () => { const L = list(), every = L.length && L.every(c => sel.has(c.id)); $('ok').disabled = !sel.size && !start.length; $('ok').textContent = sel.size ? `Show ${sel.size} card${sel.size === 1 ? '' : 's'}` : start.length ? 'Clear this wall' : 'Nothing chosen yet'; $('ca').textContent = every ? 'Clear' : 'Select all'; $('ca').hidden = !L.length };
  const draw = () => { const L = list(); $('cl').innerHTML = L.map(c => `<button data-c="${c.id}" aria-label="${esc(c.name)}, ${esc(setLine(c))}" aria-pressed="${sel.has(c.id)}">${slab(c)}<span><b>${esc(serial(c))}</b><br>${esc(c.name)}</span></button>`).join('') || '<p class="mute" style="grid-column:1/-1">No cards match.</p>'; mark() };
  const mark = () => { const at = new Map([...sel].map((id, i) => [id, i + 1])); $('cl').querySelectorAll('[data-c]').forEach(b => { const n = at.get(b.dataset.c); b.setAttribute('aria-pressed', !!n); n ? b.dataset.n = n   : delete b.dataset.n }); label(); [...sel].join() === start.join() ? drafts.delete(dk) : drafts.set(dk, { was: start.join(), ids: [...sel] }) }, max = () => toast(`A wall holds up to ${FULL} cards.`); draw();
  dlg.classList.add('tall'); dress($('cl'), w.label, DARK); $('cl').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const k = b.dataset.c; if (sel.has(k)) sel.delete(k); else if (sel.size >= FULL) return max(); else sel.add(k); mark() };
  $('cq').oninput = e => { q = norm(e.target.value); draw() }; on('cf1', e => { only = !only; e.currentTarget.setAttribute('aria-pressed', only); draw() });
  on('ca', () => { const L = list(); if (L.every(c => sel.has(c.id))) L.forEach(c => sel.delete(c.id)); else for (const c of L) { if (sel.has(c.id)) continue; if (sel.size >= FULL) { max(); break } sel.add(c.id) } mark() });
  on('ok', () => { const had = Dx().walls[w.id], n = sel.size - start.length; const ids = [...sel]; drafts.delete(dk); saveWall(withIds(w, ids)); close(); enter = true; render(); if (had && ids.join() !== start.join()) undo(n > 0 ? `${n} card${n > 1 ? 's' : ''} added.` : 'Wall updated.', () => saveWall(had)) });
}
const ROR = { SCR: 0, UR: 1, SR: 2, R: 3, SP: 4, C: 5 }, rarOf = c => c.set === 'LOB' ? BYNO[c.no]?.rar || '' : '';
const rank = c => ROR[rarOf(c)] ?? (shiny(c) ? 2.5 : 6), hue = c => { const b = info(c); return b.kind ? ['FIRE', 'EARTH', 'LIGHT', 'S', 'WIND', 'WATER', 'DARK', 'T'].indexOf(b.attr || b.kind) : 9 };
const SORT = { 'Card number': bySerial, 'Most valuable': (a, b) => worth(b) - worth(a),  'Rarest': (a, b) => rank(a) - rank(b) || worth(b) - worth(a), 'Color': (a, b) => hue(a) - hue(b) || a.no.localeCompare(b.no), 'Newest': (a, b) => (b.date || '').localeCompare(a.date || ''), 'Shuffle': null };
function arrange() {
  const w = wall(); sheet(head('Arrange') + Object.keys(SORT).map(k => `<button class="btn ln" data-k="${k}" style="margin-top:9px">${k}</button>`).join('') + '');
  dlg.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const L = idsOf(w).map(get), f = SORT[b.dataset.k]; f ? L.sort(f) : L.sort(() => Math.random() - .5); saveWall(withIds(w, L.map(c => c.id))); close(); enter = true; render(); undo('Arranged.', () => saveWall(w)) });
}
function undo(msg, f) { toast(msg); const b = document.createElement('button'); b.className = 'lnk'; b.textContent = 'Undo'; b.onclick = () => { f(); $('toast').hidden = true; render() }; $('toast').append(b); clearTimeout(tt); tt = setTimeout(hideToast, 6000); clearToast() }
// Swatches, any-color well and transparency slider. list: [name, value]; a value that isn't a color (clear, same as wall) has no slider.
function colors(host, list, value, set) {
  const isC = v => HEX.test(v || ''); let base = isC(value) ? value.slice(0, 7).toLowerCase() : value, a = isC(value) && value.length === 9 ? parseInt(value.slice(7), 16) / 255 : 1;
  const out = () => set(isC(base) && a < .999 ? base + Math.round(a * 255).toString(16).padStart(2, '0') : base), pct = () => Math.round((1 - a) * 100);
  const draw = () => {
    const known = list.some(l => l[1] === base), on = isC(base) && !known, ring = 'box-shadow:0 0 0 1px #ffffff40 inset,0 0 0 3px var(--s1),0 0 0 4.5px #fff';
    host.innerHTML = `<div class="dots">${list.map(([n, v], i) => `<button type="button" class="dot ${v === null ? 'wide' : ''}" data-i="${i}" data-v="${v ?? 'wall'}" aria-label="${n}" title="${n}" aria-pressed="${v === base}" style="background:${isC(v) ? v : v === null ? 'none' : 'linear-gradient(135deg,#0000 47%,#e69c8b 47% 53%,#0000 53%)'};${v === base ? ring : ''}">${v === null ? n : ''}</button>`).join('')}<label class="any" title="Pick any color" style="${on ? `background:${base};${ring}` : ''}"><input type="color" aria-label="Pick any color" value="${on ? base : '#7a4fb0'}"></label></div><label class="see" ${isC(base) ? '' : 'hidden'}><span>Transparency</span><input type="range" min="0" max="100" value="${pct()}" aria-label="Transparency" style="--c:${isC(base) ? base : '#fff'}"></label>`;
    const well = host.querySelector('[type=color]'), bar = host.querySelector('[type=range]');
    well.oninput = e => { base = e.target.value; e.target.parentNode.style.background = base; out() }; well.onchange = draw;
    bar.oninput = e => { a = 1 - e.target.value / 100; out() };
  };
  host.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { base = list[b.dataset.i][1]; if (!isC(base)) a = 1; draw(); out() } }; draw();
}
// one card's label
function labelEdit(id) {
  const c = get(id), w = here1(); let v = c.label ?? null; const box = () => $('tr'), show = () => { box().innerHTML = `<div>${slab({ ...c, label: v ?? undefined })}</div>`; dress(box(), w?.label, toneOf(w)) };
  sheet(head('Edit appearance') + `<div class="try" id="tr" style="--tone:${toneOf(w)}"></div><h3 class="sub">Label color</h3><div id="lb"></div><button class="btn" id="ok" style="margin-top:24px">Save</button>`);
  backTo(() => detail(id)); colors($('lb'), [['Same as wall', null], ...LABEL], v, x => { v = x; show() }); show();
  on('ok', () => { const { label, ...x } = get(id); Store.put('cards', v === null ? x : { ...x, label: v }); render(); detail(id) });
}
function frame(w) {
  const nw = !w; w = w ? JSON.parse(JSON.stringify(w)) : { id: uid(), name: '', paint: paintOf(wall()), label: wall().label || '', slots: {}, at: Date.now() }; const sample = get(idsOf(w)[0]) || held()[0];
  sheet(head(nw ? 'New wall' : 'Edit wall') + `<label>Name<input id="wn" maxlength="24" placeholder="Holos, Exodia, Trade pile"></label>${sample ? `<div class="try" id="tr"><div>${slab({ ...sample, label: undefined })}</div></div>` : ''}<h3 class="sub">Backdrop</h3><div id="pt"></div><h3 class="sub">Card labels</h3><div id="lb"></div><button class="btn" id="ok" style="margin-top:20px">${nw ? 'Next: choose cards' : 'Save'}</button>${!nw && walls().length > 1 ? '<button class="lnk del" id="rm">Remove this wall</button>' : ''}`);
  const show = () => { const t = $('tr'); if (t) { t.style.setProperty('--tone', toneOf(w)); dress(t, w.label, toneOf(w)) } }; $('wn').value = w.name;
  colors($('pt'), Object.values(PAINT), paintOf(w), v => { w.paint = v; show() }); colors($('lb'), LABEL, w.label || '', v => { w.label = v; show() }); show();
  on('ok', () => { w.name = $('wn').value.trim() || 'Wall'; if (nw && !walls().length && idsOf(wall()).length) saveWall(wall()); saveWall(w); close(); enter = true; render(); if (nw) choose(w) });
  on('rm', () => { Store.del('walls', w.id); prefs.wall = ''; close(); enter = true; render(); undo('Wall removed. Your cards are safe.', () => saveWall(w)) });
}
// ---------- one slab, up close ----------
const soldUrl = soldLink;
const pcUrl = c => 'https://www.pricecharting.com/search-products?type=prices&q=' + encodeURIComponent([c.name, ref(c.set, c.no).replace('#', ''), c.ed === '1st Edition' ? '1st edition' : ''].filter(Boolean).join(' '));
// the cards on the page behind the sheet, in the order they appear: what swiping moves through
const trail = key => prefs.v === 'value' && vlX ? get(key)?.sold ? [...M.querySelectorAll('.vrows:not(#vlrows) [data-c]')].map(b => b.dataset.c) : vlView(vlCards, vl, vlX).rows.flatMap(r => r.cards.map(c => c.id)) : prefs.v === 'wall' ? idsOf(wall()) : prefs.v === 'set' ? [...M.querySelectorAll('.pk')].map(b => b.dataset.c || 'miss:' + b.dataset.i) : [...new Set([...M.querySelectorAll('[data-c]')].map(b => b.dataset.c))];
const openCard = k => k.startsWith('miss:') ? missing(+k.slice(5)) : detail(k);
function steps(key) {
  const T = trail(key), at = T.indexOf(key), html = at >= 0 && T.length > 1 ? `<div class="step"><button id="pv" aria-label="Previous card" ${at ? '' : 'disabled'}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><span>${at + 1} of ${T.length}</span><button id="nx" aria-label="Next card" ${at < T.length - 1 ? '' : 'disabled'}><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>` : '';
  return { html, bind() {
    const step = d => { const t = T[at + d]; if (at >= 0 && t) { openCard(t); $(d > 0 ? 'nx' : 'pv')?.focus({ preventScroll: true }) } }; on('pv', () => step(-1)); on('nx', () => step(1));
    const sh = dlg.querySelector('.sh'); let sw = null; sh.ontouchstart = e => { sw = e.touches.length === 1 && !e.target.closest('#st,input,textarea,select') ? [e.touches[0].clientX, e.touches[0].clientY] : null }; sh.ontouchend = e => { if (!sw) return; const x = e.changedTouches[0].clientX - sw[0], y = e.changedTouches[0].clientY - sw[1]; sw = null; if (Math.abs(x) > 60 && Math.abs(y) < 45) step(x < 0 ? 1 : -1) };
  } };
}
// a card in the open set that you don't have yet: same screen, with the card itself faint
function missing(i) {
  const S = cur(), it = S.items[i]; if (!it) return; const set = it.set || S.code || (S.cat ? S.aka : '') || '', c = { name: it.name, set, no: it.no || '', ed: '', co: '', grade: '', ghost: true }; const ph = Store.demo ? null : picFor(c); if (ph) c.photo = ph;
  const nav = steps('miss:' + i);
  sheet(`<div class="row"><h2>${esc(it.name)}</h2><button class="x" data-x aria-label="Close">×</button></div><div class="stage" id="st"><div class="rise"><div class="spin" id="sp"><div class="face" style="opacity:.55">${slab(c)}</div></div></div></div>${nav.html}
  <p><b>${esc([it.no ? ref(set, it.no) : it.set || S.name, it.rar].filter(Boolean).join(', '))}</b></p>${S.built && it.no === '012' ? '<p class="mute">First printings call it Trial of Hell; later ones say Trial of Nightmare.</p>' : ''}
  <a class="btn" href="${esc(liveLink({ ...c, co: 'PSA', grade: '10', ed: S === LOBSET || set === 'LOB' ? '1st Edition' : '', rar: it.rar }))}" target="_blank" rel="noopener">Find it on eBay</a><button class="btn dk" id="ow" style="margin-top:10px">I own it</button>${S.built ? '' : '<button class="lnk del" id="dr">Take it out of this set</button>'}`);
  nav.bind(); dressTone($('st')); tilt(); live(c);
  on('ow', () => { edit(null, { card: { name: it.name, no: it.no || '', set: it.set || S.code || S.name, ...(S === LOBSET ? {} : { ed: 'Other' }) } }); backTo(() => missing(i)) }); on('dr', () => { const old = JSON.parse(JSON.stringify(S)); Store.put('sets', { ...S, items: S.items.filter(x => x !== it) }); close(); render(); undo('Taken out.', () => Store.put('sets', old)) });
}
function detail(id) {
  applySales();
  const c = get(id); if (!c) return; const v = worth(c), g = profit(c), last = c.vals?.at(-1), r = info(c).rl, nav = steps(id), here = prefs.v === 'wall' && idsOf(wall()).includes(id) ? wall() : null;
  sheet(`<div class="row"><h2>${esc(c.name)}</h2><button class="x" data-x aria-label="Close">×</button></div><div class="stage" id="st"><div class="rise"><div class="spin" id="sp">${many(5, i => `<i class="pl" style="--z:${i * 2.5 - 5}px"></i>`)}<i class="wl"></i><i class="wl r"></i><i class="wl t"></i><i class="wl b"></i><div class="face">${slab(c)}</div><div class="face bk"><div class="slab" ${c.label == null ? '' : `data-l="${esc(c.label)}"`}><div class="in">${money() ? `<div><small>Paid</small><b>${usd(cost(c))}</b></div><div><small>${c.sold ? 'Sold for' : 'Worth'}</small><b>${usd(c.sold ? c.sold.price : v)}</b></div><div><small>${c.sold ? 'Profit' : 'Up or down'}</small><b>${move(g)}</b></div>` : [['Grade', c.co === 'Raw' ? 'Ungraded' : c.co + ' ' + c.grade], ['Edition', c.ed === 'Other' ? '' : c.ed], ['Cert', c.cert], ['Rarity', r]].filter(x => x[1]).slice(0, 3).map(([k, t]) => `<div><small>${k}</small><b>${esc(t)}</b></div>`).join('')}<div><small>${esc(c.date ? 'Since ' + day(c.date) : '')}</small></div></div></div></div></div></div></div>${nav.html}<div class="wt top cd">${tool('shc', 'Share', IK.share)}${tool('mo', 'Edit', IK.edit)}${here ? tool('off', 'Remove', IK.off) : ''}</div>
  <p><b>${esc([ref(c.set, c.no), r, c.ed === 'Other' ? '' : c.ed].filter(Boolean).join(', '))}</b><br>${esc(c.co === 'Raw' ? 'Ungraded' : c.co + ' ' + c.grade)}${c.cert ? `, cert ${c.co === 'PSA' ? `<a href="https://www.psacard.com/cert/${encodeURIComponent(c.cert)}">${esc(c.cert)}</a>` : esc(c.cert)}` : ''}</p>${c.note && (money() || !/\$\s?\d/.test(c.note)) ? `<p>${esc(c.note)}</p>` : ''}
  ${money() && (cost(c) || last || c.sold) ? `<div class="paid">${cost(c) ? `<div><small>Paid</small><b>${usd(cost(c))}</b></div>` : ''}${last || c.sold ? `<div><small>${c.sold ? 'Sold for' : 'Worth'}</small><b>${usd(c.sold ? c.sold.price : v)}</b></div>` : ''}${cost(c) && (last || c.sold) ? `<div><small>${c.sold ? 'Profit' : 'Up or down'}</small><b>${move(g)}</b></div>` : ''}</div>` : ''}
  ${c.sold ? `<p class="mute">Sold ${day(c.sold.date)}.</p>` : ''}${popPanel(c)}${soldPanel(c)}${c.sold ? '' : '<div id="sls"></div>'}`);
  nav.bind(); salesPanel(c, money());
  on('off', () => { const old = Dx().walls[here.id] || here; saveWall(withIds(here, idsOf(here).filter(x => x !== id))); close(); render(); undo(`Taken off ${here.name}.`, () => saveWall(old)) });
  on('pop', () => popEdit(id)); on('shc', () => { share(cardShare(c, prefs.v === 'wall' ? wall() : null)); backTo(() => detail(id)) }); on('mo', () => cardMenu(id));
  dressTone($('st')); tilt(); live(c);
}
// ---------- past eBay sales of the open card ----------
// The repository looks these up with CompSniper about once a month and saves them in sales/sales.json.
const twoYears = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 2); return iso(d) };
// What the sales say a card is worth: the middle price of its last five sales within a year. It takes three or more that roughly agree.
const salesValue = S => { const y = new Date(S?.at || 0); y.setFullYear(y.getFullYear() - 1); const L = (S?.rows || []).filter(x => x[0] >= iso(y) && +x[1] > 0).slice(0, 5).map(x => +x[1]).sort((a, b) => a - b), n = L.length; return n < 3 || L[n - 1] > L[0] * 3 ? null : { n, v: Math.round((n % 2 ? L[(n - 1) / 2] : (L[n / 2 - 1] + L[n / 2]) / 2) * 100) / 100 } };
// each new lookup updates the card's value, unless you typed one in since
const EBAY = 'from eBay sales';
function applySales() {
  if (Store.demo || !window.SALES) return;
  for (const c of held()) {
    const S = window.SALES[saleKey(c)], g = S && salesValue(S), last = c.vals?.at(-1); 
    if (S && !g && last?.s === EBAY) { const vals = c.vals.filter(x => x.s !== EBAY), p = guideOf(c, 'pc'); Store.put('cards', { ...c, vals: vals.length || !p ? vals : [{ d: p.d, v: p.v, s: 'from ' + GUIDES.pc }] }); continue }
    if (!g || last?.s === EBAY && c.sv === S.at || last && !last.s && last.d >= S.at) continue;
    const x = { ...c, guides: { ...c.guides }, sv: S.at }; for (const k of Object.keys(GUIDES)) { const o = guideOf(c, k); if (o) x.guides[k] = o } Store.put('cards', withVal(x, g.v, last && last.d > S.at ? last.d : S.at, EBAY));
  }
}
function salesPanel(c, open) {
  const box = $('sls'), S = !Store.demo && window.SALES?.[saleKey(c)]; if (!box || !S) return; const g = salesValue(S);
  const L = (S.rows || []).filter(x => Array.isArray(x) && /^\d{4}-\d\d-\d\d$/.test(x[0]) && x[0] >= twoYears() && +x[1] > 0);
  const row = x => { const t = `<span><b>${esc(day(x[0]))}${x[4] > 1 ? `<i> ×${+x[4]}</i>` : ''}</b><small>${esc(x[2])}</small></span><strong>${usd(+x[1])}</strong>`; return `<li>${/^\d+$/.test(x[3]) ? `<a href="https://www.ebay.com/itm/${x[3]}" target="_blank" rel="noopener">${t}</a>` : `<div>${t}</div>`}</li>` };
  // the lowest Buy It Now price, from live/live.json; a price more than a day old is no longer "now", so it isn't shown
  const V = window.LIVE?.[saleKey(c)], age = V ? (Date.now() - new Date(V.at)) / 36e5 : 99, ago = age < 1 ? 'Just checked' : `${Math.floor(age)} hour${age < 2 ? '' : 's'} ago`;
  const low = age < 24 ? `<div class="paper pop sls"><div class="row"><h3>Lowest on eBay now</h3><small class="mute">${ago}</small></div>${V.low ? `<div class="sv"><b>${usd(+V.low[0], 1)}</b><small>${V.low[1] == null ? 'plus shipping' : +V.low[1] ? `plus ${usd(+V.low[1], 1)} shipping` : 'free shipping'}, Buy It Now</small></div><ul><li><a href="https://www.ebay.com/itm/${esc(V.low[3])}" target="_blank" rel="noopener"><span><small>${esc(V.low[2])}</small></span></a></li></ul>` : '<p class="mute">No matching Buy It Now listing.</p>'}</div>` : '';
  const draw = () => {
    if (!open) { box.innerHTML = '<button class="poprow" id="slo"><span>eBay sales</span><b>Show</b></button>'; return on('slo', () => { open = true; draw() }) }
    box.innerHTML = `${low}<div class="paper pop sls"><div class="row"><h3>eBay sales</h3>${S.at ? `<small class="mute">Checked ${esc(day(S.at))}</small>` : ''}</div>${g ? `<div class="sv"><b>${usd(g.v)}</b><small>Middle of the last ${g.n} sales</small></div>` : ''}${L.length ? `<ul>${L.map(row).join('')}</ul>` : '<p class="mute">No matching sales in the last 2 years.</p>'}</div>`;
  }; draw();
}
try { localStorage.removeItem('slabwall.sniper') } catch {} // the key box is gone, so is any key it kept
// everything you can change about one card
const IK = { share: '<path d="M12 15V4M8 7.500L12 4l4 3.500M6 11.500V19a1 1 0 001 1h10a1 1 0 001-1v-7.500"/>', edit: '<path d="M4 20l1-4.500L16.500 4a1.800 1.800 0 012.600 0l.900.900a1.800 1.800 0 010 2.600L8.500 19z"/><path d="M14.500 6l3.500 3.500"/>', off: '<circle cx="12" cy="12" r="8.500"/><path d="M8 12h8"/>', info: '<path d="M5 7h14M5 12h14M5 17h9"/>', look: '<path d="M12 4a8 8 0 000 16c1.500 0 2-1 1.500-2.200-.500-1.300.300-2.300 1.700-2.300H17a3 3 0 003-3C20 7.500 16.500 4 12 4z"/><path d="M8 11h.01M11 8h.01M15 8.500h.01"/>' };
function cardMenu(id) {
  const c = get(id); if (!c) return; const same = c.photo && !c.sold ? twins(c).filter(x => x.id !== id && (!x.photo || x.photo.stock && !c.photo.stock)) : [], row = (k, ic, t) => `<li><button id="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg><span>${t}</span><small></small><svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></li>`;
  sheet(head('Edit') + `<ul class="tl">${row('ed', IK.info, 'Edit info')}${c.photo?.k === 'slab' ? '' : row('lc', IK.look, 'Edit appearance')}${row('ua', TI.pic, 'Picture')}${same.length ? row('al', TI.pic, `Use photo on ${same.length === 1 ? 'the other copy' : `${same.length} other copies`}`) : ''}${c.sold ? row('un', TI.up, 'Undo sale') : row('sl', TI.tag, 'Mark as sold')}</ul><input id="qp" type="file" accept="image/*" hidden>`);
  backTo(() => detail(id)); on('ua', () => pictureEdit(id)); on('ed', () => edit(id)); on('lc', () => labelEdit(id)); on('sl', () => sell(id)); on('qb', () => $('qp').click()); on('un', () => { const x = { ...c }; delete x.sold; Store.put('cards', x); render(); detail(id) });
  on('al', () => { same.forEach(x => Store.put('cards', { ...x, photo: { ...c.photo } })); detail(id); render(); undo(`Photo added to ${pl(same.length, 'copy').replace('copys', 'copies')}.`, () => { same.forEach(x => Store.put('cards', x)) }) });
  on('qp', async e => { const f = e.target.files[0], l = $('qb')?.querySelector('span'); if (!f || !l) return; l.textContent = 'Adding photo'; $('qb').disabled = true; try { const u = await cap.assets.upload(await shrink(f, 1400)); Store.put('cards', { ...get(id), photo: { id: u.id, k: 'card', z: 1, px: 50, py: 50 } }); render(); if (l.isConnected) { edit(id); toast('Photo added. Is it the card or the whole slab?') } } catch { l.textContent = 'That didn’t upload. Try again'; if ($('qb')) $('qb').disabled = false } }, 'onchange');
}
function pictureEdit(id) {
  const c = get(id), was = c.photo; sheet(head('Picture') + `<label>Picture address<input id="pu" type="url" inputmode="url" autocapitalize="off" placeholder="https://" value="${esc(/^https/.test(was?.url || '') ? was.url : '')}"></label>${/^\d+$/.test(c.pc || '') ? `<a class="btn dk" href="https://www.pricecharting.com/game/${c.pc}" target="_blank" rel="noopener" style="margin-top:12px">Open it on PriceCharting</a>` : ''}<button class="btn" id="ok" style="margin-top:12px">Save</button>${photoOf(c) && photoOf(c).k !== 'slab' ? '<button class="btn dk" id="tu" style="margin-top:10px">Turn picture</button>' : ''}${was ? '<button class="lnk del" id="rm">Remove picture</button>' : ''}`);
  backTo(() => cardMenu(id)); const done = x => { Store.put('cards', x); render(); detail(id); undo('Saved.', () => { Store.put('cards', c); render() }) };
  on('tu', async () => { let now = c.turn; if (now == null) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = photoOf(c).url; await im.decode().catch(() => {}); now = quarter(im.naturalWidth, im.naturalHeight) } done({ ...c, turn: (now + 1) % 4 }) });
  on('ok', () => { let u = $('pu').value.trim(); if (!/^https:\/\/\S+$/.test(u)) return toast('Paste an address that starts with https://'); u = u.replace(/(images\.pricecharting\.com\/[a-z0-9]+)\/\d+\.jpg$/, '$1/1600.jpg'); const { turn, ...c0 } = c; done({ ...c0, photo: { url: u, k: 'card', z: 1, px: 50, py: 50 } }) }); on('rm', () => { const x = { ...c }; delete x.photo; done(x) });
}
// The card screen: the same 3D slab as the share video, live. It turns by itself; drag to turn it by hand. One canvas is kept and reused for every card.
const show3d = { film: null, cv: null, off: false, n: 0 };
// The 3D drawing is set up once, soon after the app opens, and a card's picture starts loading as you touch it, so nothing stutters when it opens.
const newFilm = (face, back) => { const cv = show3d.cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.addEventListener('webglcontextlost', () => { const id = show3d.cv === cv && cv.isConnected && show3d.id; show3d.film = null; if (id) detail(id) }, { once: true }); return makeFilm(cv, { slabs: [face], back, day: light(back), lines: [], view: true }) };
setTimeout(() => { if (show3d.film || show3d.off || dlg.open || !held().length) return; try { const face = document.createElement('canvas'); face.width = 76; face.height = 127; show3d.film = newFilm({ face, glass: .5 }, DARK); show3d.film?.size(390, 436); show3d.film?.frame(0, { yaw: 0, pitch: 0, k: 0 }) } catch { show3d.film = null } }, 1500);
M.addEventListener('pointerdown', e => { const b = e.target.closest('[data-c],[data-s]'), c = b && get(b.dataset.c || idsOf(wall())[b.dataset.s]); if (c && !show3d.nopic) loadPic(photoOf(c)) }, { passive: true });
async function live(c) {
  const st = $('st'), me = ++show3d.n; if (show3d.off || !st) return; const pic = photoOf(c); if (pic && show3d.nopic) return; st.classList.add('gl');
  // one view or the other, never both: the stage stays dark until the picture is in, and the plain card shows only if it can't be drawn
  if (pic) { const im = await Promise.race([loadPic(pic), new Promise(r => setTimeout(r, 4000, 0))]); if (im === null) show3d.nopic = true; if (me !== show3d.n || !st.isConnected) return; if (!im) return st.classList.remove('gl') }
  const plain = () => { show3d.off = true; show3d.film = null; if (st.isConnected) st.classList.remove('gl') }, w = prefs.v === 'wall' ? wall() : null, back = w ? toneOf(w) : DARK; await Promise.all([document.fonts?.load('600 40px Sans'), document.fonts?.load('400 30px Sans')]).catch(() => {});
  const face = await slabFace(c, { label: w?.label, back, stock: true, W: 760 }); if (me !== show3d.n || !st.isConnected) return;
  try { show3d.id = c.id; if (!show3d.film) show3d.film = newFilm(face, back); else show3d.film.swap(face, back, light(back)) } catch { show3d.film = null } if (!show3d.film) return plain();
  const F = show3d.film, r = st.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5); F.shape(r.width / r.height); F.size(Math.round(r.width * d), Math.round(r.height * d)); st.prepend(show3d.cv);
  const hand = { yaw: 0, pitch: 0, k: 0 }; let from = null, held = false, t = calm ? 0 : F.T * .62, last = performance.now(); const lim = (v, m) => m * Math.tanh(v / m);
  st.onpointerdown = e => { from = [e.clientX, e.clientY, hand.k > .05 ? hand.yaw : 0, hand.k > .05 ? hand.pitch : 0]; held = true; try { st.setPointerCapture(e.pointerId) } catch {} };
  st.onpointermove = e => { if (!from) return; hand.yaw = lim(from[2] + (e.clientX - from[0]) / r.width * 3.2, 1.25); hand.pitch = lim(from[3] + (e.clientY - from[1]) / r.height * 1.6, .5) }; st.onpointerup = st.onpointercancel = () => { from = null; held = false }; st.onpointerleave = null;
  const loop = now => { if (me !== show3d.n || !show3d.cv.isConnected || !show3d.film) return; requestAnimationFrame(loop); if (document.hidden) return void (last = now); const dt = Math.min(.05, (now - last) / 1000); last = now; hand.k += ((held ? 1 : 0) - hand.k) * Math.min(1, dt * (held ? 12 : 2.6)); if (!calm) t += dt * (1 - hand.k * .9); F.frame(t, hand) }; F.frame(t, hand); requestAnimationFrame(loop); requestAnimationFrame(() => st.classList.add('on')); const T = trail(prefs.v === 'set' && c.ghost ? '' : c.id), k = T.indexOf(c.id); for (const x of [T[k + 1], T[k - 1]]) if (k >= 0 && get(x)) loadPic(photoOf(get(x)));
}
function tilt() {
  const st = $('st'), sp = $('sp'); let dn = null, moved = 0, flip = 0; const set = (k, v) => sp.style.setProperty(k, v);
  const move = e => { const r = st.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; set('--ry', x * 58 + 'deg'); set('--rx', -y * 40 + 'deg'); sp.querySelectorAll('.slab').forEach(s => { s.style.setProperty('--fx', 50 + x * 110 + '%'); s.style.setProperty('--fy', 50 + y * 90 + '%'); s.style.setProperty('--gx', 50 + x * 90 + '%'); s.style.setProperty('--gy', 40 + y * 90 + '%') }) };
  st.onpointerdown = e => { dn = [e.clientX, e.clientY]; moved = 0; try { st.setPointerCapture(e.pointerId) } catch {} };
  st.onpointermove = e => { if (dn) moved = Math.max(moved, Math.hypot(e.clientX - dn[0], e.clientY - dn[1])); if (dn && moved > 5 || !dn && e.pointerType === 'mouse') { sp.classList.add('drag'); move(e) } };
  const up = e => { sp.classList.remove('drag'); if (dn && moved <= 5 && e.type === 'pointerup') { flip += 180; set('--fl', flip + 'deg') } dn = null; set('--rx', '0deg'); set('--ry', '0deg') }; st.onpointerup = up; st.onpointercancel = up; st.onpointerleave = e => { if (!dn) up(e) };
}
function value(id) {
  const c = get(id), src = () => Object.keys(GUIDES).find(k => $('v').dataset.k === k), where = { pc: pcUrl(c), psa: c.co === 'PSA' && c.cert ? 'https://www.psacard.com/cert/' + encodeURIComponent(c.cert) : 'https://www.psacard.com/auctionprices', cl: 'https://www.cardladder.com' };
  // what's typed into the guide boxes, kept beside the card
