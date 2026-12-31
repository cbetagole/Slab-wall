  q.oninput = () => vlSet({ ...vl, q: q.value }); q.onfocus = () => { if (!small.matches) return; $('vlrows').classList.add('hold'); setTimeout(() => { const y = $('vlmark')?.getBoundingClientRect().top; if (y > 0) scrollTo({ top: Math.ceil(scrollY + y) + 1, behavior: calm ? 'auto' : 'smooth' }) }, 60) }; q.onkeydown = e => { if (e.key === 'Enter') q.blur() }; $('vlx').onclick = () => { q.value = ''; vlSet({ ...vl, q: '' }); q.focus({ preventScroll: true }) };
  $('vlf').onclick = () => vlSheet(); $('vmore').onclick = () => { const n = $('vlrows').children.length; vlAll = true; vlDraw(); $('vlrows').children[n]?.querySelector('button')?.focus({ preventScroll: true }) }; $('vlso').onchange = e => { prefs.vsort = e.target.value; savePrefs(); vlSet({ ...vl, sort: e.target.value }) }; const all = () => { q.value = ''; vlSet(vlClear(vl)); $('vlf').focus({ preventScroll: true }) };
  $('vlc').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = [...$('vlc').children].indexOf(b); 'all' in b.dataset ? all() : vlSet('ug' in b.dataset ? { ...vl, group: false } : vlDrop(vl, b.dataset.k, b.dataset.o)); { const n = $('vlc').children, t = n[Math.min(i, n.length - 1)]; t ? (t.focus({ preventScroll: true }), t.scrollIntoView({ block: 'nearest', inline: 'nearest' })) : $('vlf').focus({ preventScroll: true }) } };
  $('vlrows').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.c) return detail(d.c); if (d.grp) { vlOpen.has(d.grp) ? vlOpen.delete(d.grp) : vlOpen.add(d.grp); return vlSet(vl, true) } if ('all' in d) return all(); if (d.l) { const st = $('vlrows')._l[d.l].st; q.value = st.q; vlSet(st) } };
  vlStuck();
}

let vch = null, vrange = 'All';
// for a shorter stretch of time: what came from prices and what came from buying or selling
function why(A) {
  const el = $('why'), f = vch?.from(); const HS = valueHistory(A, iso()), W = HS.filter(p => p.known && (!f || p.d >= f)); if (!f && W.length < 4) return el.hidden = true; const x = f ? explain(A, f, iso()) : { moved: 0, ids: { added: [], sold: [] } }, p0 = f && HS.filter(p => p.d <= f).at(-1), money = v => `<span class="${v < 0 ? 'dn' : 'up'}">${v < 0 ? '−' : '+'}${usd(Math.abs(v))}</span>`, R = [];
  if (p0?.known && Math.abs(x.moved) >= .5 && Math.abs(growth(A, f, iso(), iso(), HS).g - x.moved) >= 1) R.push(['Price changes', money(x.moved)]); if (x.ids.added.length) R.push([`${cardsN(x.ids.added.length)} added`, `<span>${usd(x.added)}</span>`]); if (x.ids.sold.length) R.push([`Profit on ${cardsN(x.ids.sold.length)} sold`, x.kept ? money(x.kept) : '<span>Even</span>']);
  if (W.length > 3) { const hi = W.reduce((a, p) => p.v > a.v ? p : a), lo = W.reduce((a, p) => p.v < a.v ? p : a); if (hi.v - lo.v >= 1) for (const [t, p] of [['High', hi], ['Low', lo]]) R.push([`${t}, ${day(p.d)}`, `<span>${usd(p.v)}</span>`]) }
  el.hidden = !R.length; el.innerHTML = R.map(([t, v]) => `<div><span>${t}</span>${v}</div>`).join('');
}
const TI = { tag: '<path d="M4 4h8l8 8-8 8-8-8zM8 8h.01"/>', up: '<path d="M20 11a8 8 0 0 0-14.500-4.500L4 8M4 4v4h4M4 13a8 8 0 0 0 14.500 4.500L20 16M20 20v-4h-4"/>', rec: '<path d="M12 3l7 3v5c0 5-3 8.500-7 10-4-1.500-7-5-7-10V6z"/>', cert: '<path d="M9 4L7 20M17 4l-2 16M4 9h16M4 15h16"/>', pic: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>', out: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>' };
// How LOB PSA 10 1st Edition prices have moved, from PSA's recorded sales. Each card is only compared with its own other sales, so an expensive card selling doesn't lift it,
// and every week looks back three months and takes the middle sale, so one odd price doesn't either. June 2020 is 100; before that too few sales are on record. Weeks with fewer than ten sales to look back on are skipped.
let lobDone = null;
function lobIndex() {
  const P = !Store.demo && window.PSASALES, D = window.COUNTS; if (!P || !D) return null; if (lobDone) return lobDone;
  const DAY = 864e5, key = /^lob-\d+-1st-edition-psa-10$/, mid = a => { a.sort((x, y) => x - y); const n = a.length; return n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2 };
  const K = Object.keys(P).filter(k => key.test(k) && P[k].length > 1), ats = K.map(k => D[k]?.at).filter(Boolean).sort(), end = Date.parse(ats[ats.length >> 1]); if (K.length < 20 || !end) return null;
  const S = K.flatMap(k => P[k].filter(r => +r[1] > 5 && r[0] >= '2020-04-01').map(r => ({ k, t: Date.parse(r[0]), v: Math.log(r[1]) }))).filter(s => s.t <= end), T = [];
  for (let t = Date.UTC(2020, 5, 30); t < end; t += 7 * DAY) T.push(t); T.push(end);
  const win = T.map(t => S.filter(s => s.t <= t && s.t > t - 91 * DAY)), by = new Map(); for (const s of S) { const i = T.findIndex(t => t >= s.t); s.i = i < 0 ? T.length - 1 : i; by.has(s.k) ? by.get(s.k).push(s) : by.set(s.k, [s]) }
  let level = T.map(() => 0); const own = {};
  for (let n = 0; n < 25; n++) { for (const [k, L] of by) own[k] = mid(L.map(s => s.v - level[s.i])); let last = 0; level = win.map(L => last = L.length >= 10 ? mid(L.map(s => s.v - own[s.k])) : last) }
  return lobDone = { L: T.map((t, i) => ({ d: new Date(t).toISOString().slice(0, 10), at: 100 * Math.exp(level[i] - level[0]) })).filter((_, i) => win[i].length >= 10), sales: S.length, cards: by.size };
}
let lch = null, lobSpan = 'All'; const SPANS = [['All', 0], ['5Y', 60], ['2Y', 24], ['1Y', 12], ['6M', 6]];
function lobPanel() { const X = lobIndex(); return X && X.L.length > 12 ? `<div class="paper" id="lobx"><div id="lch"></div><p class="mute" style="margin-top:14px">PSA 10, 1st Edition. From ${whole(X.sales)} sales of ${X.cards} cards.</p><p class="mute"><a href="https://www.cardladder.com/indexes/yugioh" target="_blank" rel="noopener">Card Ladder’s Yu-Gi-Oh index</a></p></div>` : '' }
function lobDraw() { lch?.destroy(); lch = $('lch') ? valueChart($('lch'), lobIndex().L.map(p => ({ d: p.d, v: p.at, known: true })), { index: 'LOB index', ranges: SPANS, range: lobSpan, onRange: k => { lobSpan = k } }) : null }
V.value = () => {
  applySales();
  const keepY = $('vlist') ? scrollY : null, stuck = $('vlist')?.classList.contains('stuck'); vch?.destroy(); vch = null; const A = all(), H = held(), S = A.filter(c => c.sold).sort((a, b) => b.sold.date.localeCompare(a.sold.date)); if (!A.length && !Store.ready) return M.innerHTML = ''; if (!A.length) { M.innerHTML = '<div class="blank"><button class="btn" id="first">New card</button><button class="btn dk" id="im">Import cards</button></div>'; on('im', importer); return on('first', () => edit()) }
  const R = S.reduce((a, c) => a + profit(c), 0), yr = iso().slice(0, 4), RY = S.filter(c => c.sold.date.startsWith(yr)), nc = H.filter(c => c.co !== 'Raw' && !c.cert).length, np = H.filter(c => !c.photo).length, lastDay = H.map(c => c.vals?.at(-1)?.d || '').sort().at(-1);
  const names = new Map(A.map(c => [c.set || '', c.set === 'LOB' ? LOBSET.name : c.set ? setName(c) : ''])); facet('set').t = k => names.get(k) || k || 'No set';
  const srow = c => `<li><button class="r" data-c="${c.id}">${slab(c)}<span><b>${esc(c.name)}</b><small>Sold ${esc(day(c.sold.date))}, paid ${usd(cost(c))}</small></span><span class="num">${usd(c.sold.price)}<small>${move(profit(c))}</small></span></button></li>`, tool = (id, ic, t, s) => `<li><button id="${id}"><svg viewBox="0 0 24 24" aria-hidden="true">${TI[ic]}</svg><span>${t}</span><small>${s || ''}</small><svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></li>`;
  M.innerHTML = `<div class="paper"><div id="vch"></div><div class="why" id="why" hidden></div></div>
  ${lobPanel()}
  ${H.length ? vlHtml() : ''}
  ${S.length ? `<div class="paper"><h3>Sold</h3><p><b class="${R < 0 ? 'dn' : 'up'}">${R < 0 ? '−' : '+'}${usd(Math.abs(R))}</b> ${R < 0 ? 'loss' : 'profit'} after fees, ${S.length} sale${S.length > 1 ? 's' : ''}${RY.length && RY.length < S.length ? `. ${usd(RY.reduce((a, c) => a + profit(c), 0))} of it in ${yr}` : ''}</p><ul class="list vrows">${S.map(srow).join('')}</ul></div>` : ''}
  <div class="paper"><h3>Tools</h3><ul class="tl">${tool('im', 'up', 'Import or update prices', lastDay ? 'Last ' + new Date(lastDay + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '')}${Object.keys(GUIDES).filter(k => H.some(c => guideOf(c, k))).length > 1 ? tool('gp', 'tag', 'Price source', GUIDES[mainGuide()]) : ''}${tool('rec', 'rec', 'Insurance record')}${tool('ctb', 'cert', 'Cert numbers', nc ? nc + ' missing' : '')}${tool('bk', 'rec', 'Back up')}${tool('rs', 'up', 'Restore a backup')}${tool('ex', 'out', 'Export')}</ul></div>${Store.status === 'synced' ? '' : `<p class="note" style="margin:14px 2px 0">${Store.status === 'full' ? 'Storage is full. Delete some photos to keep syncing.' : 'Saved on this device only. Back up now and then.'}</p>`}`;
  if (H.length) { vlStart(H, { never: neverPct, ten: tenPct, rarity: c => info(c).rl || '', setName: c => c.set === 'LOB' ? LOBSET.name : c.set ? setName(c) : '' }) }
  lobDraw(); vch = valueChart($('vch'), valueHistory(A, iso()), { range: vrange, growth: (a, b, P) => growth(all(), a, b, iso(), P), onRange: k => { vrange = k; why(A) } }); why(A);
  M.querySelectorAll('.vrows > li > [data-c]').forEach(b => { if (!b.closest('#vlrows')) b.onclick = () => detail(b.dataset.c) }); on('nwc', () => edit()); on('ex', exportCsv); on('im', importer); on('bk', backUp); on('rs', restore); on('rec', record); on('ctb', certs); on('gp', sources);
  if (keepY != null && $('vlist')) { if (stuck) { $('vlist').classList.add('stuck'); $('vlrows').classList.add('hold') } scrollTo(0, keepY) }
};
// a change that arrives while you're typing in the search box
function vlLive() { const A = all(), H = held(); if (prefs.v !== 'value' || dlg.open || document.activeElement?.id !== 'vlq' || !H.length || !vch) return; facts = null; vlCards = H; vlX = { ...vlX, today: iso(), wall: onWalls(), dup: dupIds(H) }; vlDraw(); vch.set(valueHistory(A, iso())); why(A) }
// a backup is one file with your cards, walls, sets and saved sales
async function backUp() { const D = Dx(), t = JSON.stringify({ slabwall: 1, made: iso(), ...Object.fromEntries(['cards', 'walls', 'sets', 'sales'].map(k => [k, Object.values(D[k] || {})])) }); await saveFile('slab-wall-backup-' + iso() + '.json', new Blob([t], { type: 'application/json' })) }
function restore() {
  sheet(head('Restore a backup') + `<p class="mute">Cards in the file replace the same cards here. Nothing else is removed.</p><label class="btn" style="color:#131415">Choose the file<input id="bf" type="file" accept=".json,application/json" hidden></label><p id="bm" role="status" hidden></p>`);
  on('bf', async e => { const f = e.target.files[0]; if (f && !loadBackup(await f.text())) { const m = $('bm'); m.hidden = false; m.textContent = 'That isn’t a Slab Wall backup.' } }, 'onchange');
}
function loadBackup(t) {
  let n = 0; try { const D = JSON.parse(t); if (D.slabwall !== 1 || !Array.isArray(D.cards)) return false; const ok = x => x && typeof x === 'object' && /^[\w-]{1,120}$/.test(x.id || ''); for (const k of ['cards', 'walls', 'sets', 'sales']) for (const x of (D[k] || []).filter(ok)) { if (k === 'cards' && typeof x.name !== 'string') continue; Store.put(k, x); if (k === 'cards') n++ } } catch { return false }
  if (Dx().walls.main) prefs.wall = 'main'; close(); enter = fresh = true; go('value'); toast(`${pl(n, 'card')} restored.`); return true
}
// which price guide the total uses
function sources() { sheet(head('Price source') + guidePanel(held()).replace('<div class="paper"><h3>Price guides</h3>', '<div>')); on('sg', () => guideShots(sources)); dlg.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { close(); useGuide(b.dataset.g) }) }
async function exportCsv() { const t = csv(all()); if (cap.dl) { try { await cap.dl.save({ filename: 'slab-wall-' + iso() + '.csv', data: t }); return } catch (e) { if (/declin|cancel/i.test(e?.code || '')) return } } sheet(head('Your records') + '<p>Copy this and paste it into a spreadsheet.</p><pre id="pr"></pre><button class="btn" id="cp" style="margin-top:12px">Copy</button>'); $('pr').textContent = t; on('cp', () => copy(t)) }
// ---------- example collection: made-up prices, never saved ----------
function example() {
  const E = [['001', '9', 2100, 3400], ['005', '10', 5200, 6900], ['070', '9', 640, 910], ['124', '9', 820, 1150], ['120', '10', 700, 880], ['121', '10', 690, 850], ['123', '9', 260, 240], ['118', '9', 340, 480], ['053', '10', 410, 620], ['052', '9', 130, 175], ['101', '10', 380, 545], ['062', '9', 95, 120], ['066', '8', 80, 70], ['007', '10', 290, 360], ['108', '9', 110, 105], ['027', '10', 90, 130], ['068', '10', 120, 165], ['003', '9', 150, 190], ['045', '10', 85, 80], ['050', '10', 60, 95], ['086', '9', 45, 52], ['125', '8', 210, 260]], ago = n => iso(new Date(Date.now() - n * 864e5)), cards = {}, slots = {};
  E.forEach(([no, g, p, v], i) => { const id = 'x' + i, d = 330 - i * 13; cards[id] = { id, set: 'LOB', no, name: BYNO[no].name, co: 'PSA', grade: g, ed: '1st Edition', cert: '', paid: p, ship: 5, date: ago(d), vals: [{ d: ago(Math.round(d * .55)), v: Math.round((p + v) / 2 * (.9 + (i % 4) * .06)) }, { d: ago(Math.round(d * .12)), v }], note: '', at: i }; if (i < 21) slots[i + (i > 10 ? 1 : 0)] = id });
  cards.s1 = { id: 's1', set: 'LOB', no: '006', name: BYNO['006'].name, co: 'PSA', grade: '9', ed: '1st Edition', paid: 310, ship: 6, date: ago(300), vals: [], sold: { date: ago(70), price: 455, fees: 60.3, ship: 5.5 }, at: 99 };
  Store.startDemo({ cards, walls: { main: { id: 'main', name: 'Legend of Blue Eyes', paint: 'Petrol', slots, at: 1 } }, sets: { d1: { id: 'd1', name: 'Dragons', code: '', at: 1, items: [['001', 'Blue-Eyes White Dragon', 'Ultra rare'], ['070', 'Red-Eyes Black Dragon', 'Ultra rare'], ['066', 'Curse of Dragon', 'Super rare'], ['125', 'Gaia the Dragon Champion', 'Secret rare'], ['000', 'Tri-Horned Dragon', 'Secret rare'], ['102', 'Metal Dragon', 'Rare']].map(([no, name, rar]) => ({ no, name, rar, set: 'LOB' })) } } }); prefs.wall = 'main'; prefs.set = 'LOB'; enter = fresh = true; vlReset(); go('wall');
}
// ---------- start ----------
// The wall stays alive: one slab after another swivels a little to each side, 2.5 seconds apart. After the last, light crosses the whole wall and it starts again.
let turnAt = -1, restUntil = 0, touched = 0; addEventListener('pointerdown', () => touched = Date.now(), { passive: true });
const shine = (el, delay, duration) => el.animate({ backgroundPosition: ['100% 0', '0% 0'] }, { duration, delay, easing: 'ease-in-out', pseudoElement: '::after' });
function swivel(el) {
const rest = +getComputedStyle(el).getPropertyValue('--dx') || 0, at = (d, offset) => ({ transform: `rotateY(${d}deg)`, '--dx': (d ? rest * .4 : rest) - 12 * Math.sin(d * Math.PI / 180), offset, easing: 'ease-in-out' }); el.style.willChange = 'transform'; el.animate([at(0, 0), at(8, .32), at(-8, .72), at(0, 1)], { duration: 2400 }).onfinish = () => el.style.willChange = ''; shine(el, 250, 1500);
}
setInterval(() => {
  const now = Date.now(); if (calm || document.hidden || prefs.v !== 'wall' || dlg.open || $('ghost') || !$('show').hidden || !M.animate || now < restUntil || now - touched < 1800) return;
  const L = [...M.querySelectorAll('.vit .slot .slab')].map((el, i) => [el, i, el.getBoundingClientRect()]).filter(([, , r]) => r.bottom > 40 && r.top < innerHeight - 90); if (!L.length) return;
  const next = L.find(([, i]) => i > turnAt); if (next) { turnAt = next[1]; const then = L.find(([, i]) => i > turnAt); if (then) then[0].style.willChange = 'transform'; return swivel(next[0]) }
  turnAt = -1; restUntil = now + 5600; const far = innerWidth + innerHeight * .45; for (const [el, , r] of L) { el.style.willChange = el === L[0][0] ? 'transform' : ''; shine(el, 1700 + (r.left + Math.max(0, r.top) * .45) / far * 1400, 1100) }
}, 2500);
Store.onChange(col => { if (dlg.open || !$('show').hidden || document.activeElement?.matches?.('input,textarea') || $('ghost') || document.querySelector('.tabs .lift')) { vlLive(); dlg.addEventListener('close', render, { once: true }); return } if (col !== 'status' || prefs.v === 'value') render(); });
render(); Store.connect();
cap.dl = { async save({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'text/csv' })), l = document.createElement('a'); l.href = u; l.download = filename; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4) } };
})();

