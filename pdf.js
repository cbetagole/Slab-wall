'use strict';
// Builds the insurance record as a PDF: plain text, card photos, page numbers. No library.
// rows: [{name, line, cert, bought, paid, value, photo: {bytes, w, h} | null}]
function makePdf({ title, owner, made, summary, rows, foot }, measure) {
  const W = 612, H = 792, L = 48, R = W - 48, enc = s => { let o = ''; for (const ch of String(s ?? '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-').normalize('NFC')) { const k = ch.codePointAt(0); o += k >= 32 && k < 127 || k >= 160 && k < 256 ? ch : k < 32 ? ' ' : '?' } return o };
  const wide = (s, z, b) => measure ? measure(enc(s), z, b) : enc(s).length * z * .5, cut = (s, z, b, max) => { s = enc(s); if (wide(s, z, b) <= max) return s; while (s.length > 1 && wide(s + '...', z, b) > max) s = s.slice(0, -1); return s.trimEnd() + '...' };
  const pages = [], pics = []; let P, y; const text = (s, x, yy, z, b, g = 0, right) => { s = enc(s); if (right) x -= wide(s, z, b); P.ops.push(`BT ${g} g /${b ? 'F2' : 'F1'} ${z} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td (${s.replace(/[\\()]/g, '\\$&')}) Tj ET`) }, line = yy => P.ops.push(`.82 G .6 w ${L} ${yy} m ${R} ${yy} l S`);
  const page = () => { P = { ops: [], pics: new Set() }; pages.push(P); y = H - 54 };
  page(); text(title, L, y - 8, 21, true); y -= 32; if (owner) { text('Owner: ' + owner, L, y, 11); y -= 16 } text('Made ' + made, L, y, 11, false, .35); y -= 24; for (const [k, v] of summary) { text(k, L, y, 11, false, .35); text(v, L + 190, y, 11, true); y -= 17 } y -= 6; line(y); y -= 4;
  for (const r of rows) {
    if (y - 84 < 58) page(); const top = y;
    if (r.photo) { let i = pics.indexOf(r.photo); if (i < 0) i = pics.push(r.photo) - 1; P.pics.add(i); const k = Math.min(48 / r.photo.w, 70 / r.photo.h), w = r.photo.w * k, h = r.photo.h * k; P.ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${(L + (48 - w) / 2).toFixed(2)} ${(top - 7 - 35 - h / 2).toFixed(2)} cm /I${i} Do Q`) }
    else { P.ops.push(`.8 G .6 w ${L} ${top - 77} 48 70 re S`); text('No photo', L + 5.5, top - 45, 8.5, false, .5) }
    const x = L + 62, m = R - x - 120; text(cut(r.name, 12.5, true, m), x, top - 21, 12.5, true); text(cut(r.line, 10.5, false, m), x, top - 36, 10.5, false, .2); text(cut(r.cert, 10.5, !!r.hasCert, m), x, top - 51, 10.5, !!r.hasCert, r.hasCert ? 0 : .45); text(cut(r.bought, 10, false, m), x, top - 66, 10, false, .4);
    if (r.value) text(r.value, R, top - 21, 12.5, true, 0, true); if (r.when) text(r.when, R, top - 36, 9, false, .4, true);
    y = top - 84; line(y);
  }
  if (y - 60 < 58) page(); y -= 18; for (const f of foot) { text(f, L, y, 9.5, false, .35); y -= 13 }
  pages.forEach((p, i) => { P = p; text(`Page ${i + 1} of ${pages.length}`, R, 34, 9, false, .4, true); text(title, L, 34, 9, false, .4) });
  const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255), out = [], at = []; let n = 0; const put = b => { if (typeof b === 'string') b = bytes(b); out.push(b); n += b.length }, obj = (id, a, body, z) => { at[id] = n; put(`${id} 0 obj\n${a}`); if (body) { put('\nstream\n'); put(body); put('\nendstream') } put('\nendobj\n') };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); const PI = 5, IM = PI + pages.length * 2, last = IM + pics.length - 1;
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => PI + i * 2 + ' 0 R').join(' ')}] >>`); obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  pages.forEach((p, i) => { const s = bytes(p.ops.join('\n')); obj(PI + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${p.pics.size ? ` /XObject << ${[...p.pics].map(k => `/I${k} ${IM + k} 0 R`).join(' ')} >>` : ''} >> /Contents ${PI + i * 2 + 1} 0 R >>`); obj(PI + i * 2 + 1, `<< /Length ${s.length} >>`, s) });
  pics.forEach((p, k) => obj(IM + k, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>`, p.bytes));
  const x = n; put(`xref\n0 ${last + 1}\n0000000000 65535 f \n` + Array.from({ length: last }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${last + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  const all = new Uint8Array(n); let o = 0; for (const b of out) { all.set(b, o); o += b.length } return all;
}
if (typeof module !== 'undefined') module.exports = { makePdf };
