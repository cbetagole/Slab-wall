  const next = L.find(([, i]) => i > turnAt); if (next) { turnAt = next[1]; const then = L.find(([, i]) => i > turnAt); if (then) then[0].style.willChange = 'transform'; return swivel(next[0]) }
  turnAt = -1; restUntil = now + 5600; const far = innerWidth + innerHeight * .45; for (const [el, , r] of L) { el.style.willChange = el === L[0][0] ? 'transform' : ''; shine(el, 1700 + (r.left + Math.max(0, r.top) * .45) / far * 1400, 1100) }
}, 2500);
Store.onChange(col => { if (dlg.open || !$('show').hidden || document.activeElement?.matches?.('input,textarea') || $('ghost') || document.querySelector('.tabs .lift')) { vlLive(); dlg.addEventListener('close', render, { once: true }); return } if (col !== 'status' || prefs.v === 'value') render(); });
render(); Store.connect();
mcpReady(); cap.dl = { async save({ filename, data }) { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'text/csv' })), l = document.createElement('a'); l.href = u; l.download = filename; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4) } };
})();

