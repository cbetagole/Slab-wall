// The Value tab: value over time, the graph, and finding cards in the list. Needs cards.js.
const VAL = (() => {
// ---------- history: one point per day that something happened ----------
// known: from the first day market prices cover at least 90% of what was paid. c: held cards still counted at cost.
function valueHistory(cards, today) {
  const D = new Map([[today, {}]]), put = (d, t, id, amt) => { if (!d) return; const e = D.get(d) || D.set(d, {}).get(d); (e[t] ||= { t, ids: [], amt: 0 }).ids.push(id); e[t].amt += amt }, L = cards.map(c => laid(c, today)).filter(Boolean);
  for (const h of L) { put(h.in, 'add', h.id, h.k / 100); if (h.c.sold) put(h.out, 'sold', h.id, n0(h.c.sold.price)); for (const x of h.vals) if (x.d >= h.in && x.d < h.out) put(x.d, 'check', h.id, 0) }
  let known = false;
  return [...D.keys()].sort().map(d => { let v = 0, k = 0, n = 0, c0 = 0, pk = 0, g = 0, gk = 0, free = 0; for (const h of L) { if (!holds(h, d)) continue; const x = valOn(h, d); n++; k += h.k; if (x == null) { v += h.k; c0++ } else { v += x; pk += h.k; if (h.k) { g += x - h.k; gk += h.k } else free++ } } known ||= n > c0 && pk >= k * .9; let est = false; if (!known) { v = g = gk = free = 0; for (const h of L) { if (!holds(h, d)) continue; const x = h.vals[0]?.v; if (x == null) { v += h.k; continue } est = true; v += x; if (h.k) { g += x - h.k; gk += h.k } else free++ } } return { est, d, v: v / 100, k: k / 100, n, known, c: c0, g: g / 100, gk: gk / 100, free, events: Object.values(D.get(d)) } });
}
// ---------- the chart ----------
// opt.index names an index instead of dollars: points are {d, v} and the header shows the level and its change.
// valueChart(host, points, {range, onRange, onScrub, ranges, index}) -> {set(points), range(key), destroy()}
function valueChart(host, P, opt = {}) {
  const DAY = 864e5, NS = 'http://www.w3.org/2000/svg', calm = matchMedia('(prefers-reduced-motion:reduce)'), uid = 'vc' + Math.random().toString(36).slice(2, 7);
  const at = d => Date.parse(d + 'T12:00'), usd = v => '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 }), day = d => new Date(at(d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), cards = n => n + (n === 1 ? ' card' : ' cards');
  const short = v => opt.index ? String(Math.round(v)) : v >= 1000 ? '$' + +(v / 1000).toFixed(1) + 'k' : '$' + Math.round(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const RANGES = opt.ranges || [['1M', 1], ['3M', 3], ['6M', 6], ['1Y', 12], ['All', 0]];
  host.innerHTML = `<div class="vc"><div class="vc-h"><div class="vc-l"><span></span><span></span></div><div class="vc-b"></div><div class="vc-r"></div><div class="vc-n"></div></div><svg tabindex="0" role="slider" aria-label="${opt.index ? opt.index + ' over time' : 'Collection value over time'}" aria-describedby="${uid}d"></svg><p class="vc-sr" id="${uid}d"></p><div class="vc-c" role="group" aria-label="Time range"></div></div>`;
  const q = s => host.querySelector(s), svg = q('svg'), chips = q('.vc-c'), [lab, held] = q('.vc-l').children;
  let T = [], rng = opt.range || 'All', cur = null, goal = null, hi = -1, raf = 0, W = 0, geo = null, linger = 0;
  let L = 38, R = 52; const H = 264, top = 14, base = 232;
  // ---- scales
  const start = m => { if (!m) return T[0]; const d = new Date(T.at(-1)); const w = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - m); d.setDate(Math.min(w, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return Math.max(T[0], +d) };
  const nice = m => { const e = 10 ** Math.floor(Math.log10(m)), f = m / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e };
  function aim() {
    let a = start((RANGES.find(r => r[0] === rng) || ['All', 0])[1]), b = T.at(-1); if (b - a < DAY) { a -= 3 * DAY; b += 3 * DAY } // a single day sits in the middle
    let from = T.findIndex(t => t >= a); if (from > 0 && T[from] > a) from--; const S = P.slice(from), ys = S.map(p => p.v); let hiV = Math.max(1, ...ys), lo = Math.min(...ys);
    const flat = rng === 'All' || S.length < 2 || lo < hiV * .55; if (flat) lo = 0; else { const pad = Math.max((hiV - lo) * .15, hiV * .04); lo -= pad; hiV += pad * .4 }
    const st = nice((hiV - lo) / 4), y0 = Math.floor(lo / st + 1e-9) * st, y1 = Math.ceil(hiV / st - 1e-9) * st;
    L = 1; R = Math.max(44, 12 + 7.4 * short(P.at(-1).v).length);
    return { a, b, y0, y1, st };
  }
  // ---- real calendar ticks, spaced to fit
  function ticks(a, b) {
    const need = 46, px = t => (W - L - R) * t / (b - a), out = [], days = (b - a) / DAY;
    if (px(30 * DAY) < need || days > 75) { const step = [1, 2, 3, 6, 12].find(s => px(s * 30 * DAY) >= need) || 24, d = new Date(a); d.setHours(12, 0, 0, 0); d.setDate(1); while (+d <= b) { if (+d >= a && (d.getFullYear() * 12 + d.getMonth()) % step === 0) out.push([+d, d.getMonth() ? d.toLocaleDateString('en-US', { month: 'short' }) : String(d.getFullYear())]); d.setMonth(d.getMonth() + 1) } if (out.length > 1) return out; out.length = 0 }
    const s = [1, 2, 3, 7, 14, 28, 56].find(s => px(s * DAY) >= need + 14) || 90, end = T.at(-1); for (let i = 0; ; i++) { const d = new Date(end); d.setDate(d.getDate() - i * s); if (+d < a) break; out.push([+d, d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })]) } return out;
  }
  // ---- draw one frame of view c
  function draw() {
    if (!cur || !W) return; const c = cur, g = goal, X = t => L + (W - L - R) * (t - c.a) / (c.b - c.a), Y = v => base - (base - top) * (v - c.y0) / (c.y1 - c.y0), f = v => v.toFixed(1), E = P.length - 1, e = P[E], xr = W - R, inside = x => x >= L - .5 && x <= xr + .5;
    geo = { X }; const ax = []; let o = `<defs><linearGradient id="${uid}v" x1="0" y1="${top}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse"><stop stop-color="#f1f0ed" stop-opacity=".16"/><stop offset="1" stop-color="#f1f0ed" stop-opacity="0"/></linearGradient><clipPath id="${uid}c"><rect x="${L}" y="0" width="${W - L - R}" height="${H}"/></clipPath></defs>`;
    for (let v = g.y0; v <= g.y1 + g.st / 2; v += g.st) { const y = Y(v); if (y > top - 8 && y < base + 2) o += `<path d="M${L} ${f(y)}H${xr}" stroke="#fff" stroke-opacity="${v === g.y0 ? .16 : .07}"/>`, ax.push([y, short(v)]) }
    // worth: only where prices exist. Jumps on the day cards came or went, straight between price checks.
    const runs = [P.map((p, i) => i)]; // cards with no price yet count at cost
    const F = runs[0]?.[0] ?? -1, real = P.findIndex(p => p.known), vPath = r => r.map((i, j) => !j ? `M${f(X(T[i]))} ${f(Y(P[i].v))}` : !opt.index && ((P[i].events || []).some(x => x.t !== 'check') || !(P[i].events || []).length) ? `H${f(X(T[i]))}V${f(Y(P[i].v))}` : `L${f(X(T[i]))} ${f(Y(P[i].v))}`).join('');
    const long = runs.filter(r => X(T[r.at(-1)]) - X(T[r[0]]) >= 16); // a run too short to read as a line is shown by its dot
    const gap = g.y0 > 0 ? '' : long.map(r => `<path d="${vPath(r)}V${base}H${f(X(T[r[0]]))}Z" fill="url(#${uid}v)"/>`).join('');
    o += `<g clip-path="url(#${uid}c)">${gap}${long.map(r => { const n = real < 0 ? E : real, A = r.filter(i => i <= n && i < E || i === n), B = real < 0 ? [] : r.filter(i => i >= n); return (A.length > 1 ? `<path d="${vPath(A)}" fill="none" stroke="#f1f0ed" stroke-opacity=".62" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '') + (B.length > 1 ? `<path d="${vPath(B)}" fill="none" stroke="#f1f0ed" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/>` : '') }).join('')}</g>`;
    // days cards came (dot) or went (ring), on the paid line
    P.forEach((p, i) => { const x = X(T[i]); if (!inside(x) || i === E) return; const sold = (p.events || []).some(z => z.t === 'sold'); if (sold) o += `<circle cx="${f(x)}" cy="${f(Y(p.v))}" r="3.5" fill="var(--vc-bg,#101112)" stroke="#f1f0ed" stroke-width="1.5"/>`; });
    const used = []; for (const [t, s] of ticks(g.a, g.b).reverse()) { const x = X(t), w = s.length * 3.3, q = clamp(x, L + w - 4, W - w); if (x < L - 1 || x > xr + 1 || used.some(([u, z]) => Math.abs(u - q) < w + z + 8)) continue; used.push([q, w]); o += `<text x="${f(q)}" y="${H - 6}" text-anchor="middle">${s}</text>` }
    // the right edge: where things stand
    const xe = X(T[E]), dim = hi >= 0 && hi !== E ? .45 : 1; if (inside(xe)) {
      const yv = Y(e.v), lv = Math.min(yv, base - 2); for (const [y, s] of ax) if (Math.abs(y - lv) > 15) o += `<text x="${f(xr + 9)}" y="${f(y + 4)}" opacity=".7">${s}</text>`;
      o += `<circle cx="${f(xe)}" cy="${f(yv)}" r="5" fill="#f1f0ed" stroke="var(--vc-bg,#101112)" stroke-width="2"/><text x="${f(xe + 9)}" y="${f(lv + 4)}" style="fill:#f1f0ed;font-weight:600" opacity="${dim}">${short(e.v)}</text>`;
    }
    if (hi >= 0) { const p = P[hi], x = f(X(T[hi])); o += `<path d="M${x} ${top - 6}V${base}" stroke="#fff" stroke-opacity=".38"/>${`<circle cx="${x}" cy="${f(Y(p.v))}" r="5.5" fill="#f1f0ed" stroke="var(--vc-bg,#101112)" stroke-width="2"/>`}` }
    svg.innerHTML = o;
  }
  // ---- header
  const el = (t, c, s) => { const n = document.createElement(t); if (c) n.className = c; n.textContent = s; return n };
  function note(p, i, live) {
    const by = t => (p.events || []).find(e => e.t === t), a = by('add'), s = by('sold'), out = [], known = P.filter(x => x.known && (x.events || []).some(e => e.t === 'check'));
    if (!live) { if (a) out.push(`${cards(a.ids.length)} added${a.amt != null ? ' for ' + usd(a.amt) : ''}`); if (s) out.push(`${cards(s.ids.length)} sold${s.amt != null ? ' for ' + usd(s.amt) : ''}`); if (!out.length && by('check')) out.push('Prices checked'); if (p.est) { const f = P.find(x => x.known); out.push(f ? 'at ' + new Date(at(f.d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' prices' : 'at later prices') } }
    if (!out.length && live && known.length) out.push('Prices checked ' + day(known.at(-1).d)); if (live && p.known && p.c) out.push(p.c + ' at cost'); if (live && p.known && p.free) out.push(p.free + ' with no cost, left out of the gain'); return out.join(', ');
  }
  // an index: how far it has moved since the left edge of the graph
  const PAST = { '1M': 'past month', '3M': 'past 3 months', '6M': 'past 6 months', '1Y': 'past year', '2Y': 'past 2 years', '5Y': 'past 5 years' };
  function level(t) { const j = T.findIndex(x => x >= t); return j < 1 ? P[0].v : P[j - 1].v + (P[j].v - P[j - 1].v) * (t - T[j - 1]) / (T[j] - T[j - 1]) }
  function sayIndex() {
    const live = hi < 0, i = live ? P.length - 1 : hi, p = P[i], a = start((RANGES.find(r => r[0] === rng) || ['All', 0])[1]), k = Math.round((p.v / level(a) - 1) * 100), r = q('.vc-r'), s = new Date(a).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    lab.textContent = opt.index + (live ? '' : ', ' + day(p.d)); q('.vc-b').textContent = short(p.v); r.textContent = ''; const w = el('span', '', '');
    if (T[i] <= a) w.append(el('em', '', 'Start of this range')); else w.append(el('span', k < 0 ? 'dn' : k ? 'up' : '', (k < 0 ? '−' : k ? '+' : '') + Math.abs(k) + '%'), el('em', '', ' ' + (live && PAST[rng] || 'since ' + s))); r.append(w);
    svg.setAttribute('aria-valuemin', 0); svg.setAttribute('aria-valuemax', P.length - 1); svg.setAttribute('aria-valuenow', i); svg.setAttribute('aria-valuetext', `${day(p.d)}. ${opt.index} ${short(p.v)}. ${r.textContent}`); opt.onScrub?.(live ? null : p);
  }
  function say() {
    if (opt.index) return sayIndex();
    const live = hi < 0, i = live ? P.length - 1 : hi, p = P[i], val = p.known || p.est, f0 = from(), cut = val && f0 && opt.growth, w = cut ? opt.growth(f0, p.d, P) : { g: p.g, base: p.gk }, g = Math.abs(w.g) < .5 ? 0 : w.g, pc = Math.abs(g / (w.base || 1) * 100), sg = g < 0 ? '−' : g ? '+' : '', G = sg + usd(g) + ` (${sg}${!g ? 0 : pc >= 10 ? pc.toFixed(0) : pc.toFixed(1)}%)`;
    lab.textContent = (val ? 'Portfolio' : 'Spent') + (live ? '' : ', ' + day(p.d)); held.textContent = cards(p.n); const b = q('.vc-b'), r = q('.vc-r'); b.textContent = usd(val ? p.v : p.k); b.classList.toggle('k', !val); r.textContent = '';
    if (cut && p.d <= f0) r.append(el('em', '', 'Start of this range')); else if (cut) { const k = el('span', '', ''); k.append(el('span', g < 0 ? 'dn' : g ? 'up' : '', G), el('em', '', ' ' + (live ? { '1M': 'past month', '3M': 'past 3 months', '6M': 'past 6 months', '1Y': 'past year' }[rng] : 'since ' + new Date(at(f0)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })))); r.append(k) } else if (val) { const k = el('span', '', ''); k.append(el('em', '', 'Spent '), usd(p.k)); r.append(k); if (p.gk) r.append(el('span', g < 0 ? 'dn' : 'up', G)) } else r.append(el('em', '', p.c < p.n ? `${p.n - p.c} of ${p.n} cards priced so far` : live ? 'No market prices yet' : 'Before the first price check'));
    q('.vc-n').textContent = note(p, i, live);
    svg.setAttribute('aria-valuemin', 0); svg.setAttribute('aria-valuemax', P.length - 1); svg.setAttribute('aria-valuenow', i); svg.setAttribute('aria-valuetext', `${day(p.d)}. ${val ? `Portfolio ${usd(p.v)}, spent ${usd(p.k)}, ${g < 0 ? 'down' : 'up'} ${usd(g)}${cut ? ' in this range' : ''}` : `Spent ${usd(p.k)}, no market price yet`}. ${cards(p.n)} held. ${note(p, i, false)}`); opt.onScrub?.(live ? null : p);
  }
  const pick = i => { if (i === hi) return; hi = i; say(); if (!raf) draw() };
  // ---- move between ranges
  function go(animate) {
    goal = aim(); cancelAnimationFrame(raf); raf = 0; if (!animate || calm.matches || !cur) { cur = { ...goal }; return draw() }
    const s = cur, g = goal, t0 = performance.now(); const step = now => { const t = clamp((now - t0) / 480, 0, 1), z = 1 - (1 - t) ** 4, m = k => s[k] + (g[k] - s[k]) * z; cur = { a: m('a'), b: m('b'), y0: m('y0'), y1: m('y1') }; raf = t < 1 ? requestAnimationFrame(step) : 0; draw() }; raf = requestAnimationFrame(step);
  }
  function bar() { const span = T.at(-1) - T[0], L = RANGES.filter(r => !r[1] || span > r[1] * 30.5 * DAY); if (!L.some(r => r[0] === rng)) rng = 'All'; chips.hidden = L.length < 2; chips.innerHTML = L.map(([k]) => `<button type="button" data-r="${k}" aria-pressed="${k === rng}">${k}</button>`).join('') }
  function range(k) { rng = k; hi = -1; clearTimeout(linger); chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === k)); go(true); say(); opt.onRange?.(k, from()) }
  const from = () => rng === 'All' ? null : new Date(start((RANGES.find(r => r[0] === rng))[1])).toLocaleDateString('en-CA');
  chips.onclick = e => { const b = e.target.closest('[data-r]'); if (b) range(b.dataset.r) };
  // ---- scrub. pan-y keeps the page scrolling; the browser sends pointercancel when it takes the gesture.
  const near = e => { const x = e.clientX - svg.getBoundingClientRect().left; let b = -1, m = 1e9; T.forEach((t, i) => { const X = geo.X(t), d = Math.abs(X - x); if (X >= L - 1 && X <= W - R + 1 && d <= m) { m = d; b = i } }); return b };
  let down = null, wait = 0; const clear = () => { clearTimeout(linger); clearTimeout(wait); down = null; pick(-1) };
  svg.onpointerdown = e => { clearTimeout(linger); down = { x: e.clientX, on: e.pointerType !== 'touch' }; if (down.on) return pick(near(e)); wait = setTimeout(() => { if (down) { down.on = true; pick(near(e)) } }, 110) };
  svg.onpointermove = e => { if (e.pointerType === 'mouse') { clearTimeout(linger); return pick(near(e)) } if (!down) return; if (!down.on && Math.abs(e.clientX - down.x) > 4) { down.on = true; clearTimeout(wait) } if (down.on) pick(near(e)) };
  svg.onpointerup = e => { if (e.pointerType === 'mouse') return; clearTimeout(wait); if (down && !down.on) pick(near(e)); down = null; linger = setTimeout(clear, 2500) };
  svg.onpointercancel = clear; svg.onpointerleave = e => { if (e.pointerType === 'mouse') clear() }; svg.onblur = clear;
  svg.onkeydown = e => { const E = P.length - 1, lo = Math.max(0, T.findIndex(t => t >= goal.a)), i = hi < 0 ? E : hi, n = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, PageDown: i - 5, PageUp: i + 5, Home: lo, End: E }[e.key]; if (e.key === 'Escape') return clear(); if (n == null) return; e.preventDefault(); pick(clamp(n, lo, E)) };
  function set(N) { P = N; T = P.map(p => at(p.d)); hi = -1; bar(); const e = P.at(-1), f = P.find(p => p.known); q('.vc-sr').textContent = opt.index ? `From ${day(P[0].d)} to ${day(e.d)} the ${opt.index} went from ${short(P[0].v)} to ${short(e.v)}. Use the arrow keys to move through it.` : `From ${day(P[0].d)} to ${day(e.d)} the amount spent went from ${usd(P[0].k)} to ${usd(e.k)}. ${f ? `Market prices start ${day(f.d)}; the collection is now worth ${usd(e.v)}.` : 'There are no market prices yet.'} Use the arrow keys to move through the days.`; say(); if (W) go(false) }
  const ro = new ResizeObserver(() => { const w = svg.clientWidth; if (!w || w === W) return; W = w; go(false) }); set(P); ro.observe(svg);
  return { set, range, from, key: () => rng, destroy() { ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(linger); clearTimeout(wait); host.textContent = '' } };
}
// ---------- why value changed ----------
const cents = v => Math.round(n0(v) * 100), isDay = d => /^\d{4}-\d\d-\d\d$/.test(d || '');
// One card on the timeline: held from `in` (a card with no date: always) until `out`. Dates after today count as today, so the last point matches the headline.
// A sale with no usable date, or one dated before the purchase, can't be placed, so that card is left out (null).
function laid(c, today) {
  const cap = d => today && d > today ? today : d, a = isDay(c.date) ? cap(c.date) : '', out = c.sold ? (isDay(c.sold.date) ? cap(c.sold.date) : null) : '~'; if (out === null || out < a) return null;
  return { c, id: c.id, in: a, out, k: cents(cost(c)), vals: (c.vals || []).filter(x => x && isDay(x.d) && x.v != null && x.v !== '' && isFinite(x.v)).map(x => ({ d: cap(x.d), v: cents(x.v) })).sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : 0) };
}
const holds = (h, d) => d != null && h.in <= d && h.out > d;
// Why value changed between the close of two days (from null: from nothing). total = price + added + sold.
// added: what new cards cost. sold: minus the last value of cards that left. price: the rest, made of
//   moved (one check to a later check) and first (cost to first check: gain since purchase, not a move in this window).
// kept: profit on the sales in the window, for its own line; it is not part of total.
function explain(cards, from, to, today = to) {
  let start = 0, end = 0, added = 0, sold = 0, moved = 0, first = 0, kept = 0; const ids = { added: [], sold: [], moved: [], first: [] };
  for (const c of cards) {
    const h = laid(c, today); if (!h || to == null || h.in > to || from != null && (h.out <= from || from > to)) continue;
    const a = holds(h, from), b = holds(h, to), v0 = a ? valOn(h, from) : null, L = h.vals.filter(x => b ? x.d <= to : x.d < h.out), v1 = L.length ? L.at(-1).v : null;
    if (a) start += v0 ?? h.k; else { added += h.k; ids.added.push(h.id) }
    if (b) end += v1 ?? h.k; else { sold -= v1 ?? h.k; kept += cents(profit(c)); ids.sold.push(h.id) }
    if (v1 == null) continue;
    let base = v0; if (base == null) { base = (L.filter(x => x.d <= (a ? from : h.in)).at(-1) || L.find(x => x.d > (a ? from : h.in))).v; if (base !== h.k) { first += base - h.k; ids.first.push(h.id) } }
    if (v1 !== base) { moved += v1 - base; ids.moved.push(h.id) }
  }
  return { start: start / 100, end: end / 100, total: (end - start) / 100, price: (moved + first) / 100, moved: moved / 100, first: first / 100, added: added / 100, sold: sold / 100, kept: kept / 100, ids };
}
// Growth between two days, leaving out money put in: cards you had start at their value that day, cards added since start at what they cost,
// and sold cards end at what they brought in after fees. P: points from valueHistory.
function growth(cards, from, to, today, P = valueHistory(cards, today)) {
  const L = cards.map(c => laid(c, today)).filter(h => h && h.in <= to && h.out > from), est = d => { const p = P.filter(x => x.d <= d).at(-1); return !p || !p.known }, val = (h, d, e) => valOn(h, d) ?? (e ? h.vals[0]?.v : null) ?? h.k, e0 = est(from), e1 = est(to); let g = 0, base = 0;
  for (const h of L) { const s = holds(h, from) ? val(h, from, e0) : h.k; if (!s) continue; base += s; g += (holds(h, to) ? val(h, to, e1) : h.k + cents(profit(h.c))) - s }
  return { g: g / 100, base: base / 100 };
}
// ---------- finding cards ----------
// state: {q: text, sort: key, group: bool, f: {facet: [option keys]}}. Options inside a facet widen, facets narrow.
const vlNew = o => ({ q: '', sort: 'worth', group: false, f: {}, ...o });
// ctx: {today: 'YYYY-MM-DD', wall: Set of card ids, dup: Set of card ids, setName: card -> text, rarity: card -> text}
const twinKey = c => norm(c.set || '') + '|' + (c.no ? '#' + nkey(c.no) : norm(c.name));
function dupIds(cards) { const n = {}; for (const c of cards) (n[twinKey(c)] ||= []).push(c.id); return new Set(Object.values(n).filter(a => a.length > 1).flat()) }
const priced = c => !!c.vals?.length;
const gainOf = c => priced(c) && cost(c) > 0 ? Math.round((worth(c) - cost(c)) * 100) / 100 : null; // null: nothing to compare yet
const PRICES = [[0, 100], [100, 150], [150, 200], [200, 500], [500, 1000], [1000, Infinity]];
const dl = v => '$' + v.toLocaleString('en-US'), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ageKey = (c, today) => { if (!priced(c)) return 'never'; const n = (Date.parse(today) - Date.parse(c.vals.at(-1).d)) / 864e5; return n <= 30 ? '30' : n <= 60 ? '60' : 'old' };
const byNum = (a, b) => (parseFloat(b) || -1) - (parseFloat(a) || -1) || (a < b ? -1 : 1), inOrder = L => (a, b) => L.indexOf(a) - L.indexOf(b);
// k: facet, sec: heading in the sheet, of: a card's option keys, t: option text, chip: text once it stands alone, sort: 'n' = most cards first
// which range a percentage falls in: '0' is under the first step, '1' from the first to the second, and so on
const NEVER = [60, 70, 80], TENS = [30, 40, 50], step = (v, S) => v == null ? [] : ['' + S.filter(s => v >= s).length], stepText = (k, S) => !+k ? `Under ${S[0]}%` : +k === S.length ? `${S.at(-1)}% and up` : `${S[k - 1]}% to ${S[k]}%`;
const FACETS = [
  { k: 'set', sec: 'Set', of: c => [c.set || ''], t: k => k || 'No set', sort: 'n' },
  { k: 'grade', sec: 'Grade', of: c => c.ghost ? [] : [c.co === 'Raw' ? 'Raw' : String(c.grade || '')], t: k => k === 'Raw' ? 'Raw' : k ? 'Grade ' + k : 'No grade', sort: byNum },
  { k: 'co', sec: 'Grader', of: c => c.ghost ? [] : [c.co || ''], t: k => k === 'Raw' ? 'Not graded' : k || 'No grader', sort: 'n' },
  { k: 'ed', sec: 'Edition', of: c => c.ghost ? [] : [c.ed || ''], t: k => k || 'Not set', chip: k => k === 'Other' ? 'Other edition' : k || 'No edition', sort: 'n' },
  { k: 'price', sec: 'Worth', of: c => { const v = worth(c); return ['' + PRICES.findIndex(([a, b]) => v >= a && v < b)] }, t: k => { const [a, b] = PRICES[k]; return !a ? 'Under ' + dl(b) : b === Infinity ? dl(a) + ' and up' : dl(a) + ' to ' + dl(b) }, sort: (a, b) => a - b },
  { k: 'never', sec: 'Never sold', of: (c, x) => step(x.never?.(c), NEVER), t: k => stepText(k, NEVER), chip: k => 'Never sold ' + stepText(k, NEVER).toLowerCase(), sort: (a, b) => a - b },
  { k: 'ten', sec: 'Graded PSA 10', of: (c, x) => step(x.ten?.(c), TENS), t: k => stepText(k, TENS), chip: k => 'PSA 10 ' + stepText(k, TENS).toLowerCase(), sort: (a, b) => a - b },
  { k: 'gain', sec: 'Gain or loss', of: c => { const g = gainOf(c); return [g == null ? 'none' : g > 0 ? 'up' : g < 0 ? 'down' : 'even'] }, t: k => ({ up: 'Gain', down: 'Loss', even: 'Even', none: 'Can’t tell yet' })[k], sort: inOrder(['up', 'down', 'even', 'none']) },
  { k: 'date', sec: 'Added', of: c => c.ghost ? [] : c.date ? [c.date.slice(0, 4), c.date.slice(0, 7)] : ['none'], t: k => k === 'none' ? 'No date' : k.length === 4 ? k : MON[k.slice(5) - 1] + ' ' + k.slice(0, 4), chip: k => k === 'none' ? 'No date' : 'Added ' + FACETS.find(F => F.k === 'date').t(k), sort: (a, b) => a === 'none' ? 1 : b === 'none' ? -1 : a < b ? 1 : -1 },
  { k: 'age', sec: 'Price checked', of: (c, x) => [ageKey(c, x.today)], t: k => ({ 30: 'Last 30 days', 60: '31 to 60 days ago', old: 'Over 60 days ago', never: 'Never' })[k], chip: k => ({ 30: 'Checked in last 30 days', 60: 'Checked 31 to 60 days ago', old: 'Checked over 60 days ago', never: 'Never checked' })[k], sort: inOrder(['30', '60', 'old', 'never']) }];
const facet = k => FACETS.find(F => F.k === k), chipText = (k, o) => (facet(k).chip || facet(k).t)(o);
// search: every word must start a word of the card. "85", "085" and "lob-085" all find LOB-085; "psa 10" finds the grade, a plain "10" doesn't.
const joinGrade = s => s.replace(/\b(psa|bgs|cgc|sgc|tag|ace) (\d)/g, '$1$2');
const hay = (c, x) => { const n = norm(c.name), no = String(c.no || ''); return ' ' + [n, nick(c.name), n.replace(/ /g, ''), norm(c.set || ''), norm(x.setName?.(c) || ''), norm(x.rarity?.(c) || ''), norm(no), no.replace(/^\D*0*/, ''), norm(c.set + no).replace(/ /g, ''), norm((c.set || '') + no.replace(/^\D*0*/, '')).replace(/ /g, ''), norm(c.set) + ' ' + no.replace(/^\D*0*/, ''), norm(c.co || ''), joinGrade(norm(c.co + ' ' + c.grade)), norm(c.ed || ''), c.cert || ''].join(' ') + ' ' };
const vlFind = (c, q, x) => { const w = joinGrade(norm(String(q).replace(/#/g, ' '))).split(' ').filter(Boolean); if (!w.length) return true; const h = hay(c, x); return w.every(t => h.includes(' ' + t)) };
const vlHas = (c, F, on, x) => { const k = F.of(c, x); return on.some(o => k.includes(o)) };
// the cards that pass; skip leaves one facet out, for the counts beside its options
const vlPass = (cards, st, x, skip) => { const A = FACETS.filter(F => F.k !== skip && st.f[F.k]?.length); return cards.filter(c => vlFind(c, st.q, x) && A.every(F => vlHas(c, F, st.f[F.k], x))) };
// what the sheet offers: [{sec, opts: [{k, o, t, n, on}]}]. n = cards you'd see with it. An option that fits none or all of the collection is left out.
function vlOptions(cards, st, x) {
  const out = [], N = cards.length;
  for (const F of FACETS) { if (x.only && !x.only.includes(F.k)) continue;
    const tot = {}, now = {}, on = st.f[F.k] || []; for (const c of cards) for (const o of F.of(c, x)) tot[o] = (tot[o] || 0) + 1; for (const c of vlPass(cards, st, x, F.k)) for (const o of F.of(c, x)) now[o] = (now[o] || 0) + 1;
    let L = [...new Set([...Object.keys(tot), ...on])].filter(o => on.includes(o) || tot[o] < N);
    if (F.k === 'date') { const yrs = new Set(Object.keys(tot).filter(o => o.length === 4 && o !== 'none')); if (yrs.size > 1) L = L.filter(o => o.length !== 7 || on.some(p => p.slice(0, 4) === o.slice(0, 4))) } // months open up under a chosen year
    L.sort(F.sort === 'n' ? (a, b) => (tot[b] || 0) - (tot[a] || 0) || (a < b ? -1 : 1) : F.sort); if (!L.length) continue;
    let S = out.find(s => s.sec === F.sec); if (!S) out.push(S = { sec: F.sec, opts: [] }); S.opts.push(...L.map(o => ({ k: F.k, o, t: F.t(o), n: now[o] || 0, on: on.includes(o) })));
  }
  return out;
}
function vlToggle(st, k, o) {
  let L = st.f[k] || []; const was = L.includes(o); L = was ? L.filter(p => p !== o) : [...L, o];
  if (k === 'date') { if (!was) L = L.filter(p => p === o || o.length === 7 ? p !== o.slice(0, 4) : p.slice(0, 4) !== o); else if (o.length === 7 && !L.some(p => p.slice(0, 4) === o.slice(0, 4))) L = [...L, o.slice(0, 4)] } // a month narrows its year; dropping the last month goes back to the year
  const f = { ...st.f }; if (L.length) f[k] = L; else delete f[k]; return { ...st, f };
}
const vlDrop = (st, k, o) => { const L = (st.f[k] || []).filter(p => p !== o), f = { ...st.f }; if (L.length) f[k] = L; else delete f[k]; return { ...st, f } };
const vlClear = st => ({ ...st, q: '', f: {} });
const vlChips = st => FACETS.flatMap(F => (st.f[F.k] || []).map(o => ({ k: F.k, o, t: chipText(F.k, o) })));
const vlSum = cards => { let v = 0, g = 0, k = 0, n = 0; for (const c of cards) { v += worth(c); const x = gainOf(c); if (x != null) { g += x; k += cost(c); n++ } } return { n: cards.length, worth: v, gain: g, pct: k ? g / k * 100 : null, compared: n } };
// rows: {key, cards, worth, gain, pct}. One card each, or one per set number when grouped.
function vlRows(cards, group) { const m = new Map(); for (const c of cards) { const k = group ? twinKey(c) : c.id; m.has(k) ? m.get(k).push(c) : m.set(k, [c]) } return [...m].map(([key, L]) => { const s = vlSum(L); return { key: L.length > 1 ? key : L[0].id, cards: L.sort((a, b) => worth(b) - worth(a)), worth: s.worth, gain: s.compared ? s.gain : null, pct: s.pct } }) }
const last = r => r.cards.reduce((a, c) => c.date > a ? c.date : a, ''), first = r => r.cards.reduce((a, c) => c.date && (!a || c.date < a) ? c.date : a, ''), paidOf = r => r.cards.reduce((a, c) => a + cost(c), 0);
const cat = (a, b) => (a.set || '~').localeCompare(b.set || '~') || String(a.no || '~').localeCompare(String(b.no || '~'), 'en', { numeric: true }) || a.name.localeCompare(b.name);
// [key, menu text, button text, value, direction]. Blanks always go last.
const SORTS = [['worth', 'Highest worth', 'Worth', r => r.worth, -1], ['low', 'Lowest worth', 'Lowest worth', r => r.worth, 1], ['gain', 'Biggest gain in dollars', 'Gain $', r => r.gain, -1], ['pct', 'Biggest gain in percent', 'Gain %', r => r.pct, -1], ['loss', 'Biggest loss in dollars', 'Loss $', r => r.gain, 1], ['new', 'Added most recently', 'Newest', r => last(r) || null, -1], ['old', 'Added longest ago', 'Oldest', r => first(r) || null, 1], ['paid', 'Most paid', 'Paid', r => paidOf(r) || null, -1], ['name', 'Name', 'Name', r => r.cards[0].name.toLowerCase(), 1], ['no', 'Set number', 'Set number', () => 0, 1]];
function vlSort(rows, key) { const [, , , f, d] = SORTS.find(s => s[0] === key) || SORTS[0]; return [...rows].sort((a, b) => { const x = f(a), y = f(b); return (x == null) - (y == null) || (x == null ? 0 : x < y ? -d : x > y ? d : 0) || cat(a.cards[0], b.cards[0]) || (a.key < b.key ? -1 : 1) }) }
// While searching: the exact set number first, then cards whose name has the words, then everything else that matched
const vlNear = (c, q) => { const t = norm(q).replace(/ /g, ''), no = String(c.no || '').replace(/^\D*0*/, '').toLowerCase(), s = norm(c.set || '').replace(/ /g, ''); if (no && [no, s + no].includes(t.replace(/^([a-z]*)0+(?=\d)/, '$1'))) return 0; const n = ' ' + norm(c.name); return norm(q).split(' ').every(w => n.includes(' ' + w)) || n.replace(/ /g, '').startsWith(t) ? 1 : 2 };
const vlView = (cards, st, x) => { const L = vlPass(cards, st, x), R = vlSort(vlRows(L, st.group), st.sort), q = st.q.trim(); return { cards: L, sum: vlSum(L), rows: q ? R.map((r, i) => [vlNear(r.cards[0], q), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(y => y[2]) : R } };
// nothing matches: which single thing, if dropped, brings cards back? Most useful first.
function vlLoosen(cards, st, x) { const T = Object.keys(st.f).map(k => { const f = { ...st.f }; delete f[k]; return { t: st.f[k].map(o => chipText(k, o)).join(' or '), st: { ...st, f } } }); if (st.q.trim()) T.unshift({ t: `“${st.q.trim()}”`, st: { ...st, q: '' } }); return T.length < 2 ? [] : T.map(y => ({ ...y, n: vlPass(cards, y.st, x).length })).filter(y => y.n).sort((a, b) => a.n - b.n).slice(0, 3) }

return { vlNew, twinKey, dupIds, priced, gainOf, PRICES, FACETS, facet, chipText, vlPass, vlOptions, vlToggle, vlDrop, vlClear, vlChips, vlSum, vlRows, vlSort, vlView, vlLoosen, SORTS, last, first, paidOf, valueHistory, valueChart, explain, growth };
})();
if (typeof module !== 'undefined') module.exports.VAL = VAL;
