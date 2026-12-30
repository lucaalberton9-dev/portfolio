/* Lettura del layout as built in PDF: riconosce i moduli disegnati, li raggruppa in tavoli e file, e legge dai testi (layout e SUF) i dati del modulo.
   Tutto avviene nel browser: il PDF non viene caricato da nessuna parte. */
window.LAYOUT = (() => {
  'use strict';
  const G = Math.PI / 180, mediana = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
  const chiaro = t => Object.assign(new Error(t), { chiaro: t });

  /* ---------- PDF: segmenti e quadrilateri di una pagina, come si vedono aprendo il file ---------- */
  async function apri(file) {
    if (!window.pdfjsLib) { await loadScript('../lib/pdf.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = '../lib/pdf-worker.js'; }
    try { return await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; }
    catch (e) { throw chiaro(e && e.name === 'PasswordException' ? $T('Il PDF è protetto da password: salvane una copia senza protezione.') : $T('Non riesco ad aprire il file: serve un PDF.')); }
  }
  const per = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  async function disegni(pag) {
    const O = pdfjsLib.OPS, l = await pag.getOperatorList(), vp = pag.getViewport({ scale: 1 }), seg = [], quad = []; let M = vp.transform, img = 0, resto = []; const pila = [];
    const via = pts => { // una linea spezzata: quadrilatero se si chiude su quattro angoli, altrimenti segmenti
      const p = []; for (const q of pts) { const u = p[p.length - 1]; if (!u || Math.hypot(q[0] - u[0], q[1] - u[1]) > .02) p.push(q); }
      if (p.length > 2 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .06) {
        p.pop(); const a = p.filter((q, i) => { const x = p[(i + p.length - 1) % p.length], y = p[(i + 1) % p.length], ux = q[0] - x[0], uy = q[1] - x[1], vx = y[0] - q[0], vy = y[1] - q[1]; return Math.abs(ux * vy - uy * vx) > .02 * Math.hypot(ux, uy) * Math.hypot(vx, vy); });
        if (a.length === 4) { const e = [0, 1, 2, 3].map(i => [a[(i + 1) % 4][0] - a[i][0], a[(i + 1) % 4][1] - a[i][1]]), L = e.map(v => Math.hypot(...v)), t = .03 * Math.max(...L) + .06;
          if (Math.abs(L[0] - L[2]) < t && Math.abs(L[1] - L[3]) < t && Math.abs(e[0][0] * e[1][0] + e[0][1] * e[1][1]) < .04 * L[0] * L[1]) { quad.push({ x: (a[0][0] + a[2][0]) / 2, y: (a[0][1] + a[2][1]) / 2, a: L[0], b: L[1], t: Math.atan2(e[0][1], e[0][0]) }); a.push(a[0]); for (let i = 0; i < 4; i++) seg.push([...a[i], ...a[i + 1], 1]); return; } }
        p.push(p[0]);
      }
      for (let i = 1; i < p.length; i++) seg.push([...p[i - 1], ...p[i], 0]);
    };
    l.fnArray.forEach((f, i) => { const a = l.argsArray[i];
      if (f === O.save) pila.push(M); else if (f === O.restore) M = pila.pop() || M; else if (f === O.transform) M = per(M, a);
      else if (f === O.paintFormXObjectBegin) { pila.push(M); if (a[0]) M = per(M, a[0]); } else if (f === O.paintFormXObjectEnd) M = pila.pop() || M;
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintJpegXObject) img += Math.abs(M[0] * M[3] - M[1] * M[2]);
      else if (f === O.constructPath) {
        let v = i + 1; while (l.fnArray[v] === O.constructPath) v++; const g = l.fnArray[v]; if (g === O.endPath || ((g === O.clip || g === O.eoClip) && l.fnArray[v + 1] === O.endPath)) return; // solo ritaglio, non si vede
        const [op, c] = a, P = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]]; let k = 0, p = resto; resto = [];
        for (const o of op) {
          if (o === O.rectangle) { const x = c[k++], y = c[k++], w = c[k++], h = c[k++]; via([P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h), P(x, y)]); }
          else if (o === O.moveTo) { if (p.length > 1) via(p); p = [P(c[k++], c[k++])]; } else if (o === O.lineTo) p.push(P(c[k++], c[k++]));
          else if (o === O.closePath) { if (p.length > 1) { via([...p, p[0]]); p = [p[0]]; } }
          else { if (p.length > 1) via(p); k += o === O.curveTo ? 6 : 4; p = [P(c[k - 2], c[k - 1])]; }
        }
        // pdf.js può spezzare un tracciato in due istruzioni: in quel caso continua nella prossima
        if (l.fnArray[i + 1] === O.constructPath) resto = p; else if (p.length > 1) via(p);
      }
    });
    return { seg, quad, img: img / (vp.width * vp.height), w: vp.width, h: vp.height };
  }

  /* ---------- caselle chiuse da linee separate (tavoli disegnati come griglia) ---------- */
  function caselle(seg) {
    const isto = new Float64Array(180); for (const s of seg) { const d = Math.hypot(s[2] - s[0], s[3] - s[1]); if (d < 1.5) continue; isto[Math.round((((Math.atan2(s[3] - s[1], s[2] - s[0]) / G) % 90 + 90) % 90) * 2) % 180] += Math.min(d, 60); }
    const tot = isto.reduce((a, b) => a + b, 0), picchi = [...isto.keys()].filter(i => isto[i] > tot * .04 && isto[i] >= isto[(i + 1) % 180] && isto[i] > isto[(i + 179) % 180]).sort((a, b) => isto[b] - isto[a]).slice(0, 4), out = [], T = .22;
    for (const pk of picchi) {
      let sx = 0, n = 0; for (const s of seg) { const d = Math.hypot(s[2] - s[0], s[3] - s[1]); if (d < 1.5) continue; let g = ((Math.atan2(s[3] - s[1], s[2] - s[0]) / G - pk / 2) % 90 + 90) % 90; if (g > 45) g -= 90; if (Math.abs(g) < .8) { sx += g * d; n += d; } }
      const th = (pk / 2 + sx / n) * G, c = Math.cos(th), s = Math.sin(th), H = [], V = [];
      for (const q of seg) { const x0 = q[0] * c + q[1] * s, y0 = -q[0] * s + q[1] * c, x1 = q[2] * c + q[3] * s, y1 = -q[2] * s + q[3] * c; if (Math.abs(y1 - y0) < T && Math.abs(x1 - x0) > T) H.push([(y0 + y1) / 2, Math.min(x0, x1), Math.max(x0, x1)]); else if (Math.abs(x1 - x0) < T && Math.abs(y1 - y0) > T) V.push([(x0 + x1) / 2, Math.min(y0, y1), Math.max(y0, y1)]); }
      const unisci = A => { A.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const o = []; let i = 0; while (i < A.length) { let j = i + 1; while (j < A.length && A[j][0] - A[j - 1][0] < T * .5 && A[j][0] - A[i][0] < T) j++; const g = A.slice(i, j).sort((a, b) => a[1] - b[1]); let u = null; for (const r of g) if (u && r[1] <= u[2] + T) u[2] = Math.max(u[2], r[2]); else o.push(u = [...r]); i = j; } return o; };
      const hh = unisci(H), vv = unisci(V), B = 24, bin = new Map(), K = (a, b) => a * 100003 + b;
      vv.forEach((v, i) => { v.g = []; const bx = Math.floor(v[0] / B); for (let y = Math.floor((v[1] - T) / B); y <= Math.floor((v[2] + T) / B); y++) { const k = K(bx, y); (bin.get(k) || bin.set(k, []).get(k)).push(i); } });
      hh.sort((a, b) => a[0] - b[0]); const inc = hh.map((h, j) => { const o = [], by = Math.floor(h[0] / B); for (let x = Math.floor((h[1] - T) / B); x <= Math.floor((h[2] + T) / B); x++) for (const i of bin.get(K(x, by)) || []) { const v = vv[i]; if (v[0] >= h[1] - T && v[0] <= h[2] + T && h[0] >= v[1] - T && h[0] <= v[2] + T) { o.push(i); v.g.push(j); } } return o.sort((a, b) => vv[a][0] - vv[b][0]); });
      hh.forEach((h, j) => { const giu = inc[j].filter(i => vv[i][2] > h[0] + .8); for (let k = 1; k < giu.length; k++) { const a = vv[giu[k - 1]], b = vv[giu[k]]; if (b[0] - a[0] < .8) continue;
        for (const z of a.g) { const h2 = hh[z]; if (h2[0] < h[0] + .8) continue; if (h2[2] < b[0] - T || b[2] < h2[0] - T) { if (b[2] < h2[0] - T) break; continue; } const x = (a[0] + b[0]) / 2, y = (h[0] + h2[0]) / 2; out.push({ x: x * c - y * s, y: x * s + y * c, a: b[0] - a[0], b: h2[0] - h[0], t: th }); break; } } });
    }
    return out;
  }

  /* ---------- forme ripetute: quale è il modulo ---------- */
  function classi(q) {
    const m = new Map(), out = []; for (const r of q) { r.L = Math.max(r.a, r.b); r.S = Math.min(r.a, r.b); if (r.S < .9 || r.L > 900) continue; const k = Math.round(r.L * 5) + '|' + Math.round(r.S * 5); (m.get(k) || m.set(k, []).get(k)).push(r); }
    const g = [...m.values()].sort((a, b) => b.length - a.length); const preso = new Set();
    for (const a of g) { if (preso.has(a)) continue; if (a.length < 2 && out.length > 40) break; const L = mediana(a.map(r => r.L)), S = mediana(a.map(r => r.S)), t = x => .03 * x + .22, el = []; for (const b of g) if (!preso.has(b) && Math.abs(b[0].L - L) < t(L) && Math.abs(b[0].S - S) < t(S)) { preso.add(b); for (const r of b) el.push(r); } out.push({ L, S, el }); }
    for (const c of out) { const v = new Map(); c.el = c.el.filter(r => { const p = c.S * .3, x = Math.round(r.x / p), y = Math.round(r.y / p); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of v.get((x + i) + ',' + (y + j)) || []) if (Math.hypot(o.x - r.x, o.y - r.y) < p) return false; const k = x + ',' + y; (v.get(k) || v.set(k, []).get(k)).push(r); return true; }); c.n = c.el.length; c.area = c.n * c.L * c.S; }
    return out;
  }
  function candidati(d) {
    const q = classi(d.quad), sciolti = d.seg.reduce((n, s) => n + !s[4], 0), best = Math.max(0, ...q.filter(c => c.L / c.S < 3.2).map(c => c.n)); let tutte = q;
    if (sciolti > 40 && best < 60000) { const g = classi(caselle(d.seg)); tutte = [...q, ...g.filter(c => !q.some(o => Math.abs(o.L - c.L) < .04 * c.L + .3 && Math.abs(o.S - c.S) < .04 * c.S + .3 && o.n >= c.n * .9))]; }
    const mod = tutte.filter(c => c.n >= 12 && c.L / c.S >= 1.15 && c.L / c.S <= 3.2 && c.S < 60).map(c => ({ ...c, tipo: 'mod' }));
    // tavoli disegnati come un solo rettangolo: stessa altezza, larghezze anche diverse
    const lun = tutte.filter(c => c.L / c.S > 2.2 && c.n >= 2 && c.S > 1.5 && c.L < d.w * .6).sort((a, b) => b.n - a.n), tav = [];
    for (const c of lun) { const g = tav.find(t => Math.abs(t.S - c.S) < .03 * c.S + .25); if (g) { g.el.push(...c.el); g.n += c.n; g.area += c.area; } else tav.push({ L: c.L, S: c.S, el: [...c.el], n: c.n, area: c.area, tipo: 'tav' }); }
    for (const t of tav) for (const c of tutte) if (!lun.includes(c) && c.n >= 2 && c.L / c.S > 1.05 && Math.abs(t.S - c.S) < .03 * c.S + .25) { t.el.push(...c.el); t.n += c.n; t.area += c.area; }
    // moduli disegnati un po' più corti o in parte coperti: stessa larghezza, attaccati a quelli riconosciuti
    for (const c of mod) { const p = c.S, v = new Map(), K = r => Math.floor(r.x / p) + ',' + Math.floor(r.y / p), agg = r => { const k = K(r); (v.get(k) || v.set(k, []).get(k)).push(r); }; if (c.n < 30) continue; c.el = [...c.el]; c.el.forEach(agg);
      for (const o of tutte.filter(o => o.n < c.n * .1 && Math.abs(o.S - c.S) < .06 * c.S + .1 && o.L > .7 * c.L && o.L < 1.15 * c.L).sort((a, b) => b.n - a.n)) for (const r of o.el) { let vic = false, sopra = false; const x = Math.floor(r.x / p), y = Math.floor(r.y / p), ux = r.a < r.b ? Math.cos(r.t) : -Math.sin(r.t), uy = r.a < r.b ? Math.sin(r.t) : Math.cos(r.t); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const q of v.get((x + i) + ',' + (y + j)) || []) { const dx = q.x - r.x, dy = q.y - r.y, d = Math.hypot(dx, dy); if (d < .7 * p) sopra = true; else if (d < 1.35 * p && Math.abs(dx * ux + dy * uy) > .93 * d) vic = true; } if (vic && !sopra) { c.el.push(r); agg(r); } }
      c.n = c.el.length; }
    const vicini = c => { const v = new Set(c.el.map(r => Math.round(r.x / c.L) + ',' + Math.round(r.y / c.L))); let k = 0; for (const r of c.el) { const x = Math.round(r.x / c.L), y = Math.round(r.y / c.L); let n = 0; for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) n += v.has((x + i) + ',' + (y + j)); if (n > 2) k++; } return k / c.n; };
    for (const c of mod) c.voto = c.area * vicini(c); for (const c of tav) c.voto = c.n >= 4 ? c.area * .6 : 0;
    const v = [...mod, ...tav.filter(c => c.n >= 4)].sort((a, b) => b.voto - a.voto), m = v.find(c => c.tipo === 'mod');
    if (m && v[0].tipo === 'tav' && m.n > 5 * v[0].n) { v.splice(v.indexOf(m), 1); v.unshift(m); } return v.slice(0, 8);
  }
  /* con i moduli dichiarati nei documenti si riconosce la forma giusta: quella (o la coppia di forme simili) che dà quel numero */
  function scegli(l, dich) {
    const max = Math.max(...l.cand.filter(c => c.tipo === 'mod').map(c => c.n), 0), D = [...new Set(dich.filter(Boolean).flatMap(d => [d.moduli, ...(d.tutti || []).filter(n => n > .5 * max && n >= 30)]).filter(Boolean))], intero = new Set(dich.filter(Boolean).map(d => d.moduli).filter(Boolean)); for (const a of dich) for (const b of dich) if (a && b && a.kwp && b.w) { const x = a.kwp * 1000 / b.w; if (x > 10 && Math.abs(x - Math.round(x)) < .02) { D.push(Math.round(x)); intero.add(Math.round(x)); } } D.sort((a, b) => b - a);
    const grande = Math.max(...l.cand.map(c => c.tipo === 'tav' && c.n < 5000 ? c.area : 0)), opz = l.cand.filter(c => !c.somma).map(c => ({ ...c })), m = opz.filter(c => c.tipo === 'mod');
    for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { const a = m[i], b = m[j], n = a.n + b.n; if (Math.abs(a.L - b.L) < .3 * a.L && Math.abs(a.S - b.S) < .3 * a.S && D.some(d => Math.abs(n - d) <= .01 * d) && !D.some(d => d >= n * .99 && Math.abs(a.n - d) <= .02 * d)) { const el = [...a.el]; for (const r of b.el) if (!a.el.some(o => Math.abs(o.x - r.x) < a.S * .4 && Math.abs(o.y - r.y) < a.S * .4)) el.push(r); if (el.length === n) opz.push({ ...a, el, n, area: a.area + b.area, somma: [a.n, b.n] }); } }
    // solo i kWp: la coppia che dà una potenza di modulo intera
    if (!D.length) { const k = Math.max(0, ...dich.map(d => (d && d.kwp) || 0)), giusta = n => { const w = k * 1000 / n; return w > 200 && w < 800 && Math.abs(w / 5 - Math.round(w / 5)) < .005; }; if (k && !m.some(c => giusta(c.n))) for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { const a = m[i], b = m[j], n = a.n + b.n; if (Math.abs(a.L - b.L) < .3 * a.L && Math.abs(a.S - b.S) < .3 * a.S && giusta(n) && !D.length) { D.push(n); opz.push({ ...a, el: [...a.el, ...b.el], n, area: a.area + b.area, somma: [a.n, b.n] }); } } }
    for (const c of opz) if (c.tipo === 'tav' && c.n < 5000 && c.area > .3 * grande && c.area > .3 * Math.max(0, ...m.map(x => x.area))) { const L = c.el.map(r => r.L), W = mediana(L); let best = null; for (const d of intero) for (let nr = 1; nr <= 6; nr++) for (let k = 3; k <= 75; k++) { const px = W / k, q = px / (c.S / nr); if (!(q > .4 && q < .95 || q > 1.2 && q < 2.4)) continue; const n = nr * L.reduce((s, x) => s + Math.max(1, Math.round(x / px)), 0), e = Math.abs(n - d) / d + Math.abs(q - .6) * .002 + (L.some(x => Math.abs(x / px - Math.round(x / px)) > .2) ? .02 : 0); if (!best || e < best.e) best = { e, nr, lar: k, d }; } if (best && best.e < .06) { c.nr = best.nr; c.lar = best.lar; c.vicino = best.e; } }
    for (const c of opz) { if (c.tipo === 'mod') c.vicino = Math.min(1, ...D.map(d => Math.abs(c.n - d) / d)); c.punti = (c.vicino ?? 1) < .03 ? 2 + (c.tipo === 'mod' ? .5 : 0) - Math.floor((c.vicino || 0) * 100) / 10 + (c.somma ? .2 : 0) : 0; }
    const base = opz[0]; l.cand = [...opz].sort((a, b) => b.punti - a.punti || b.voto - a.voto || (b === base) - (a === base)); return l.cand[0];
  }

  /* ---------- dai moduli ai tavoli ---------- */
  function gruppiAngolo(el) {
    const ist = new Map(), an = r => { let a = (r.t / G % 90 + 90) % 90; if (a > 89.75) a -= 90; return a; }, dist = (a, b) => { const d = Math.abs(a - b) % 90; return Math.min(d, 90 - d); }; for (const r of el) r.g = an(r);
    // un modulo piccolo ha l'angolo impreciso: conta quello dei vicini
    { const L = 4 * mediana(el.map(r => Math.max(r.a, r.b))), v = new Map(); for (const r of el) { const k = Math.floor(r.x / L) + ',' + Math.floor(r.y / L); (v.get(k) || v.set(k, []).get(k)).push(r); }
      for (const q of v.values()) { if (q.length < 3) continue; const c = q.map(r => [Math.cos(4 * r.g * G), Math.sin(4 * r.g * G)]), m = c.reduce((a, b) => [a[0] + b[0], a[1] + b[1]]), md = Math.hypot(...m) / q.length; if (md > .8) { let a = Math.atan2(m[1], m[0]) / G / 4; if (a < -.25) a += 90; for (const r of q) if (dist(r.g, a) < 4) r.g = a; } } }
    for (const r of el) { const k = Math.round(r.g * 2); ist.set(k, (ist.get(k) || 0) + 1); }
    const g = []; for (const [k] of [...ist].sort((a, b) => b[1] - a[1])) if (!g.some(x => dist(x.k, k / 2) < 1.6)) g.push({ k: k / 2, el: [] });
    for (const r of el) { let b = g[0]; for (const x of g) if (dist(x.k, r.g) < dist(b.k, r.g)) b = x; b.el.push(r); }
    for (const x of g) if (x.el.length) { const m = mediana(x.el.map(r => { let d = r.g - x.k; if (d > 45) d -= 90; if (d < -45) d += 90; return d; })); x.a = x.k + m; if (x.a > 45) x.a -= 90; } return g.filter(x => x.el.length).sort((p, q) => q.el.length - p.el.length);
  }
  function gira(el, a) { const c = Math.cos(a * G), s = Math.sin(a * G); return el.map(r => { const d = Math.abs(Math.sin(r.t - a * G)) > .7; return { x: r.x * c + r.y * s, y: -r.x * s + r.y * c, w: d ? r.b : r.a, h: d ? r.a : r.b }; }); }
  // gruppi di distanze ricorrenti, dalla più piccola
  function passi(v, tol, min) { const s = [...v].sort((a, b) => a - b), o = []; let i = 0; while (i < s.length) { let j = i + 1; while (j < s.length && s[j] - s[j - 1] < tol) j++; if (j - i >= min) o.push({ v: s[i + (j - i >> 1)], a: s[i], z: s[j - 1], n: j - i }); i = j; } return o; }
  function griglia(m) {
    const w = mediana(m.map(r => r.w)), h = mediana(m.map(r => r.h)), bin = new Map(), K = (i, j) => i * 1000003 + j; m.forEach((r, i) => { r.i = i; const k = K(Math.floor(r.x / w), Math.floor(r.y / h)); (bin.get(k) || bin.set(k, []).get(k)).push(r); });
    const vicino = (r, lar, alt, ok, dist) => { let b = null, d = 1e9; const x = Math.floor(r.x / w), y = Math.floor(r.y / h); for (let i = -lar[0]; i <= lar[1]; i++) for (let j = -alt[0]; j <= alt[1]; j++) for (const o of bin.get(K(x + i, y + j)) || []) if (ok(o)) { const z = dist(o); if (z < d) { d = z; b = o; } } return b; };
    const dx = [], dy = []; for (const r of m) { r.dx = vicino(r, [0, 5], [1, 1], o => o.x - r.x > .6 * w && Math.abs(o.y - r.y) < .25 * h, o => o.x - r.x); r.gx = r.dx ? r.dx.x - r.x : 0; if (r.dx) dx.push(r.gx); r.dy = vicino(r, [1, 1], [0, 2], o => o.y - r.y > .6 * h && Math.abs(o.x - r.x) < .3 * w, o => o.y - r.y); r.gy = r.dy ? r.dy.y - r.y : 0; if (r.dy) dy.push(r.gy); }
    const tx = Math.max(.12, .02 * w), ty = Math.max(.12, .02 * h), px = passi(dx, tx, Math.max(2, dx.length * .01)), py = passi(dy.filter(d => d < 1.6 * h), ty, Math.max(2, dy.length * .03));
    return { w, h, m, px: px.length ? px[0].v : w * 1.02, py: py.length ? py[0].v : h * 1.02, haY: py.length > 0 && py[0].v < 1.35 * h, salti: px.slice(1).filter(p => p.n >= 3 && p.v < 1.12 * 5 * w), tx, ty };
  }
  // passo di ogni striscia di moduli: dove i moduli sono un po' più distanziati per tutta la striscia non è uno stacco
  function passiLocali(g) { const primo = new Set(g.m); for (const r of g.m) if (r.dx && r.gx < 1.25 * g.px) primo.delete(r.dx); for (const r of primo) { const s = []; for (let q = r; q; q = q.dx && q.gx < 1.25 * g.px && !q.v ? q.dx : null) { q.v = 1; s.push(q); } const d = s.slice(0, -1).map(q => q.gx).sort((a, b) => a - b), p = d.length ? d[Math.floor(d.length * .3)] : g.px; for (const q of s) q.p = p; } for (const r of g.m) r.p = r.p || g.px; }
  function tavoliDa(g, soglia) {
    const pa = g.m.map((_, i) => i), tr = i => { while (pa[i] !== i) i = pa[i] = pa[pa[i]]; return i; }, sy = g.py + Math.max(g.ty, .07 * g.py);
    for (const r of g.m) { if (r.dx && r.gx - r.p <= soglia) pa[tr(r.i)] = tr(r.dx.i); if (g.haY && r.dy && r.gy <= sy) pa[tr(r.i)] = tr(r.dy.i); }
    const c = new Map(), out = []; for (const r of g.m) { const k = tr(r.i); (c.get(k) || c.set(k, []).get(k)).push(r); }
    for (const e of c.values()) { // un gruppo può non essere un rettangolo pieno: si divide in rettangoli di file uguali, fino a 6
      let y0 = 1e9; for (const r of e) y0 = Math.min(y0, r.y); const righe = new Map(); for (const r of e) { const j = Math.round((r.y - y0) / g.py); (righe.get(j) || righe.set(j, []).get(j)).push(r); }
      let aperti = []; for (const j of [...righe.keys()].sort((a, b) => a - b)) { const R = righe.get(j).sort((a, b) => a.x - b.x), pezzi = []; let p = null; for (const r of R) if (p && r.x - p[p.length - 1].x - Math.min(r.p, p[p.length - 1].p) <= soglia && p.length < 150) p.push(r); else pezzi.push(p = [r]);
        const nuovi = []; for (const q of pezzi) { const a = q[0].x, z = q[q.length - 1].x, t = aperti.find(t => t.j === j - 1 && t.nr < 6 && t.c === q.length && Math.abs(t.x0 - a) < .4 * g.w && Math.abs(t.x1 - z) < .4 * g.w); if (t) { t.j = j; t.nr++; t.y1 = q[0].y; nuovi.push(t); } else { const n = { x0: a, x1: z, y0: q[0].y, y1: q[0].y, c: q.length, nr: 1, j }; out.push(n); nuovi.push(n); } } aperti = nuovi; }
    }
    return out;
  }
  /* tavoli -> zone (separate da spazi larghi) e file */
  function file(T, w, h) {
    const alt = mediana(T.map(t => t.y1 - t.y0)) + h, pa = T.map((_, i) => i), tr = i => { while (pa[i] !== i) i = pa[i] = pa[pa[i]]; return i; }; T.sort((a, b) => a.y0 - b.y0); T.forEach((t, i) => { t.i = i; t.yc = (t.y0 + t.y1) / 2; });
    const passo = (() => { const d = []; for (let i = 0; i < T.length; i += Math.max(1, T.length >> 9)) { const t = T[i]; let m = 1e9; for (let j = i + 1; j < T.length && T[j].y0 - t.y0 < Math.min(m, 40 * h); j++) if (T[j].y0 - t.y1 > .3 * h && T[j].x0 < t.x1 && T[j].x1 > t.x0) m = Math.min(m, T[j].y0 - t.y0); if (m < 1e9) d.push(m); } return d.length ? mediana(d) : 4 * alt; })(), lon = Math.max(3 * passo, 3 * alt, 10 * h, 10 * w), destra = new Map();
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length && T[j].y0 - T[i].y1 < lon; j++) if (T[j].x0 - T[i].x1 < lon && T[i].x0 - T[j].x1 < lon) { const a = tr(i), b = tr(j); if (a !== b) pa[a] = b; }
    if (T.length > 40) { const n = new Map(); T.forEach((_, i) => { const k = tr(i); n.set(k, (n.get(k) || 0) + 1); }); const via = T.filter((_, i) => n.get(tr(i)) < 3); if (via.length && via.length < T.length * .03) { T.fuori = via.reduce((s, t) => s + t.c * t.nr, 0); via.forEach(t => { t.via = 1; }); } }
    const Z = new Map(); T.forEach((t, i) => { if (t.via) return; const k = tr(i); (Z.get(k) || Z.set(k, []).get(k)).push(t); });
    return [...Z.values()].map(z => { // la fila prosegue nel tavolo più vicino a destra, alla stessa altezza
      z.sort((a, b) => a.x0 - b.x0); const file = []; for (const t of z) { let b = null, d = 1e9; for (const f of file) { const u = f[f.length - 1], e = Math.abs(u.yc - t.yc); if (u.x1 < t.x0 && e < .45 * alt) { const k = (t.x0 - u.x1) + e * 12; if (k < d) { d = k; b = f; } } } if (b) b.push(t); else file.push([t]); }
      const y = f => f.reduce((s, t) => s + t.yc, 0) / f.length; return file.sort((a, b) => y(a) - y(b)); }).sort((a, b) => b.length * b[0].length - a.length * a[0].length);
  }
  /* c = forma scelta; o: {salto: indice, lar, nr} -> zone pronte per l'editor. U7: larghezza e altezza di un modulo sulla mappa */
  function componi(c, o = {}) {
    const gg = gruppiAngolo(c.el), tot = c.n, blocchi = []; let fuori = 0, aggiunti = 0, salti = null, giro = 0, orizz = false; const px7 = v => v ? [12.5, 6.5] : [6.5, 13];
    for (const g of gg) {
      if (g.el.length < Math.max(3, tot * .004)) { fuori += g.el.length; continue; } let a = g.a, T, w, h, px, py;
      if (c.tipo === 'mod') {
        // moduli coperti da altre linee del disegno: se i documenti dicono che ne mancano, si riempiono i vuoti larghi esattamente uno o più moduli
        const colma = r => { const manca = Math.round((o.dich || 0) * 1.003) - tot - aggiunti; if (manca < 1 || manca > tot * .15) return r; const nu = []; for (const x of r.m) { if (!x.dx) continue; const k = Math.round(x.gx / x.p); if (k > 1 && k < 5 && Math.abs(x.gx / x.p - k) < .06) for (let j = 1; j < k; j++) nu.push({ x: x.x + x.gx * j / k, y: x.y + (x.dx.y - x.y) * j / k, w: x.w, h: x.h }); } if (!nu.length || nu.length > manca) return r; const n = griglia([...r.m.map(x => ({ x: x.x, y: x.y, w: x.w, h: x.h })), ...nu]); passiLocali(n); n.nu = nu.length; return n; };
        const prova = a => { const m = gira(g.el, a), or = m.reduce((n, r) => n + (r.w > r.h ? 1 : -1), 0) > 0, r0 = griglia(m.filter(r => (r.w > r.h) === or)), altri = m.filter(r => (r.w > r.h) !== or), r2 = altri.length > 1 ? griglia(altri) : null; for (const x of [r0, r2]) if (x) passiLocali(x); const r = colma(r0); r.a = a; r.tav = k => [...tavoliDa(r, k * r.px), ...(r2 ? tavoliDa(r2, k * r2.px) : [])]; r.t = r.tav(.1); return r; }, lato = r => { let x = 0, y = 0; for (const t of r.t) { const n = t.c * t.nr; x += t.c * n; y += t.nr * n; } return [x, y]; };
        let r = prova(a); const r2 = prova(a - 90), [x] = lato(r), [x2] = lato(r2); const t = (r.px - r.w) / Math.min(r.w, r.h), t2 = (r2.px - r2.w) / Math.min(r2.w, r2.h); if (Math.abs(t - t2) > .04 ? t2 < t : x2 > x * 1.15) r = r2; a = r.a; aggiunti += r.nu || 0;
        if (!salti) { const S = [.035, .1, ...r.salti.map(s => (s.z - r.px) / r.px + .03).filter(x => x > .12)]; salti = S.map(s => ({ soglia: s, n: r.tav(s).length, m: s * r.px / (r.w > r.h ? r.w / 2.1 : r.w / 1.13) })); salti = salti.reduce((o, s) => { const u = o[o.length - 1]; if (u && s.n >= u.n) Object.assign(u, { soglia: s.soglia, m: s.m }); else o.push(s); return o; }, []); if (o.salto === undefined) o = { ...o, auto: true }; else o = { ...o, auto: false }; if (o.auto) o = { ...o, salto: Math.max(0, salti.findIndex((s, i) => s.soglia >= .1 || i === salti.length - 1)) }; salti = salti.slice(0, 6);
          // se il layout dice com'è fatto un tavolo (2V26, 1x66), si sceglie lo stacco che lo ritrova
          if (o.auto !== false && ((o.tipi || []).length || (o.pezzi || []).length)) { o.tipi = o.tipi || []; const v = salti.map(s => { let k = 0, n = 0; for (const t of r.tav(s.soglia)) { n += t.c * t.nr; if (o.tipi.includes(t.nr + 'x' + t.c) || (o.pezzi || []).includes(t.nr * t.c)) k += t.c * t.nr; } return k / n; }), i = v.indexOf(Math.max(...v)); let j = i; v.forEach((x, k) => { if (x > v[i] - .1) j = k; }); if (v[i] > .3) o = { ...o, salto: j }; } }
        T = r.tav(salti[Math.min(o.salto || 0, salti.length - 1)].soglia); ({ w, h, px, py } = r);
      } else {
        const lun = gira(g.el, a); if (lun.reduce((s, r) => s + (r.h > r.w ? 1 : -1), 0) > 0) a -= 90; const m = gira(g.el, a), nr = o.nr || c.nr || 2, W = mediana(m.map(r => r.w)); px = W / (o.lar || c.lar || Math.max(1, Math.round(W / c.S * nr * 1.85))); h = py = c.S / nr; w = px;
        T = m.map(r => { const n = Math.min(150, Math.max(1, Math.round(r.w / px))), p = r.w / n; return { x0: r.x - r.w / 2 + p / 2, x1: r.x + r.w / 2 - p / 2, y0: r.y - r.h / 2 + py / 2, y1: r.y + r.h / 2 - py / 2, c: n, nr }; });
      }
      // un modulo isolato lontano da tutto è quasi sempre il simbolo della legenda
      if (T.length > 6) { const buoni = T.filter(t => t.c * t.nr > 1); if (buoni.length > T.length * .5) { const isolati = T.filter(t => t.c * t.nr === 1 && !buoni.some(b => t.x0 > b.x0 - 6 * w && t.x0 < b.x1 + 6 * w && t.y0 > b.y0 - 3 * h && t.y0 < b.y1 + 3 * h)); fuori += isolati.length; const S = new Set(isolati); T = T.filter(t => !S.has(t)); } }
      blocchi.push({ a, w, h, px, py, T }); if (blocchi.length === 1) { giro = a; orizz = w > h; }
    }
    if (!blocchi.length) return null; const [u, v] = px7(orizz), zone = []; let y = 0;
    for (const b of blocchi) { const kx = u / b.px; // stessa scala nei due versi, salvo dove i tavoli finirebbero uno sull'altro
      let ky = kx; const F = file(b.T, b.w, b.h); if (b.T.fuori) { fuori += b.T.fuori; b.T = b.T.filter(t => !t.via); } let stretto = 1e9; for (const z of F) { const t = z.flat().sort((p, q) => p.y0 - q.y0); for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length && t[j].y0 - t[i].y1 < 3 * b.h; j++) if (t[j].x0 < t[i].x1 + b.w && t[j].x1 > t[i].x0 - b.w && t[j].y0 > t[i].y1 + .3 * b.h) stretto = Math.min(stretto, (t[j].yc - t[i].yc) / (((t[i].nr + t[j].nr) / 2) * v)); }
      if (stretto < 1e9 && stretto * kx < 1.04) ky = Math.max(kx, Math.min(1.04 / stretto, kx * 2.2));
      let ax = 1e9, ay = 1e9; for (const t of b.T) { ax = Math.min(ax, t.x0); ay = Math.min(ay, t.yc); } let giu = 0;
      for (const z of F) { const nrs = new Map(); z.flat().forEach(t => nrs.set(t.nr, (nrs.get(t.nr) || 0) + 1)); const nr = [...nrs].sort((p, q) => q[1] - p[1])[0][0];
        let zx = 1e9, zy = 1e9; for (const t of z.flat()) { t.X = ((t.x0 + t.x1) / 2 - ax) * kx - t.c * u / 2; t.Y = (t.yc - ay) * ky - t.nr * v / 2; zx = Math.min(zx, t.X); zy = Math.min(zy, t.Y); }
        zone.push({ nome: '', nr, passoF: 4, passoT: .5, x: zx, y: y + zy, l: 1, file: z.map(f => ({ r: 0, tav: f.map(t => ({ c: t.c, n: null, p: [Math.round((t.X - zx) * 100) / 100, Math.round((t.Y - zy) * 100) / 100], ...(t.nr !== nr ? { q: t.nr } : {}) })) })) }); for (const t of z.flat()) giu = Math.max(giu, t.Y + t.nr * v); }
      y += giu + 60;}
    zone.forEach((z, i) => { z.nome = $T('Zona ') + (i + 1); });
    return { zone, orizz, giro, angoli: blocchi.length, fuori, aggiunti, salti: salti || [], salto: o.salto || 0, moduli: zone.reduce((s, z) => s + z.file.reduce((s, f) => s + f.tav.reduce((s, t) => s + t.c * (t.q || z.nr), 0), 0), 0) };
  }

  /* ---------- testi: dati del modulo, da SUF e cartiglio ---------- */
  const MARCHE = ['Jinko', 'JinkoSolar', 'LONGi', 'Trina Solar', 'Trina', 'JA Solar', 'Canadian Solar', 'Risen', 'Q CELLS', 'Qcells', 'Hanwha', 'Astronergy', 'Chint', 'Suntech', 'FuturaSun', 'SunPower', 'Maxeon', 'REC', 'Tongwei', 'DAS Solar', 'DMEGC', 'Huasun', 'AIKO', 'Solitek', 'Peimar', 'Trienergia', 'Yingli', 'Sharp', 'Kyocera', 'Hyundai', 'LG', 'Panasonic', 'First Solar', 'Phono Solar', 'Seraphim', 'ZNShine', 'Talesun', 'GCL', 'Bisol', 'Solarwatt', 'Meyer Burger', '3SUN', 'Silfab', 'Renesola', 'Hareon', 'Vikram', 'Waaree', 'Eurener', 'Exe Solar', 'SunEvo', 'Austa'];
  const numero = s => { s = s.replace(/\s/g, ''); if (/,/.test(s) && /\./.test(s)) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); else s = s.replace(',', '.'); return +s; };
  async function testo(pdf) {
    const out = []; for (let n = 1; n <= Math.min(pdf.numPages, 15); n++) { const c = await (await pdf.getPage(n)).getTextContent(), r = c.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], h: Math.hypot(i.transform[2], i.transform[3]) || 5, w: i.width })).sort((a, b) => b.y - a.y || a.x - b.x);
      const righe = []; for (const i of r) { const l = righe.slice(-12).find(l => Math.abs(l.y - i.y) < .35 * i.h); if (l) l.i.push(i); else righe.push({ y: i.y, i: [i] }); }
      for (const l of righe) { l.i.sort((a, b) => a.x - b.x); let s = '', f = null; for (const i of l.i) { if (f !== null) s += i.x - f > 4 * i.h ? '\t' : i.x - f > .12 * i.h ? ' ' : ''; s += i.s; f = i.x + i.w; } out.push(s); } }
    return out.join('\n');
  }
  function dati(t) {
    const out = { tutti: [] }, N = '(?:\\d{1,3}(?:\\.\\d{3})+|\\d+)', uno = (re, f) => { const o = new Map(); for (const m of t.matchAll(re)) for (const v of [f(m)].flat()) if (v) o.set(v, (o.get(v) || 0) + 1); return [...o].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
    const w = uno(/(?:^|[^\d.,])(\d{3})\s*W(?:p|att)?(?![a-z\d/])/gim, m => +m[1] >= 150 && +m[1] <= 800 ? +m[1] : 0);
    const kw = uno(new RegExp('(' + N + '(?:[.,]\\d+)?)\\s*(k|M)Wp(?![a-z\\d])', 'gi'), m => { const v = numero(m[1]) * (m[2].toUpperCase() === 'M' ? 1000 : 1); const y = /^\d{1,3}\.\d{3}$/.test(m[1]) ? v / 1000 : 0; return [v > 1 && v < 1e6 ? Math.round(v * 1000) / 1000 : 0, y > 1 ? y : 0]; });
    const mod = [...uno(new RegExp('(?:^|[^\\d.,])(' + N + ')\\s*(?:x\\s*)?(?:moduli|modules|pannelli)(?!\\s*(?:in serie|per stringa|cad|/))', 'gim'), m => numero(m[1])),
      ...uno(/(?:numero|n[.°]|q\.?\s*t\.?[àa]?\.?|quantità|totale|tot\.?)\s*(?:totale\s*)?(?:di\s*)?(?:moduli|modules|pannelli)([^\n]{0,60})/gi, m => [...m[1].matchAll(new RegExp(N, 'g'))].map(x => numero(x[0]))), ...uno(new RegExp('moduli\\s+totali[^\\d\\n]{0,20}(' + N + ')', 'gi'), m => numero(m[1]))].filter(n => n >= 10 && n < 1e6);
    // tre numeri che tornano tra loro (moduli x W = kWp) valgono più di tutto; con due soli si ricava il terzo, se viene intero
    out.tutti = mod; let b = null; for (const a of w) for (const n of mod) for (const k of kw) if (Math.abs(a * n / 1000 - k) < .0015 * k && (!b || n > b.moduli)) b = { w: a, moduli: n, kwp: k };
    if (b) Object.assign(out, b, { certo: true });
    else {
      const n = mod.length ? Math.max(...mod) : 0, k = kw.length ? Math.max(...kw) : 0; if (n) out.moduli = n; if (k) out.kwp = k; if (w.length === 1) out.w = w[0];
      if (k && n && !out.w) { const x = k * 1000 / n, a = Math.round(x / 5) * 5; if (a >= 150 && a <= 800 && Math.abs(x - a) < .1) Object.assign(out, { w: a, certo: true }); }
      if (k && out.w && Math.abs(out.w * n / 1000 - k) > .03 * k) { const x = k * 1000 / out.w; if (x > 10 && Math.abs(x - Math.round(x)) < .02) out.moduli = Math.round(x); else if (n) delete out.w; }
      if (k && out.moduli && !out.certo && (out.moduli * 850 < k * 1000 || out.moduli * 150 > k * 1000)) delete out.moduli;
    }
    out.pezzi = uno(/(?:tracker|inseguitor[ei]|vel[ae]|tavol[oi]|struttur[ae])\s*(?:da|di)?\s*(\d{1,3})\s*moduli/gi, m => +m[1] >= 5 && +m[1] <= 150 ? +m[1] : 0);
    out.tipi = uno(/(?:^|[^\d.,x])([1-6])\s*[xV]\s*(\d{1,3})(?![\dx.,])/gm, m => +m[2] >= 5 && +m[2] <= 150 ? m[1] + 'x' + +m[2] : '');
    const s = /(\d{1,2})\s*moduli\s*(?:in serie|per stringa|cad|\/\s*stringa)|string(?:a|he)\s*(?:da|di|:)?\s*(\d{1,2})\s*moduli/i.exec(t); if (s) out.stringa = +(s[1] || s[2]);
    const marca = x => { for (const m of [...MARCHE].sort((a, c) => c.length - a.length)) { const g = new RegExp('(?:^|[^A-Za-z])' + m.replace(/ /g, '\\s*') + '(?![A-Za-z])', /^(REC|LG|GCL|AIKO|Sharp|Trina|Chint|Risen|Waaree)$/.test(m) ? '' : 'i').exec(x); if (g) return [m, g]; } return null; };
    const tip = /(?:tipologia|tipo|modello)\s*(?:di\s*)?modul[oi]\s*:?\s*([^\n]{3,80})/i.exec(t), riga = tip && tip[1].split(/\t{1}(?=\D)/).filter(Boolean)[0], a = (riga && marca(riga)) || marca(t); if (a) out.marca = a[0] === 'JinkoSolar' ? 'Jinko' : a[0] === 'Trina' ? 'Trina Solar' : a[0];
    if (riga && marca(riga)) { const g = marca(riga)[1]; const x = riga.slice(g.index + g[0].length).replace(/\d{3,4}\s*[x×]\s*\d{3,4}(\s*[x×]\s*\d{2})?(\s*mm)?/i, ' ').replace(/[-–\s]*\b\d{3}\s*Wp?\b.*$/i, '').replace(/(\s+da)+\s*$/i, '').replace(/\s+/g, ' ').replace(/^[\s:–-]+|[\s:–-]+$/g, ''); if (x.length > 2) out.modello = x.slice(0, 60); }
    if (!out.modello) { const m = uno(/(?:^|[\s:"“(])([A-Z][A-Z0-9]{1,}[A-Z0-9./-]*\d[A-Z0-9./-]*)(?=$|[\s,;)"”])/gm, m => { const x = m[1].replace(/[./-]+$/, ''); return x.length >= 7 && x.length <= 32 && /-|\//.test(x) && out.w && x.includes(String(out.w)) ? x : ''; }); if (m.length) out.modello = m[0]; }
    return out;
  }
  /* pagina con più moduli */
  async function leggi(file, avanza) {
    const pdf = await apri(file); let best = null, img = 0; const N = Math.min(pdf.numPages, 12);
    for (let n = 1; n <= N; n++) { if (avanza) avanza(n, N); const pag = await pdf.getPage(n), d = await disegni(pag), c = candidati(d); img = Math.max(img, d.img); if (c.length && (!best || c[0].n > best.cand[0].n)) best = { pdf, n, cand: c, w: d.w, h: d.h }; pag.cleanup(); }
    const t = await testo(pdf); if (!best) throw chiaro(img > .3 || !t.trim() ? $T('Questo PDF è una scansione o una foto: dentro non ci sono le linee del disegno. Serve il PDF esportato dal programma di disegno (di solito AutoCAD); chiedilo a chi ha fatto il progetto.') : $T('In questo PDF non trovo moduli disegnati. Controlla che sia il layout generale con la posizione dei moduli.'));
    const l = { ...best, dati: dati(t), pagine: pdf.numPages }; scegli(l, [l.dati]); return l;
  }
  const leggiSuf = async file => { const t = await testo(await apri(file)); if (t.replace(/\s/g, '').length < 40) throw chiaro($T('Il SUF non contiene testo leggibile (scritte trasformate in linee, o scansione). Scrivi i dati del modulo nella scheda Impianto.')); return dati(t); };
  /* il layout con sopra, in evidenza, i moduli riconosciuti */
  async function anteprima(l, c, tela, larg) {
    const pag = await l.pdf.getPage(l.n), k = larg / l.w; tela.width = larg; tela.height = Math.round(l.h * k); const x = tela.getContext('2d');
    if (!l.foto) { const f = document.createElement('canvas'); f.width = tela.width; f.height = tela.height; l.foto = pag.render({ canvasContext: f.getContext('2d'), viewport: pag.getViewport({ scale: k }) }).promise.then(() => f); } x.drawImage(await l.foto, 0, 0);
    x.fillStyle = 'rgba(23,179,232,.55)'; for (const r of c.el) { x.save(); x.translate(r.x * k, r.y * k); x.rotate(r.t); x.fillRect(-r.a * k / 2, -r.b * k / 2, r.a * k, r.b * k); x.restore(); }
  }
  // Che documento è: 'suf', 'suf?' (forse), 'lay' oppure '' (non si capisce). Decidono le scritte, poi il nome del file.
  const tipo = async file => { const t = await testo(await apri(file)).catch(() => ''), n = file.name, uni = /unifilar|single[\s-]?line/i.test(t), lay = /lay[\s-]?out|planimetri|disposizione/i.test(t), ns = /unifilar|single[\s_-]?line|(^|[^a-z])(suf|sld)([^a-z]|$)/i.test(n), nl = /lay[\s_-]?out|planim|(^|[^a-z])lyg([^a-z]|$)/i.test(n);
    return uni ? nl && !ns ? 'lay' : ns || !lay ? 'suf' : 'suf?' : lay ? 'lay' : ns && !nl ? 'suf?' : nl && !ns ? 'lay' : ''; };
  return { tipo, leggi, leggiSuf, scegli, componi, anteprima, dati };
})();
