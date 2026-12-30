/* Lettura e scrittura di fogli Excel (.xlsx) e CSV, senza librerie: solo testo e numeri, che è quanto serve per i seriali. */
window.FOGLI = (() => {
  'use strict';
  const MAX = 120e6, T = new TextDecoder(), E = new TextEncoder();
  /* ---------- lettura ---------- */
  async function zip(buf) {
    const d = new DataView(buf), u = new Uint8Array(buf); let f = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 65558); i--) if (d.getUint32(i, true) === 0x06054b50) { f = i; break; }
    if (f < 0) throw new Error($T('Il file non è un foglio Excel .xlsx valido.'));
    const voci = new Map(); let p = d.getUint32(f + 16, true);
    for (let n = d.getUint16(f + 10, true); n--;) {
      if (d.getUint32(p, true) !== 0x02014b50) throw new Error($T('Il file Excel è danneggiato.'));
      const nl = d.getUint16(p + 28, true); voci.set(T.decode(u.subarray(p + 46, p + 46 + nl)), { m: d.getUint16(p + 10, true), c: d.getUint32(p + 20, true), o: d.getUint32(p + 42, true) });
      p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    }
    let letti = 0;
    return { nomi: [...voci.keys()], async leggi(n) {
      const v = voci.get(n); if (!v) return null;
      const i = v.o + 30 + d.getUint16(v.o + 26, true) + d.getUint16(v.o + 28, true), b = u.subarray(i, i + v.c);
      if (v.m === 0) return T.decode(b); if (v.m !== 8) throw new Error($T('Il file Excel usa una compressione non gestita.'));
      const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), t = new TextDecoder(); let s = '';
      for (;;) { const { done, value } = await r.read(); if (done) return s + t.decode(); letti += value.length; if (letti > MAX) throw new Error($T('Il file è troppo grande.')); s += t.decode(value, { stream: true }); }
    } };
  }
  const xml = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error($T('Il file Excel è danneggiato.')); return d; };
  const figli = (n, t) => [...n.getElementsByTagNameNS('*', t)], testi = n => figli(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const col = r => { let n = 0; for (const c of r) { const k = c.charCodeAt(0); if (k < 65 || k > 90) break; n = n * 26 + k - 64; } return n - 1; };
  /* i numeri oltre 15 cifre Excel li arrotonda: non si possono usare come seriali e vanno segnalati */
  function numero(v) { const n = Number(v); if (!Number.isFinite(n)) return v; if (Number.isInteger(n) && Math.abs(n) >= 1e15) return { arrotondato: true }; return Number.isInteger(n) ? String(n) : v; }
  async function xlsx(buf) {
    const z = await zip(buf), wb = xml(await z.leggi('xl/workbook.xml') || ''), rel = xml(await z.leggi('xl/_rels/workbook.xml.rels') || '');
    const dove = new Map(figli(rel, 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
    const ss = await z.leggi('xl/sharedStrings.xml'), com = ss ? figli(xml(ss), 'si').map(testi) : [], fogli = [];
    for (const s of figli(wb, 'sheet')) {
      const t = dove.get(s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')); if (!t) continue;
      const x = await z.leggi(t.startsWith('/') ? t.slice(1) : 'xl/' + t); if (!x) continue; const righe = [];
      for (const r of figli(xml(x), 'row')) {
        const riga = []; let k = -1;
        for (const c of figli(r, 'c')) {
          k = c.getAttribute('r') ? col(c.getAttribute('r')) : k + 1; if (k > 300) continue;
          const ty = c.getAttribute('t'), v = figli(c, 'v')[0], y = v ? v.textContent : '';
          riga[k] = ty === 's' ? com[+y] || '' : ty === 'inlineStr' ? testi(c) : ty === 'str' || ty === 'e' || ty === 'b' ? y : y === '' ? '' : numero(y);
        }
        righe[(+r.getAttribute('r') || righe.length + 1) - 1] = Array.from(riga, x => x === undefined ? '' : x); if (righe.length > 200000) throw new Error($T('Il foglio ha troppe righe.'));
      }
      fogli.push({ nome: s.getAttribute('name'), righe: Array.from(righe, x => x || []) });
    }
    return fogli;
  }
  function csv(t) {
    t = t.replace(/^\uFEFF/, ''); const riga1 = t.split(/\r?\n/, 1)[0], sep = [';', '\t', ','].map(s => [riga1.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
    const out = []; let r = [], c = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
      else if (x === '"' && c === '') q = true; else if (x === sep) { r.push(c); c = ''; } else if (x === '\n') { r.push(c.replace(/\r$/, '')); out.push(r); r = []; c = ''; } else c += x;
    }
    if (c || r.length) { r.push(c.replace(/\r$/, '')); out.push(r); }
    // 9,99E+13: un CSV salvato da Excel con i seriali come numeri
    return [{ nome: 'CSV', righe: out.map(r => r.map(x => /^\d[.,]\d+E\+?\d+$/i.test(x.trim()) ? { arrotondato: true } : x)) }];
  }
  async function leggi(file) {
    if (file.size > 30e6) throw new Error($T('Il file supera 30 MB.'));
    if (/\.xls$/i.test(file.name)) throw new Error($T('Il formato .xls è troppo vecchio: apri il file in Excel e salvalo come .xlsx.'));
    if (/\.xlsx$/i.test(file.name)) return xlsx(await file.arrayBuffer());
    if (/\.(csv|txt)$/i.test(file.name)) { const b = await file.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); } return csv(t); }
    throw new Error($T('Serve un file Excel (.xlsx) o CSV.'));
  }
  /* ---------- scrittura: un foglio, tutte le celle come testo ---------- */
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 8; k--;) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
  function comprimi(file) {
    const parti = [], indice = []; let o = 0;
    for (const [n, s] of file) {
      const nb = E.encode(n), b = E.encode(s), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), k = crc(b);
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 33, true); h.setUint32(14, k, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, nb.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 33, true); c.setUint32(16, k, true); c.setUint32(20, b.length, true); c.setUint32(24, b.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, o, true);
      parti.push(h, nb, b); indice.push(c, nb); o += 30 + nb.length + b.length;
    }
    const f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, file.length, true); f.setUint16(10, file.length, true); f.setUint32(12, indice.reduce((a, x) => a + x.byteLength, 0), true); f.setUint32(16, o, true);
    return new Blob([...parti, ...indice, f], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const lettera = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const pulito = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function scrivi(nome, righe, larghezze) {
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/', S = M + 'spreadsheetml/2006/main', R = M + 'officeDocument/2006/relationships', P = M + 'package/2006/';
    // stile 1 = testo (formato 49 "@"), 2 = intestazione
    return comprimi([
      ['[Content_Types].xml', H + `<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ['_rels/.rels', H + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', H + `<workbook xmlns="${S}" xmlns:r="${R}"><sheets><sheet name="${pulito(nome)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', H + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', H + `<styleSheet xmlns="${S}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="49" applyNumberFormat="1"/><xf numFmtId="49" fontId="1" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ['xl/worksheets/sheet1.xml', H + `<worksheet xmlns="${S}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${larghezze.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1" style="1"/>`).join('')}</cols><sheetData>${righe.map((r, i) => `<row r="${i + 1}">${r.map((x, k) => `<c r="${lettera(k)}${i + 1}" s="${i ? 1 : 2}"${x === '' ? '/>' : ` t="inlineStr"><is><t xml:space="preserve">${pulito(x)}</t></is></c>`}`).join('')}</row>`).join('')}</sheetData></worksheet>`]
    ]);
  }
  return { leggi, scrivi };
})();
