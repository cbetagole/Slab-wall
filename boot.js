// app/ is one program kept in 4 files, so it is joined before it runs
(async () => {
  const text = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.text() });
  try {
    const json = u => fetch(u, { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const [pics, sales, pop, counts, live, psa, ...parts] = await Promise.all([json('pictures/pictures.json'), json('sales/sales.json'), json('pop/pop.json'), json('counts/counts.json'), json('live/live.json'), json('counts/sales.json'), text('app/1.js?v=3be626ae'), text('app/2.js?v=3be626ae'), text('app/3.js?v=3be626ae'), text('app/4.js?v=3be626ae')]);
    window.SALES = sales; window.POP = pop; window.COUNTS = counts; window.LIVE = live; window.PSASALES = psa;
    window.PICTURES = {}; for (const [id, h] of Object.entries(pics)) if (/^[a-z0-9]{10,80}$/.test(h)) window.PICTURES[id] = h;
    const s = document.createElement('script'); s.textContent = parts.join(''); document.body.append(s);
  } catch { document.getElementById('m').innerHTML = '<div class="empty"><h2>Slab Wall didn’t load</h2><p>Check your connection, then open it again.</p></div>' }
})();
