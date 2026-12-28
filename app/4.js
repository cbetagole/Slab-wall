  <div class="paper"><h3>Tools</h3><ul class="tl">${tool('im', 'up', 'Import or update prices', lastDay ? 'Last ' + new Date(lastDay + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '')}${Object.keys(GUIDES).filter(k => H.some(c => guideOf(c, k))).length > 1 ? tool('gp', 'tag', 'Price source', GUIDES[mainGuide()]) : ''}${tool('rec', 'rec', 'Insurance record')}${tool('ctb', 'cert', 'Cert numbers', nc ? nc + ' missing' : '')}${tool('bk', 'rec', 'Back up')}${tool('rs', 'up', 'Restore a backup')}${tool('ex', 'out', 'Export')}</ul></div>${Store.status === 'synced' ? '' : `<p class="note" style="margin:14px 2px 0">${Store.status === 'full' ? 'Storage is full. Delete some photos to keep syncing.' : 'Saved on this device only. Back up now and then.'}</p>`}`;
  if (H.length) { vlStart(H, { wall: onWalls(), rarity: c => info(c).rl || '', setName: c => c.set === 'LOB' ? LOBSET.name : c.set ? setName(c) : '' }) }
  vch = valueChart($('vch'), valueHistory(A, iso()), { range: vrange, growth: (a, b, P) => growth(all(), a, b, iso(), P), onRange: k => { vrange = k; why(A) } }); why(A);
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

