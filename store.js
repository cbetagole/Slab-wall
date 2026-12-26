// Cards live in the page's own database (synced across your devices) with a copy in this browser.
// Every change is written locally first and marked dirty until the database confirms it.
const COLS = ['cards', 'hunts', 'alerts', 'walls', 'sets', 'sales'], KEY = 'slabwall.v1';
const Store = (() => {
  let D = { cards: {}, hunts: {}, alerts: {}, walls: {}, sets: {}, sales: {} }, dirty = {}, db = null, status = 'local', ready = false, real = null, busy = false, changed = () => {};
  try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const c of COLS) Object.assign(D[c], j.D?.[c]); dirty = j.dirty || {} } catch {}
  const local = () => { try { localStorage.setItem(KEY, JSON.stringify({ D: real || D, dirty })) } catch {} };
  const clean = o => JSON.parse(JSON.stringify(o));
  async function flush() {
    if (!db || busy) return; busy = true;
    try {
      for (let k; k = Object.keys(dirty)[0];) {
        const [col, id] = k.split('/'), stamp = dirty[k], o = (real || D)[col][id], ref = db.collection(col).doc(id);
        if (o) await ref.set(clean(o)); else await ref.delete();
        if (dirty[k] === stamp) delete dirty[k]; local(); status = 'synced';
      }
    } catch (e) { status = e?.code === 'quota_exceeded' ? 'full' : 'local'; if (!/quota|denied|permission|granted|invalid/i.test(e?.code || '')) setTimeout(flush, 4000 + Math.random() * 3000) }
    busy = false; changed('status');
  }
  const answered = () => { if (!ready) { ready = true; changed('ready') } };
  async function connect() {
    setTimeout(answered, 25000); if (!window.claude?.use) return answered(); try { db = await claude.use('db') } catch (e) { answered(); throw e } if (!db) return answered();
    for (const col of COLS) db.collection(col).limit(1000).onSnapshot(s => {
      if (s.metadata.fromCache) return; const t = (real || D)[col], next = {};
      // an empty answer while this device holds several is more likely a fault than a clear-out: put ours back
      if (col === 'cards') setTimeout(answered); if (!s.docs.length && Object.keys(t).length > (col === 'walls' ? 0 : 1)) { for (const id of Object.keys(t)) dirty[col + '/' + id] ||= Date.now(); local(); return flush() }
      for (const d of s.docs) next[d.id] = { ...clean(d.data()), id: d.id };
      for (const k of Object.keys(dirty)) { const [c, id] = k.split('/'); if (c === col) { if (t[id]) next[id] = t[id]; else delete next[id] } }
      if (JSON.stringify(next) !== JSON.stringify(t)) { (real || D)[col] = next; local(); if (!real) changed(col) }
      if (status === 'local') { status = 'synced'; changed('status') } flush();
    }, () => { status = 'local'; answered(); changed('status') });
  }
  return {
    get D() { return D }, get status() { return status }, get ready() { return ready }, get demo() { return !!real }, connect,
    onChange(f) { changed = f },
    list: col => Object.values(D[col] || {}),
    put(col, o) { D[col][o.id] = o; if (!real) { dirty[col + '/' + o.id] = Date.now() + Math.random(); local(); flush() } return o },
    del(col, id) { delete D[col][id]; if (!real) { dirty[col + '/' + id] = Date.now() + Math.random(); local(); flush() } },
    startDemo(d) { real = D; D = d }, endDemo() { if (real) { D = real; real = null } }
  };
})();
