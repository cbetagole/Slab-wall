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
mcpReady(); cap.dl = { async save({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'text/csv' })), l = document.createElement('a'); l.href = u; l.download = filename; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4) } };
})();

