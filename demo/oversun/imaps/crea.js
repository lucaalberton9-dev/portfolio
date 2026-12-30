/* Editor delle mappe: zone fatte di file, tavoli e moduli, con anteprima, e seriali da Excel o CSV.
   La mappa salvata contiene il "progetto" (zone, file, tavoli), così si può modificare: i numeri dei tavoli già salvati non cambiano mai,
   perché schede, rilevazioni e lavori li usano come indirizzo. */
(() => {
  'use strict';
  const OV = parent.OV, L = 'ABCDEF', U = 5.5;   // unità del disegno per metro
  const LIM = { file: [1, 300], tav: [1, 200], mod: [1, 150], nr: [1, 6], passoF: [0, 60], passoT: [0, 60], x: [-3000, 6000], y: [-3000, 6000], r: [0, 1000] }, MAXT = 4000, MAXM = 60000;
  const NORD = [['', $T('Non lo so')], ['0', $T('In alto')], ['45', $T('In alto a destra')], ['90', $T('A destra')], ['135', $T('In basso a destra')], ['180', $T('In basso')], ['225', $T('In basso a sinistra')], ['270', $T('A sinistra')], ['315', $T('In alto a sinistra')]];
  let P = null, sel = null, zona = 0, scheda = 'dati', indietro = [], vista = null, timer, occupato = false, impianti = [], foglio = null, ripresa = false, cambiata = false, aperte = false;
  const n1 = x => Number(x).toLocaleString($T.loc), dim = () => P.info.orizz ? [12.2, 6.2, 12.5, 6.5] : [6.2, 12.2, 6.5, 13];
  const NR = (z, t) => t.q || z.nr;   // file di moduli del tavolo
  const nuovoTav = c => ({ c, n: null }), nuovaZona = (nome, x, y) => ({ nome, nr: 2, passoF: 4, passoT: 0.5, x, y, file: Array.from({ length: 6 }, () => ({ r: 0, tav: Array.from({ length: 4 }, () => nuovoTav(14)) })) });
  const vuoto = () => ({ v: 1, id: null, ver: null, info: { imp: '', cliente: '', impianto: '', localita: '', kwp: '', marca: '', modello: '', w: '', orizz: false, nord: '', coord: '' }, num: { o: 'sx', v: 'alto' }, prossimo: 1, zone: [nuovaZona($T('Zona 1'), 0, 0)] });

  /* ---------- calcoli ---------- */
  const tavoli = () => P.zone.flatMap(z => z.file.flatMap(f => f.tav.filter(t => !t.v)));
  function numera() {
    let nf = 0, nt = 0; const tutti = tavoli();
    if (P.id) P.prossimo = Math.max(P.prossimo, ...tutti.map(t => (t.n || 0) + 1));
    for (const z of P.zone) for (const f of P.num.v === 'basso' ? [...z.file].reverse() : z.file) {
      const pieni = f.tav.filter(t => !t.v); if (!pieni.length) { f.n = null; continue; } f.n = ++nf;
      const giro = P.num.o === 'dx' || (P.num.o === 'serp' && nf % 2 === 0) ? [...pieni].reverse() : pieni;
      giro.forEach((t, i) => { t.k = i + 1; if (!P.id) t.n = ++nt; else if (!t.n) t.n = P.prossimo++; });
    }
  }
  function geometria() {
    const [, , px, py] = dim(), out = [];
    // z.l: zona nata da un layout, ogni tavolo ha la sua posizione (p); quelli aggiunti dopo si accodano
    P.zone.forEach((z, iz) => { let y = z.y, fondo = 0; if (z.l) for (const f of z.file) for (const t of f.tav) if (t.p) fondo = Math.max(fondo, t.p[1] + NR(z, t) * py);
      z.file.forEach((f, i) => { let x = z.l ? z.x : z.x + f.r * U; if (z.l) { const g = f.tav.find(t => t.p); if (g) y = z.y + g.p[1]; else { y = z.y + fondo + 4 * U; fondo += 4 * U + z.nr * py; } }
        f.tav.forEach((t, k) => { const nr = NR(z, t); let y0 = y; if (z.l && t.p) { x = z.x + t.p[0]; y0 = y = z.y + t.p[1]; } out.push({ z, iz, f, i, t, k, nr, x0: x + px / 2, x1: x + px / 2 + (t.c - 1) * px, y0: y0 + py / 2, y1: y0 + py / 2 + (nr - 1) * py }); x += t.c * px + z.passoT * U; });
        if (!z.l) y += z.nr * py + z.passoF * U; }); });
    return out;
  }
  const conta = () => { let t = 0, m = 0, s = 0; for (const z of P.zone) for (const f of z.file) for (const x of f.tav) if (!x.v) { t++; m += x.c * NR(z, x); if (x.s) s += x.s.slice(0, NR(z, x)).reduce((a, r) => a + r.slice(0, x.c).filter(Boolean).length, 0); } return { t, m, s }; };
  const num = s => { s = String(s).trim().replace(/\s/g, ''); if ($T.en) s = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'); else if (/,/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const n = Number(s); return s !== '' && Number.isFinite(n) ? n : null; };
  const potenza = k => k >= 1000 ? (k / 1000).toLocaleString('it', { maximumFractionDigits: 2 }) + ' MWp' : k.toLocaleString('it', { maximumFractionDigits: 1 }) + ' kWp';
  const coordinate = s => { const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(s); return m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180 ? { lat: +m[1], lon: +m[2] } : null; };
  // moduli con una scheda (o segnalati) che la mappa modificata non avrebbe più
  function persi() {
    if (!P.id) return []; const m = new Map(); for (const z of P.zone) for (const f of z.file) for (const t of f.tav) if (!t.v) m.set(t.n, [t.c, NR(z, t)]);
    const chiavi = new Set(CUR.attivita.flatMap(a => a.mods.map(x => keyOf(x.tav, x.col, x.pos)))); for (const [k, f] of Object.entries(FIELD)) { chiavi.add(k); if (f && f.spostato_a) chiavi.add(f.spostato_a); }
    return [...chiavi].filter(k => { const x = /^T(\d+)-C(\d+)-([A-F])$/.exec(k); if (!x) return false; const d = m.get(+x[1]); return !d || +x[2] > d[0] || L.indexOf(x[3]) >= d[1]; });
  }
  /* ---------- annulla e bozza ---------- */
  const copia = zz => zz.map(z => ({ ...z, file: z.file.map(f => ({ ...f, tav: f.tav.map(t => ({ ...t })) })) }));
  const segna = () => { indietro.push({ zone: copia(P.zone), num: { ...P.num }, prossimo: P.prossimo }); if (indietro.length > 40) indietro.shift(); };
  const chiave = id => 'ov-bozza:' + OV.stato.azienda.id + ':' + OV.stato.io.id + ':' + (id || 'nuova');
  function bozza() { cambiata = true; clearTimeout(timer); timer = setTimeout(scriviBozza, 700); }
  function scriviBozza() { clearTimeout(timer); if (P && cambiata) try { localStorage.setItem(chiave(P.id), JSON.stringify(P)); } catch { } }
  addEventListener('pagehide', scriviBozza);
  const leggiBozza = id => { try { const b = JSON.parse(localStorage.getItem(chiave(id))); return b && b.v === 1 && Array.isArray(b.zone) ? b : null; } catch { return null; } };

  /* ---------- finestra ---------- */
  const R = document.createElement('section'); R.id = 'crea'; R.hidden = true; R.setAttribute('role', 'dialog'); R.setAttribute('aria-modal', 'true'); R.setAttribute('aria-labelledby', 'cr-h');
  R.innerHTML = $T.t`<div class="cr-top"><h2 id="cr-h"></h2><span id="cr-tot" role="status"></span><button class="btn" type="button" id="cr-ind">Annulla modifica</button><button class="btn" type="button" id="cr-x">Chiudi</button><button class="btn primary" type="button" id="cr-ok">Salva mappa</button></div>
    <div class="cr-corpo"><div class="cr-pan"><div class="cr-tab" role="tablist">${[['doc', $T('Documenti')], ['dati', $T('Impianto')], ['tavoli', $T('Tavoli')], ['seriali', $T('Seriali')]].map(([k, t]) => `<button type="button" role="tab" id="cr-t-${k}" data-s="${k}" aria-controls="cr-p">${t}</button>`).join('')}</div>
      <div id="cr-p" role="tabpanel"></div><p id="cr-msg" class="cr-msg" role="alert" hidden></p></div>
      <div class="cr-dis"><svg id="cr-svg" role="img" aria-label="Anteprima della mappa"></svg><div class="cr-zoom"><button class="btn" type="button" data-zoom="1.3" aria-label="Riduci">−</button><button class="btn" type="button" data-zoom="0" aria-label="Mostra tutto">Tutto</button><button class="btn" type="button" data-zoom="0.77" aria-label="Ingrandisci">+</button></div><p class="cr-aiuto" id="cr-aiuto"></p></div></div>`;
  document.body.append(R);
  const q = s => R.querySelector(s), S = q('#cr-svg'), dice = (t, ok) => { const m = q('#cr-msg'); m.textContent = t || ''; m.hidden = !t; m.classList.toggle('bene', !!ok); if (t) m.scrollIntoView({ block: 'nearest' }); };
  const inp = (k, t, v, o = {}) => `<label class="f${o.largo ? ' largo' : ''}"><span>${t}${o.req ? ' <span class="req">*</span>' : ''}</span><input data-k="${k}" value="${esc(String(v ?? ''))}" autocomplete="off" ${o.a || ''}></label>`;
  const sceltaK = (k, t, v, op, a = '') => `<label class="f${/largo/.test(a) ? ' largo' : ''}"><span>${t}</span><select data-k="${k}" ${a.replace('largo', '')}>${op.map(([x, y]) => `<option value="${esc(x)}"${String(x) === String(v) ? ' selected' : ''}>${esc(y)}</option>`).join('')}</select></label>`;
  const nInt = (k, t, v, l) => inp(k, t, $T.en ? String(v) : String(v).replace('.', ','), { a: `inputmode="${/passo|\.r$|\.x$|\.y$/.test(k) ? 'decimal' : 'numeric'}" data-l="${l}"` });
  /* ---------- documenti: dal layout e dal SUF alla mappa ---------- */
  let D = null; const docVuoto = () => ({ file: {}, tipo: {}, avviso: '', lay: null, suf: null, c: 0, o: {}, nord: '', m: null, stato: {}, nomi: {} });
  const dati = () => [D.lay && D.lay.dati, D.suf].filter(Boolean);
  // il numero di moduli scritto nei documenti (o ricavato da kWp e W) più vicino a quello trovato
  const vicinoA = n => { const v = dati().flatMap(x => [x.moduli, ...(x.tutti || []).filter(m => m > .9 * n && m < 1.1 * n)]); for (const a of dati()) for (const b of dati()) if (a.kwp && b.w) { const x = a.kwp * 1000 / b.w; if (Math.abs(x - Math.round(x)) < .02) v.push(Math.round(x)); } return v.filter(Boolean).sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0]; };
  function esitoDoc() {
    if (!D.m) return ''; const c = conta(), d = vicinoA(c.m), k = D.lay.cand[D.c], S = D.m.salti, diff = d ? c.m - d : 0, i = P.info;
    return $T.t`<div class="cr-esito${d && Math.abs(diff) > d * .02 ? ' att' : ''}"><b>${n1(c.m)} moduli in ${n1(c.t)} tavoli</b><span>${!d ? $T('Nei documenti non trovo il numero di moduli: confrontalo tu.') : !diff ? $T('È lo stesso numero scritto nei documenti.') : $T.t`Nei documenti ne sono scritti ${n1(d)}: ${diff < 0 ? n1(-diff) + $T(' in meno') : n1(diff) + $T(' in più')}.`}</span>${[i.marca, i.modello, i.w && i.w + ' W'].some(Boolean) ? `<span>${esc([i.marca, i.modello, i.w && i.w + ' W'].filter(Boolean).join(' '))}${i.kwp ? ', ' + esc(i.kwp) + ' kWp' : ''}</span>` : ''}</div>
      <figure class="cr-conf"><canvas id="cr-tela" role="img" aria-label="Il layout con i moduli riconosciuti in evidenza"></canvas><figcaption class="hint">In azzurro i moduli riconosciuti nel tuo layout. A destra la mappa che ne esce.</figcaption></figure>
      ${D.m.aggiunti ? $T.t`<p class="hint">${n1(D.m.aggiunti)} moduli sono coperti da altre linee del disegno: li ho aggiunti dove il vuoto è largo esattamente un modulo.</p>` : ''}
      ${D.m.fuori ? $T.t`<p class="hint">Ho lasciato fuori ${n1(D.m.fuori)} rettangoli lontani dal campo, di solito simboli della legenda.</p>` : ''}
      <details id="cr-reg"${D.reg ? ' open' : ''}><summary>Qualcosa non torna?</summary><div class="cr-g">
      ${D.lay.cand.length > 1 ? $T.t`<label class="f largo"><span>Il modulo nel disegno è</span><select data-doc="c">${D.lay.cand.map((x, n) => $T.t`<option value="${n}"${n === D.c ? ' selected' : ''}>${x.tipo === 'tav' ? $T.t`dentro ${n1(x.n)} tavoli disegnati interi` : $T.t`il rettangolo ripetuto ${n1(x.n)} volte`} (${n1(Math.round(x.L * 10) / 10)} × ${n1(Math.round(x.S * 10) / 10)} punti)</option>`).join('')}</select></label>` : ''}
      ${k.tipo === 'tav' ? $T.t`<label class="f"><span>Moduli in larghezza</span><input data-doc="lar" inputmode="numeric" value="${D.o.lar || k.lar || ''}"></label><label class="f"><span>File di moduli</span><input data-doc="nr" inputmode="numeric" value="${D.o.nr || k.nr || 2}"></label>` : S.length > 1 ? $T.t`<label class="f largo"><span>Dove finisce un tavolo</span><select data-doc="salto">${S.map((x, n) => $T.t`<option value="${n}"${n === D.m.salto ? ' selected' : ''}>${n1(x.n)} tavoli: stacchi oltre ${n1(Math.max(.05, Math.round(x.m * 20) / 20))} m circa</option>`).join('')}</select></label>` : ''}
      </div><p class="hint">I singoli tavoli si correggono nella scheda Tavoli, toccandoli nel disegno.</p></details>
      <label class="f"><span>Dove sta il nord nel layout</span><select data-doc="nord">${NORD.map(([x, y]) => `<option value="${x}"${x === D.nord ? ' selected' : ''}>${y}</option>`).join('')}</select></label>`;
  }
  function riempi() { // i dati letti riempiono solo i campi vuoti o quelli riempiti da una lettura precedente
    const c = D.m ? conta().m : 0, v = dati().sort((a, b) => (!!b.certo - !!a.certo) || Math.abs((a.moduli || 0) - c) - Math.abs((b.moduli || 0) - c)), i = P.info, S = D.scritti = D.scritti || {};
    for (const k of Object.keys(S)) if (i[k] === S[k]) { i[k] = ''; delete S[k]; }
    const metti = (k, x) => { if (x === undefined || x === '') return; x = typeof x === 'number' && !$T.en ? String(x).replace('.', ',') : x; if (!i[k] || i[k] === S[k]) i[k] = S[k] = x; }, primo = k => (v.find(x => x[k]) || {})[k];
    metti('kwp', primo('kwp')); metti('w', primo('w')); metti('marca', primo('marca')); metti('modello', primo('modello'));
  }
  function nordDoc() { P.info.nord = D.nord === '' ? '' : String(Math.round(((+D.nord - (D.m ? D.m.giro : 0)) % 360 + 360) % 360)); }
  function daLayout() {
    const m = LAYOUT.componi(D.lay.cand[D.c], { ...D.o, tipi: D.lay.dati.tipi, pezzi: D.lay.dati.pezzi, dich: vicinoA(D.lay.cand[D.c].n) }); if (!m) return dice($T('Con questa scelta non riconosco nessun tavolo.'));
    segna(); D.m = m; P.zone = m.zone; P.info.orizz = m.orizz; zona = 0; sel = null; const tr = troppi(); if (tr) { D.m = null; annullaUltima(); return dice(tr); } riempi(); nordDoc(); rifai(); tutto();
  }
  async function tela() { const t = q('#cr-tela'); if (!t || !D.lay) return; const chi = D.lay.cand[D.c]; try { const c = document.createElement('canvas'); await LAYOUT.anteprima(D.lay, chi, c, 1400); const x = q('#cr-tela'); if (x && D.lay.cand[D.c] === chi) { x.width = c.width; x.height = c.height; x.getContext('2d').drawImage(c, 0, 0); } } catch (e) { console.warn(e); } }
  let coda = Promise.resolve();
  function allegaFile(quale, lista) { // uno o due PDF: ognuno va al posto giusto, anche se allegato nell'altro riquadro
    const l = [...lista].filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf').slice(0, 2), mio = D; if (!l.length) return dice($T('Serve un file PDF.')); dice(''); D.avviso = '';
    coda = coda.then(async () => { if (mio !== D) return; if (l.length === 1) return apriDoc(quale, l[0]); D.file = {}; D.tipo = {}; await apriDoc('lay', l[0]); await apriDoc(D.file.lay ? 'suf' : 'lay', l[1]); if (D.file.lay && D.file.suf) D.avviso = ''; if (mio === D && scheda === 'doc') pannello(); }).catch(e => console.warn(e));
  }
  async function apriDoc(quale, file, certo) {
    const mio = D, altro = quale === 'lay' ? 'suf' : 'lay', prima = [D.nomi[quale], D.stato[quale]]; D.nomi[quale] = file.name; D.stato[quale] = 'leggo'; if (scheda === 'doc') pannello(); await new Promise(r => setTimeout(r, 30));
    const t = await LAYOUT.tipo(file).catch(() => ''); if (mio !== D) return; const af = D.file[altro], at = D.tipo[altro] || '', suf = t.startsWith('suf');
    if (!certo && quale === 'lay' && t === 'suf' && af && at === 'suf') { D.stato.lay = $T('err:Questo è uno schema unifilare, non il layout. Allega il PDF con la disposizione dei moduli.'); if (scheda === 'doc') pannello(); return; }
    if (!certo && (quale === 'lay' ? t === 'suf' || suf && af && !at.startsWith('suf') : !af && (t === 'lay' || !suf && D.tipo.suf === 'suf') || !suf && at.startsWith('suf'))) {
      [D.nomi[quale], D.stato[quale]] = prima; const vecchio = af; await apriDoc(altro, file, 1); if (vecchio && mio === D) await apriDoc(quale, vecchio, 1); if (mio !== D) return;
      D.avviso = vecchio ? $T('I due file erano invertiti: li ho rimessi al posto giusto.') : quale === 'lay' ? $T('Quello che hai allegato è lo schema unifilare: l\'ho messo nel riquadro del SUF.') + (D.file.lay ? '' : $T(' Ora allega il layout.')) : $T('Quello che hai allegato è il layout: l\'ho messo nel suo riquadro.') + (D.file.suf ? '' : $T(' Se hai il SUF, allega anche quello.'));
      if (scheda === 'doc') pannello(); return;
    }
    D.file[quale] = file; D.tipo[quale] = t; if (!certo && quale === 'lay' && suf) D.avviso = $T('Questo file sembra uno schema unifilare: controlla che sia davvero il layout.');
    try {
      if (quale === 'lay') { const l = await LAYOUT.leggi(file, (n, N) => { const s = q('[data-stato="lay"]'); if (s) s.textContent = N > 1 ? $T.t`Leggo la pagina ${n} di ${N}…` : $T('Cerco i moduli nel disegno…'); }); if (mio !== D) return; D.lay = l; } else { const s = await LAYOUT.leggiSuf(file); if (mio !== D) return; D.suf = s; }
      D.stato[quale] = 'ok'; if (D.lay) { LAYOUT.scegli(D.lay, dati()); if (quale === 'lay' || !D.toccato) { D.c = 0; D.o = {}; daLayout(); } } riempi(); bozza();
    } catch (e) { if (mio !== D) return; console.warn(e); D.stato[quale] = 'err:' + (e.chiaro || $T('Non riesco a leggere questo file.')); if (quale === 'lay' && !D.m) D.lay = null; }
    if (scheda === 'doc') pannello(); disegna();
  }
  const allega = (k, t, nota) => { const s = D.stato[k] || ''; return `<label class="cr-alleg${s === 'ok' ? ' ok' : s.startsWith('err') ? ' ko' : ''}"><input type="file" accept="application/pdf,.pdf" multiple data-alleg="${k}"${s === 'leggo' ? ' disabled' : ''}><b>${t}</b><span data-stato="${k}" role="status">${s === 'leggo' ? $T('Leggo il file…') : s.startsWith('err') ? esc(s.slice(4)) : s === 'ok' ? esc(D.nomi[k]) : nota}</span></label>`; };
  const PAN = {
    doc() {
      return inp('info.impianto', $T('Nome impianto'), P.info.impianto, { req: 1, a: 'maxlength="80"' }) + inp('info.cliente', $T('Cliente'), P.info.cliente, { req: 1, a: 'maxlength="80" list="dl-clienti"' })
        + $T.t`<div class="largo cr-due">${allega('lay', $T('Allega layout'), $T('Il PDF con la disposizione dei moduli'))}${allega('suf', $T('Allega SUF'), $T('Lo schema unifilare, per i dati del modulo'))}</div>
        <p class="hint largo">Puoi anche trascinarli qui insieme. I due PDF vengono letti qui, sul tuo dispositivo: non vengono caricati online.</p>${D.avviso ? `<p class="largo cr-avviso" role="status">${esc(D.avviso)}</p>` : ''}<div class="largo" id="cr-esito">${esitoDoc()}</div>
        <div class="largo cr-riga"><button class="btn" type="button" data-s="tavoli">${D.m ? $T('Ritocca i tavoli') : $T('Non ho il layout: disegno io')}</button>${D.m ? $T('<button class="btn" type="button" data-s="seriali">Aggiungi i seriali</button>') : ''}</div>`;
    },
    dati() {
      const i = P.info;
      return (P.id ? '' : `${sceltaK('info.imp', $T('Impianto'), i.imp, [['', $T('Nuovo impianto')], ...impianti.map(x => [x.id, x.nome + (x.localita ? ' · ' + x.localita : '')])], 'largo')}<p class="hint largo">${i.imp ? $T('La mappa si collega a questo impianto del PLANNER.') : $T('L\'impianto si aggiunge anche all\'elenco del PLANNER.')}</p>`)
        + inp('info.impianto', $T('Nome impianto'), i.impianto, { req: 1, a: 'maxlength="80"' }) + inp('info.cliente', $T('Cliente'), i.cliente, { req: 1, a: 'maxlength="80" list="dl-clienti"' }) + inp('info.localita', $T('Località'), i.localita, { a: 'maxlength="80"' }) + inp('info.kwp', $T('Potenza (kWp)'), i.kwp, { a: 'inputmode="decimal"' })
        + $T('<h3 class="largo">Modulo installato</h3>') + inp('info.marca', $T('Marca'), i.marca, { a: 'maxlength="60"' }) + inp('info.modello', $T('Modello'), i.modello, { a: 'maxlength="60"' }) + inp('info.w', $T('Potenza (W)'), i.w, { a: 'inputmode="numeric"' })
        + sceltaK('info.orizz', $T('Montaggio'), i.orizz ? '1' : '', [['', $T('Verticale')], ['1', $T('Orizzontale')]])
        + $T('<h3 class="largo">Orientamento e posizione</h3>') + sceltaK('info.nord', $T('Dove sta il nord nella mappa'), i.nord, NORD.some(([x]) => x === String(i.nord)) ? NORD : [...NORD, [i.nord, i.nord + $T('° in senso orario dall\'alto')]]) + inp('info.coord', $T('Coordinate'), i.coord, { a: $T('placeholder="es. 45.1234, 11.5678" maxlength="60"') })
        + $T('<p class="hint largo">Le coordinate servono per il pulsante Satellite: in Google Maps premi con il tasto destro sull\'impianto e copia i due numeri.</p><div class="largo"><button class="btn primary" type="button" data-s="tavoli">Avanti: tavoli</button></div>');
    },
    tavoli() {
      const z = P.zone[zona], f0 = z.file[0], u = z.file.every(f => f.tav.length === f0.tav.length), m = new Set(z.file.flatMap(f => f.tav.map(t => t.c)));
      return $T.t`<div class="largo cr-zone" role="group" aria-label="Zone">${P.zone.map((x, i) => `<button type="button" class="btn" data-zona="${i}" aria-pressed="${i === zona}">${esc(x.nome)}</button>`).join('')}<button type="button" class="btn" data-fa="zona+">+ Zona</button></div>`
        + inp('z.nome', $T('Nome della zona'), z.nome, { largo: 1, a: 'maxlength="40"' })
        + nInt('z.file', $T('File di tavoli'), z.file.length, 'file') + nInt('z.tav', $T('Tavoli per fila') + (u ? '' : $T(' (varia)')), f0.tav.length, 'tav') + nInt('z.mod', $T('Moduli in larghezza') + (m.size > 1 ? $T(' (varia)') : ''), f0.tav[0].c, 'mod') + nInt('z.nr', $T('File di moduli per tavolo'), z.nr, 'nr')
        + (z.l ? '' : nInt('z.passoF', $T('Spazio tra le file (m)'), z.passoF, 'passoF') + nInt('z.passoT', $T('Spazio tra i tavoli (m)'), z.passoT, 'passoT')) + nInt('z.x', $T('Zona: metri da sinistra'), Math.round(z.x / U), 'x') + nInt('z.y', $T('Zona: metri dall\'alto'), Math.round(z.y / U), 'y')
        + $T.t`<div class="largo cr-riga"><button type="button" class="btn" data-fa="zona2">Duplica zona</button>${P.zone.length > 1 ? $T('<button type="button" class="btn" data-fa="zona-">Elimina zona</button>') : ''}</div><div class="largo" id="cr-sel"></div>${z.l ? '' : $T.t`
        <details class="largo" id="cr-righe"${aperte ? ' open' : ''}><summary>File tutte diverse? Scrivile come testo</summary><p class="hint">Una riga per ogni fila di tavoli, con i moduli in larghezza di ogni tavolo. Puoi incollarle da Excel. <b>12m</b> all'inizio fa rientrare la fila di 12 metri; <b>(24)</b> lascia vuoto un posto da 24 moduli.</p>
        <textarea id="cr-testo" rows="8" spellcheck="false" aria-label="Moduli di ogni tavolo, una riga per fila">${esc(testoFile(z))}</textarea><button type="button" class="btn" data-fa="righe">Applica</button></details>`}`
        + (P.id ? $T('<p class="hint largo">I tavoli già salvati tengono il loro numero; quelli nuovi prendono i numeri successivi.</p>') : $T('<h3 class="largo">Numerazione</h3>') + sceltaK('num.v', $T('La fila 1 è'), P.num.v, [['alto', $T('In alto')], ['basso', $T('In basso')]]) + sceltaK('num.o', $T('I tavoli si contano'), P.num.o, [['sx', $T('Da sinistra')], ['dx', $T('Da destra')], ['serp', $T('A serpentina')]]))
        + $T('<p class="hint largo">Inseguitori: disegna ogni asse come una fila orizzontale e indica nella scheda Impianto dove sta il nord.</p><div class="largo"><button class="btn primary" type="button" data-s="seriali">Avanti: seriali</button></div>');
    },
    seriali() {
      const c = conta();
      return $T.t`<p class="largo cr-p">${c.s ? $T.t`<b>${n1(c.s)}</b> moduli su ${n1(c.m)} hanno il seriale.` : $T('I seriali sono facoltativi: puoi salvare la mappa adesso e caricarli in un secondo momento.')}</p>
        <div class="largo cr-riga"><button type="button" class="btn" data-fa="modello">Scarica il foglio da compilare</button></div><p class="hint largo">Un foglio Excel con una riga per ogni modulo: incolla i seriali nell'ultima colonna e ricaricalo qui sotto. Se hai già un registro tuo, caricalo direttamente e indica quali colonne usare.</p>
        <label class="f largo"><span>Foglio con i seriali (.xlsx o .csv)</span><input type="file" id="cr-file" accept=".xlsx,.csv,.txt"></label><div class="largo cr-abb" id="cr-abb"></div>`;
    }
  };
  function pannello() {
    q('#cr-p').innerHTML = PAN[scheda](); R.querySelectorAll('[role=tab]').forEach(b => { b.setAttribute('aria-selected', String(b.dataset.s === scheda)); if (b.dataset.s === 'doc') b.hidden = !!P.id; }); if (scheda === 'doc') tela(); q('#cr-p').setAttribute('aria-labelledby', 'cr-t-' + scheda);
    q('#cr-aiuto').textContent = attesa() ? $T('La mappa compare qui appena alleghi il layout.') : scheda === 'tavoli' ? $T('Tocca un tavolo per cambiarlo. Trascina la zona scelta per spostarla, lo sfondo per muoverti.') : ''; if (scheda === 'tavoli') scelta(); if (scheda === 'seriali') abbina();
  }
  function scelta() {
    const b = q('#cr-sel'); if (!b) return; if (!sel || sel.z !== zona) { b.innerHTML = $T('<p class="hint">Per le eccezioni (tavoli più corti, file più brevi, ostacoli) tocca un tavolo nel disegno.</p>'); return; }
    const z = P.zone[zona], f = z.file[sel.i], t = f.tav[sel.k];
    b.innerHTML = $T.t`<h3>${t.v ? $T('Posto vuoto') : $T('Tavolo T') + t.n}${f.n ? $T(' · fila ') + f.n : ''}</h3><div class="cr-g">${t.v ? '' : nInt('t.c', $T('Moduli in larghezza'), t.c, 'mod')}${nInt('f.tav', $T('Tavoli in questa fila'), f.tav.length, 'tav')}${z.l ? '' : nInt('f.r', $T('Rientro della fila (m)'), Math.round(f.r * 10) / 10, 'r')}</div>
      <div class="cr-riga"><button type="button" class="btn" data-fa="vuoto">${t.v ? $T('Rimetti il tavolo') : $T('Lascia il posto vuoto')}</button><button type="button" class="btn" data-fa="fila-"${z.file.length < 2 ? ' disabled' : ''}>Elimina la fila</button></div>`;
  }
  /* ---------- disegno ---------- */
  function limiti(g) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const t of g) { a = Math.min(a, t.x0); b = Math.min(b, t.y0); c = Math.max(c, t.x1); d = Math.max(d, t.y1); } return [a - 30, b - 24, c + 20, d + 20]; }
  function tutto() { const [a, b, c, d] = limiti(geometria()); vista = { x: a, y: b, w: c - a, h: d - b }; inquadra(); }
  function inquadra() { S.setAttribute('viewBox', `${vista.x} ${vista.y} ${vista.w} ${vista.h}`); }
  function disegna() {
    R.classList.toggle('attesa', attesa()); if (attesa()) { S.innerHTML = ''; q('#cr-tot').textContent = ''; q('#cr-ind').disabled = true; return; }
    numera(); const [mw, mh, px, py] = dim(), g = geometria(), c = conta(), fine = c.m <= 15000, nomi = c.t <= 1500; let s = '', r = '', t = ''; const visti = new Set();
    for (const e of g) {
      const x = e.x0 - mw / 2 - 1, y = e.y0 - mh / 2 - 1, w = e.x1 - e.x0 + mw + 2, h = e.y1 - e.y0 + mh + 2, scelto = sel && sel.z === e.iz && sel.i === e.i && sel.k === e.k;
      s += `<rect class="ct${e.t.v ? ' vu' : ''}${e.iz === zona && scheda === 'tavoli' ? ' qui' : ''}${scelto ? ' si' : ''}${e.t.s && scheda === 'seriali' ? ' ser' : ''}" data-t="${e.iz},${e.i},${e.k}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
      if (!e.t.v && fine) { for (let i = 1; i < e.t.c; i++) r += `M${e.x0 + (i - .5) * px} ${y}v${h}`; for (let i = 1; i < e.nr; i++) r += `M${x} ${e.y0 + (i - .5) * py}h${w}`; }
      if (!e.t.v && nomi) t += `<text class="cn" x="${(e.x0 + e.x1) / 2}" y="${y - 2}">T${e.t.n}</text>`;
      const kf = e.iz + '.' + e.i; if (!e.t.v && !visti.has(kf)) { visti.add(kf); t += `<text class="cf" x="${x - 4}" y="${(e.y0 + e.y1) / 2 + 3}">F${e.f.n}</text>`; }
    }
    S.innerHTML = s + `<path class="cg" d="${r}"/>` + t; const w = num(P.info.w), k = num(P.info.kwp), calc = w ? c.m * w / 1000 : 0;
    q('#cr-tot').textContent = $T.t`${n1(c.t)} tavoli, ${n1(c.m)} moduli${calc ? ', ' + $T.v(potenza(calc)) : ''}${calc && k && Math.abs(calc - k) / k > .02 ? $T.t` (dichiarati ${potenza(k)}: controlla)` : ''}`;
    q('#cr-tot').classList.toggle('att', !!(calc && k && Math.abs(calc - k) / k > .02)); q('#cr-ind').disabled = !indietro.length;
  }
  const attesa = () => scheda === 'doc' && !P.id && !D.m && !D.mano;   // non c'è ancora niente da mostrare
  const rifai = () => { bozza(); disegna(); };
  /* ---------- modifiche ---------- */
  const allunga = (a, n, crea) => { while (a.length > n) a.pop(); while (a.length < n) a.push(crea(a[a.length - 1])); };
  const troppi = () => { const c = conta(); return c.t > MAXT || c.m > MAXM ? $T.t`Una mappa può avere al massimo ${n1(MAXT)} tavoli e ${n1(MAXM)} moduli.` : ''; };
  function annullaUltima() { const b = indietro.pop(); if (!b) return; Object.assign(P, b); zona = Math.min(zona, P.zone.length - 1); if (sel && !(P.zone[sel.z] && P.zone[sel.z].file[sel.i] && P.zone[sel.z].file[sel.i].tav[sel.k])) sel = null; disegna(); tutto(); bozza(); pannello(); }
  function cambia(k, el) {
    dice(''); const z = P.zone[zona]; let v = el.value;
    if (k.startsWith('info.')) {
      const c = k.slice(5); P.info[c] = c === 'orizz' ? !!v : v;
      if (c === 'imp') { const i = impianti.find(x => x.id === v); if (i) { P.info.impianto = i.nome; P.info.localita = i.localita || ''; P.info.kwp = i.kw ? String(i.kw) : ''; } pannello(); q('[data-k="info.imp"]').focus(); }
      rifai(); if (c === 'orizz') tutto(); return;
    }
    if (k.startsWith('num.')) { segna(); P.num[k.slice(4)] = v; return rifai(); }
    if (k === 'z.nome') { z.nome = v.trim() || $T('Zona ') + (zona + 1); const b = q(`[data-zona="${zona}"]`); if (b) b.textContent = z.nome; return bozza(); }
    const lim = LIM[el.dataset.l], dec = /passo|\.r$/.test(k); let n = num(v); if (n === null || n < lim[0] || n > lim[1] || (!dec && !Number.isInteger(n))) { dice($T.t`${el.previousElementSibling.textContent}: serve un numero${dec ? '' : $T(' intero')} da ${n1(lim[0])} a ${n1(lim[1])}.`); el.setAttribute('aria-invalid', 'true'); return; }
    segna(); const come = t => t ? nuovoTav(t.c) : nuovoTav(14), f = sel && sel.z === zona && z.file[sel.i];
    if (k === 'z.file') allunga(z.file, n, f0 => ({ r: f0.r, tav: f0.tav.map(come) }));
    else if (k === 'z.tav') z.file.forEach(x => allunga(x.tav, n, come)); else if (k === 'z.mod') z.file.forEach(x => x.tav.forEach(t => { t.c = n; }));
    else if (k === 'f.tav') allunga(f.tav, n, come); else if (k === 'f.r') f.r = n; else if (k === 't.c') f.tav[sel.k].c = n;
    else if (k === 'z.x' || k === 'z.y') z[k.slice(2)] = n * U; else { z[k.slice(2)] = n; if (k === 'z.nr') z.file.forEach(x => x.tav.forEach(t => { delete t.q; })); }
    const tr = troppi(); if (tr) { annullaUltima(); return dice(tr); }
    if (sel && !(P.zone[sel.z].file[sel.i] && P.zone[sel.z].file[sel.i].tav[sel.k])) sel = null;
    rifai(); if (!/passo|z\.[xy]/.test(k)) tutto(); const id = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null; pannello(); if (id) { const x = q(`[data-k="${id}"]`); if (x) { x.focus(); if (x.select) x.select(); } }
  }
  /* file scritte come testo: "12m 28 28 (24) 26" */
  const testoFile = z => z.file.map(f => [f.r ? String(Math.round(f.r * 10) / 10).replace('.', ',') + 'm' : '', ...f.tav.map(t => t.v ? `(${t.c})` : t.c)].filter(x => x !== '').join(' ')).join('\n');
  function leggiFile(s) {
    const out = [], righe = s.replace(/\s+$/, '').split(/\r?\n/);
    for (let i = 0; i < righe.length; i++) {
      const no = t => ({ err: $T.t`Fila ${i + 1}: ${t}` }), f = { r: 0, tav: [] }, pezzi = righe[i].replace(/(\d)\s+m\b/gi, '$1m').split(/[\s;]+/).filter(Boolean);
      for (const x of pezzi) {
        let m; if ((m = /^(\d+(?:[.,]\d+)?)m$/i.exec(x))) { if (f.tav.length) return no($T('il rientro in metri va scritto all\'inizio.')); f.r = +m[1].replace(',', '.'); if (f.r > LIM.r[1]) return no($T.t`il rientro massimo è ${n1(LIM.r[1])} metri.`); }
        else if ((m = /^(\()?(\d+)(\))?$/.exec(x)) && !m[1] === !m[3]) { const c = +m[2]; if (c < LIM.mod[0] || c > LIM.mod[1]) return no($T.t`un tavolo ha da ${LIM.mod[0]} a ${LIM.mod[1]} moduli in larghezza, non ${c}.`); f.tav.push(m[1] ? { c, v: 1 } : { c }); }
        else return no($T.t`non capisco "${x.slice(0, 20)}".`);
      }
      if (!f.tav.length) return no($T('manca almeno un tavolo.')); if (f.tav.length > LIM.tav[1]) return no($T.t`al massimo ${LIM.tav[1]} tavoli.`); out.push(f);
    }
    return out.length > LIM.file[1] ? { err: $T.t`Al massimo ${LIM.file[1]} file per zona.` } : { file: out };
  }
  function applicaFile() {
    const e = leggiFile(q('#cr-testo').value); if (e.err) return dice(e.err); segna(); const z = P.zone[zona];
    // i tavoli che restano allo stesso posto tengono numero e seriali
    z.file = e.file.map((f, i) => { const era = z.file[i] || { tav: [] }; return { ...era, r: f.r, tav: f.tav.map((t, k) => { const x = { ...(era.tav[k] || { n: null }), c: t.c }; if (t.v) x.v = 1; else delete x.v; return x; }) }; });
    const tr = troppi(); if (tr) { annullaUltima(); return dice(tr); } sel = null; dice(''); rifai(); tutto(); pannello();
  }
  const AZ = {
    'zona+'() { segna(); const [a, , , d] = limiti(geometria()); P.zone.push(nuovaZona($T('Zona ') + (P.zone.length + 1), a + 30, d + 20)); zona = P.zone.length - 1; sel = null; },
    zona2() { segna(); const [, , , d] = limiti(geometria()), z = copia([P.zone[zona]])[0]; z.nome = (z.nome + $T(' copia')).slice(0, 40); z.y = d + 20; z.file.forEach(f => f.tav.forEach(t => { t.n = null; delete t.s; })); P.zone.push(z); zona = P.zone.length - 1; sel = null; },
    'zona-'() { segna(); P.zone.splice(zona, 1); zona = Math.max(0, zona - 1); sel = null; },
    vuoto() { segna(); const t = P.zone[zona].file[sel.i].tav[sel.k]; if (t.v) delete t.v; else t.v = 1; },
    'fila-'() { segna(); P.zone[zona].file.splice(sel.i, 1); sel = null; }
  };
  for (const n of ['dragover', 'drop']) R.addEventListener(n, e => { if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (n === 'drop' && scheda === 'doc' && !P.id) { const x = e.target.closest('.cr-alleg'), i = x && x.querySelector('[data-alleg]'); allegaFile(i ? i.dataset.alleg : D.file.lay ? 'suf' : 'lay', e.dataTransfer.files); } });
  // la finestra di scelta può restare aperta mentre il pannello si ridisegna: il file scelto arriva lo stesso
  R.addEventListener('click', e => { const i = e.target; if (i.dataset && i.dataset.alleg) i.onchange = v => { v.stopPropagation(); if (i.files.length) allegaFile(i.dataset.alleg, i.files); }; });
  R.addEventListener('change', e => { const w = e.target.dataset.doc; if (e.target.dataset.alleg) { if (e.target.files.length) allegaFile(e.target.dataset.alleg, e.target.files); return; }
    if (w) { D.toccato = 1; if (w === 'nord') { D.nord = e.target.value; nordDoc(); return bozza(); } const n = +e.target.value; if (w === 'c') { D.c = n; D.o = {}; } else { if (w !== 'salto' && !(n >= 1 && n <= (w === 'nr' ? 6 : 150))) return dice($T('Serve un numero ') + (w === 'nr' ? $T('da 1 a 6.') : $T('da 1 a 150.'))); D.o[w] = n; } dice(''); daLayout(); pannello(); const x = q(`[data-doc="${w}"]`); if (x) x.focus(); return; }
    const k = e.target.dataset.k; e.target.removeAttribute('aria-invalid'); if (k) cambia(k, e.target); else if (e.target.id === 'cr-file') apriFoglio(e.target.files[0]); else if (e.target.dataset.a) { const a = e.target.dataset.a; if (a === 'n') { foglio.n = +e.target.value; foglio.map = null; } else foglio.map[a] = a === 'locale' ? e.target.value === '1' : +e.target.value; abbina(); const x = q(`[data-a="${a}"]`); if (x) x.focus(); } });
  R.addEventListener('input', e => { const k = e.target.dataset.k; if (k && k.startsWith('info.') && e.target.tagName === 'INPUT') { P.info[k.slice(5)] = e.target.value; bozza(); } });
  R.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.s) { if (d.s === 'tavoli' && !P.id) D.mano = 1; scheda = d.s; dice(''); pannello(); disegna(); q('.cr-pan').scrollTop = 0; } else if (d.zona) { zona = +d.zona; sel = null; pannello(); disegna(); }
    else if (d.zoom) { if (+d.zoom) scala(+d.zoom); else tutto(); } else if (d.fa === 'modello') modello(); else if (d.fa === 'carica') caricaSeriali(); else if (d.fa === 'righe') applicaFile();
    else if (d.fa) { dice(''); AZ[d.fa](); const tr = troppi(); if (tr) { annullaUltima(); return dice(tr); } rifai(); if (/zona|fila/.test(d.fa)) tutto(); pannello(); }
  });
  R.addEventListener('toggle', e => { if (e.target.id === 'cr-righe') aperte = e.target.open; if (e.target.id === 'cr-reg') D.reg = e.target.open; }, true);
  q('#cr-ind').onclick = annullaUltima; q('#cr-x').onclick = chiudi; q('#cr-ok').onclick = salva;
  R.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); chiudi(); } if (e.key === 'Tab') { const f = [...R.querySelectorAll('button:not(:disabled),input,select,textarea,summary')].filter(x => x.offsetParent), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
  /* mouse e dita sul disegno */
  const punto = e => { const p = S.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(S.getScreenCTM().inverse()); };
  function scala(k, c) { c = c || { x: vista.x + vista.w / 2, y: vista.y + vista.h / 2 }; const w = Math.min(60000, Math.max(60, vista.w * k)); k = w / vista.w; vista = { x: c.x - (c.x - vista.x) * k, y: c.y - (c.y - vista.y) * k, w, h: vista.h * k }; inquadra(); }
  S.addEventListener('wheel', e => { e.preventDefault(); scala(e.deltaY > 0 ? 1.15 : .87, punto(e)); }, { passive: false });
  const dita = new Map(); let tr = null, pz = null;
  S.addEventListener('pointerdown', e => {
    dita.set(e.pointerId, e); S.setPointerCapture(e.pointerId);
    if (dita.size === 2) { const [a, b] = [...dita.values()]; if (tr && tr.mosso && tr.zona) { P.zone[zona].x = tr.zx; P.zone[zona].y = tr.zy; indietro.pop(); disegna(); } tr = null; pz = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1; return; }
    if (dita.size > 2) return; const r = e.target.closest('[data-t]'), t = r && r.dataset.t.split(',').map(Number), z = P.zone[zona];
    tr = { p: punto(e), cx: e.clientX, cy: e.clientY, t, zona: scheda === 'tavoli' && t && t[0] === zona, zx: z.x, zy: z.y, v: { ...vista } };
  });
  S.addEventListener('pointermove', e => {
    if (!dita.has(e.pointerId)) return; dita.set(e.pointerId, e);
    if (dita.size === 2 && pz) { const [a, b] = [...dita.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1; scala(pz / d, punto({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 })); pz = d; return; }
    if (!tr) return; if (!tr.mosso) { if (Math.hypot(e.clientX - tr.cx, e.clientY - tr.cy) < 6) return; tr.mosso = true; if (tr.zona) segna(); }
    const k = S.getScreenCTM().a, dx = (e.clientX - tr.cx) / k, dy = (e.clientY - tr.cy) / k;
    if (tr.zona) { const z = P.zone[zona]; z.x = Math.round((tr.zx + dx) / U) * U; z.y = Math.round((tr.zy + dy) / U) * U; if (!tr.f) tr.f = requestAnimationFrame(() => { if (tr) tr.f = 0; disegna(); }); } else { vista.x = tr.v.x - dx; vista.y = tr.v.y - dy; inquadra(); }
  });
  const fine = e => {
    if (!dita.delete(e.pointerId)) return; pz = null; if (!tr) return; const a = tr; tr = null;
    if (a.mosso) { if (a.zona) { rifai(); pannello(); } } else if (a.t && e.type === 'pointerup' && scheda === 'tavoli') { zona = a.t[0]; sel = { z: a.t[0], i: a.t[1], k: a.t[2] }; pannello(); disegna(); const b = q('#cr-sel'); if (b) b.scrollIntoView({ block: 'nearest' }); }
  };
  S.addEventListener('pointerup', fine); S.addEventListener('pointercancel', fine);

  /* ---------- seriali ---------- */
  function modello() {
    numera(); const righe = [[$T('Fila'), $T('Tavolo'), $T('Colonna'), $T('Riga'), $T('Seriale')]];
    for (const z of P.zone) for (const f of z.file) for (const t of f.tav) if (!t.v) for (let r = 0; r < NR(z, t); r++) for (let c = 0; c < t.c; c++) righe.push([f.n, t.n, c + 1, L[r], (t.s && t.s[r] && t.s[r][c]) || '']);
    const a = document.createElement('a'), u = URL.createObjectURL(FOGLI.scrivi($T('Seriali'), righe, [8, 9, 10, 8, 30])); a.href = u; a.download = $T.t`Seriali ${(P.info.impianto || ($T.en ? 'plant' : $T('impianto'))).replace(/[\\/:*?"<>|]/g, '-').trim()}.xlsx`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000);
  }
  const CAMPI = [['seriale', $T('Seriale'), /serial|matricol|^s\.?\/?n\.?$|barcode/i], ['tavolo', $T('Tavolo'), /tavol|tracker|^t$|table|vela/i], ['fila', $T('Fila di tavoli'), /^fila|filar|^row|^f$/i], ['colonna', $T('Colonna'), /colonn|^col|posizione oriz|^c$/i], ['riga', $T('Riga (A, B…)'), /^riga|^pos|^r$|livell/i]];
  async function apriFoglio(file) {
    foglio = null; abbina(); if (!file) return; q('#cr-abb').innerHTML = $T('<p class="hint">Leggo il foglio…</p>');
    try { const f = (await FOGLI.leggi(file)).filter(x => x.righe.some(r => r.length)); if (!f.length) throw new Error($T('Il foglio è vuoto.')); foglio = { f, n: Math.max(0, f.findIndex(x => x.righe.slice(0, 20).some(r => r.some(c => CAMPI[0][2].test(String(c).trim()))))), map: null }; abbina(); }
    catch (e) { console.warn(e); q('#cr-abb').innerHTML = `<p class="cr-msg">${esc(e.message || $T('Non riesco a leggere il file.'))}</p>`; }
  }
  function abbina() {
    const b = q('#cr-abb'); if (!b) return; if (!foglio) { b.innerHTML = ''; return; }
    const R0 = foglio.f[foglio.n].righe; if (!foglio.map) {
      let h = R0.slice(0, 20).findIndex(r => r.some(c => CAMPI[0][2].test(String(c).trim()))); if (h < 0) h = 0; const m = foglio.map = { h, locale: false }, t = (R0[h] || []).map(c => String(c).trim());
      for (const [k, , re] of CAMPI) m[k] = t.findIndex((x, i) => re.test(x) && !Object.values(m).slice(2).includes(i));
      // il numero del tavolo riparte da 1 in ogni fila? si capisce se lo stesso posto compare due volte
      if (m.fila >= 0 && m.tavolo >= 0) { const visti = new Set(); let dop = 0; for (const r of R0.slice(h + 1)) { const k = [r[m.tavolo], r[m.colonna], r[m.riga]].join('|'); if (visti.has(k)) dop++; else visti.add(k); } m.locale = dop > visti.size * .2; }
    }
    const m = foglio.map, testa = (R0[m.h] || []), larg = Math.max(...R0.slice(0, 50).map(r => r.length)), op = [[-1, $T('Non c\'è')], ...Array.from({ length: larg }, (_, i) => [i, String(testa[i] || '').slice(0, 40) || $T('Colonna ') + (i + 1)])];
    const s = (k, t, v, o) => `<label class="f"><span>${t}</span><select data-a="${k}">${o.map(([x, y]) => `<option value="${x}"${String(x) === String(v) ? ' selected' : ''}>${esc(String(y))}</option>`).join('')}</select></label>`;
    foglio.esito = calcola(); const e = foglio.esito;
    b.innerHTML = $T.t`<h3>Quali colonne usare</h3><div class="cr-g">${foglio.f.length > 1 ? s('n', $T('Foglio'), foglio.n, foglio.f.map((x, i) => [i, x.nome])) : ''}${CAMPI.map(([k, t]) => s(k, t, m[k], op)).join('')}${m.fila >= 0 ? s('locale', $T('Il numero del tavolo'), m.locale ? 1 : 0, [[0, $T('È unico (T1, T2…)')], [1, $T('Riparte in ogni fila')]]) : ''}</div>
      ${e.manca ? `<p class="hint">${esc(e.manca)}</p>` : $T.t`<p class="cr-p"><b>${n1(e.buoni.size)}</b> ${e.buoni.size === 1 ? $T('seriale trova') : $T('seriali trovano')} il proprio modulo${e.cambia ? $T.t`; ${n1(e.cambia)} ne sostituiscono uno già presente` : ''}.${e.doppi ? $T.t` ${n1(e.doppi)} seriali compaiono più di una volta.` : ''}</p>${e.err.length ? $T.t`<p class="cr-p att">${n1(e.err.length)} righe scartate:</p><ul class="cr-err">${e.err.slice(0, 6).map(([r, t]) => $T.t`<li>riga ${r}: ${esc(t)}</li>`).join('')}${e.err.length > 6 ? $T.t`<li>e altre ${n1(e.err.length - 6)}</li>` : ''}</ul>` : ''}<button type="button" class="btn primary" data-fa="carica"${e.buoni.size ? '' : ' disabled'}>Carica ${n1(e.buoni.size)} seriali</button>`}`;
  }
  function calcola() {
    const m = foglio.map, buoni = new Map(), err = [], visti = new Set(); let doppi = 0, cambia = 0; numera();
    const una = P.zone.every(z => z.file.every(f => f.tav.every(t => NR(z, t) === 1))); for (const [k, t] of [['seriale', $T('del seriale')], ['tavolo', $T('del tavolo')], ['colonna', $T('della colonna')], ...(una ? [] : [['riga', $T('della riga')]])]) if (m[k] < 0) return { manca: $T.t`Indica qual è la colonna ${t}.` };
    if (m.locale && m.fila < 0) m.locale = false; const T = new Map(); for (const z of P.zone) for (const f of z.file) for (const t of f.tav) if (!t.v) T.set(m.locale ? f.n + '/' + t.k : String(t.n), { t, nr: NR(z, t) });
    const intero = x => { const g = /^\s*[A-Za-z.]{0,8}\s*0*(\d+)\s*$/.exec(String(x ?? '')); return g ? g[1] : null; };
    foglio.f[foglio.n].righe.forEach((r, i) => {
      if (i <= m.h) return; const s = r[m.seriale]; if (s === undefined || s === '' || (typeof s === 'string' && !s.trim())) return; const no = t => err.push([i + 1, t]);
      if (typeof s === 'object') return no($T('Excel ha arrotondato il seriale. Formatta la colonna come Testo e reinserisci i seriali.')); const ser = s.trim(); if (!validSer(ser)) return no($T.t`"${ser.slice(0, 30)}" non è un seriale valido.`);
      const nt = intero(r[m.tavolo]), nf = m.locale ? intero(r[m.fila]) : '', c = +intero(r[m.colonna]), d = nt && T.get(m.locale ? nf + '/' + nt : nt); if (!d) return no($T.t`il tavolo ${m.locale ? $T.t`${r[m.tavolo]} della fila ${r[m.fila]}` : String(r[m.tavolo] ?? '')} non è nella mappa.`);
      if (!c || c > d.t.c) return no($T.t`la colonna ${String(r[m.colonna] ?? '')} non c'è: il tavolo ha ${d.t.c} moduli in larghezza.`);
      let p = m.riga < 0 ? 'A' : String(r[m.riga] ?? '').trim().toUpperCase(); p = /^[A-F]$/.test(p) ? L.indexOf(p) : +p - 1; if (d.nr === 1 && m.riga >= 0 && Number.isNaN(p)) p = 0; if (!(p >= 0 && p < d.nr) || !Number.isInteger(p)) return no($T.t`la riga ${String(r[m.riga] ?? '')} non c'è: il tavolo ha ${d.nr} file di moduli.`);
      const k = d.t.n + '-' + c + '-' + p; if (buoni.has(k)) return no($T('lo stesso modulo compare già in una riga precedente.')); if (visti.has(ser)) doppi++; visti.add(ser);
      const era = d.t.s && d.t.s[p] && d.t.s[p][c - 1]; if (era && era !== ser) cambia++; buoni.set(k, { t: d.t, p, c, ser });
    });
    return { buoni, err, doppi, cambia };
  }
  function caricaSeriali() {
    segna(); const nuovi = new Set(), n = foglio.esito.buoni.size;
    for (const { t, p, c, ser } of foglio.esito.buoni.values()) { if (!nuovi.has(t)) { nuovi.add(t); t.s = (t.s || []).map(r => [...r]); } while (t.s.length <= p) t.s.push([]); while (t.s[p].length < c) t.s[p].push(''); t.s[p][c - 1] = ser; }
    foglio = null; rifai(); pannello(); dice($T.t`${n1(n)} seriali caricati. Per tenerli salva la mappa.`, true);
  }

  /* ---------- apri, chiudi, salva ---------- */
  window.apriEditor = async id => {
    if (!['amministratore', 'pianificatore'].includes(OV.stato.io.ruolo)) return; if (!R.hidden) return; let p = null;
    if (id) { if (dbState !== 'ready' || CURID !== id) return alertBox($T('Aspetta che la mappa finisca di caricarsi.'));
      p = JSON.parse(JSON.stringify(CUR.progetto)); p.id = id; p.ver = versioneMappa(id); for (const z of p.zone) for (const f of z.file) for (const t of f.tav) if (t.n && REG[t.n]) t.s = REG[t.n]; }
    const b = leggiBozza(id); ripresa = false; if (b && (!id || b.ver === p.ver)) { p = b; ripresa = true; } else if (b) try { localStorage.removeItem(chiave(id)); } catch { }
    if (ripresa && !id && forma(b.zone) === forma(vuoto().zone)) { ripresa = false; if (!Object.values(b.info).some(x => typeof x === 'string' && x.trim())) p = null; }   // tavoli mai toccati: si riparte dai documenti, tenendo i dati già scritti
    P = p || vuoto(); D = docVuoto(); sel = null; zona = 0; scheda = id || ripresa ? 'dati' : 'doc'; indietro = []; foglio = null; aperte = false; cambiata = ripresa; impianti = [];
    q('#cr-h').textContent = id ? $T('Modifica mappa') : $T('Nuova mappa'); R.hidden = false; document.body.classList.add('cr-aperto'); dice(''); pannello(); disegna(); tutto(); q('[role=tab]').focus();
    if (ripresa) { const m = q('#cr-msg'); dice($T('Ho ripreso la bozza che avevi lasciato. '), true); const x = document.createElement('button'); x.type = 'button'; x.className = 'btn'; x.textContent = $T('Ricomincia'); x.onclick = () => { buttaBozza(); cambiata = false; R.hidden = true; apriEditor(id); }; m.append(x); }
    if (!id) try { const r = await OV.dati.leggi('impianti'); impianti = r.dati.filter(x => !OV.mappe.has(x.id) && /^[a-z0-9][a-z0-9-]{1,59}$/.test(x.id)).sort((a, c) => a.nome.localeCompare(c.nome, 'it')); if (!R.hidden && scheda === 'dati' && !(document.activeElement && document.activeElement.dataset.k)) pannello(); } catch (e) { console.warn(e); }
  };
  const forma = zz => JSON.stringify(zz.map(z => [z.nr, z.file.map(f => [f.r || 0, f.tav.map(t => [t.c, t.v ? 1 : 0, (t.s || []).flat().filter(Boolean)])])]));
  const buttaBozza = () => { clearTimeout(timer); try { localStorage.removeItem(chiave(P.id)); } catch { } };
  function chiudi() { if (occupato) return; scriviBozza(); R.hidden = true; document.body.classList.remove('cr-aperto'); if (cambiata) alertBox($T('La mappa non è salvata: la bozza resta su questo dispositivo e la ritrovi riaprendo l\'editor.')); const b = CURID ? $('b-mod') : $('b-addimp'); if (b) b.focus(); }
  const slug = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50).replace(/-$/, '');
  function componi(id) {
    const i = P.info, c = conta(), w = num(i.w), k = num(i.kwp) || (w ? c.m * w / 1000 : 0), oggi = new Date().toLocaleDateString($T.loc, { day: '2-digit', month: '2-digit', year: 'numeric' }), testi = { cliente: i.cliente.trim(), impianto: i.impianto.trim() };
    const vele = geometria().filter(e => !e.t.v).map(e => [e.t.n, e.f.n, e.t.k, e.t.c, ...[e.x0, e.x1, e.y0, e.y1].map(x => Math.round(x * 100) / 100), e.nr]), seriali = {};
    for (const z of P.zone) for (const f of z.file) for (const t of f.tav) if (!t.v && t.s) { const s = t.s.slice(0, NR(z, t)).map(r => Array.from({ length: t.c }, (_, x) => r[x] || '')); if (s.some(r => r.some(Boolean))) seriali[t.n] = s; }
    const vecchia = P.id ? CAT.find(x => x.id === P.id) : null, att = P.id ? CUR.attivita : [{ id: 'moduli', titolo: 'Sostituzione moduli', data_dati: oggi, file_csv: '', fonti: {}, mods: [] }];
    const dati = { id, ...testi, sottotitolo: Number(c.m).toLocaleString('it') + ' ' + 'moduli in ' + Number(c.t).toLocaleString('it') + ' tavoli' + (k ? ' · ' + potenza(k) : ''), nota_orientamento: 'Colonna 1 a sinistra.', orizzontale: !!i.orizz, attivita: att, vele,
      progetto: { v: 1, info: { ...i, imp: '', doc: undefined }, num: P.num, prossimo: P.prossimo, zone: P.zone.map(z => ({ ...z, file: z.file.map(f => ({ r: f.r, tav: f.tav.map(t => ({ c: t.c, n: t.n, ...(t.v ? { v: 1 } : {}), ...(t.p ? { p: t.p } : {}), ...(t.q ? { q: t.q } : {}) })) })) })) } };
    if (i.nord !== '') dati.nord_gradi = +i.nord; const xy = coordinate(i.coord); if (xy) dati.coordinate = xy;
    if (i.marca.trim() || i.modello.trim() || w) { dati.moduli_tipo = [{ marca: i.marca.trim(), modello: i.modello.trim(), potenza_w: w || '' }]; dati.moduli_eccezioni = {}; }
    return { scheda: { moduli_in_lista: 0, data_dati: oggi, ...(vecchia || {}), id, ...testi, localita: i.localita.trim(), potenza: k ? potenza(k) : '', attivita: att[0].titolo }, dati, seriali };
  }
  async function salva() {
    if (occupato) return; const a = document.activeElement; if (a && a.dataset && a.dataset.k && R.contains(a)) a.blur(); if (R.querySelector('[aria-invalid]')) return; dice(''); numera(); const i = P.info, c = conta();
    const ferma = (s, t, k) => { if (s === 'dati' && scheda === 'doc' && /impianto|cliente/.test(k || '')) s = 'doc'; if (scheda !== s) { scheda = s; pannello(); disegna(); } dice(t); const x = k && q(`[data-k="${k}"]`); if (x) x.focus(); };
    if (!i.impianto.trim()) return ferma('dati', $T('Scrivi il nome dell\'impianto.'), 'info.impianto'); if (!i.cliente.trim()) return ferma('dati', $T('Scrivi il nome del cliente.'), 'info.cliente');
    if (i.kwp.trim() && !(num(i.kwp) > 0)) return ferma('dati', $T('La potenza dell\'impianto deve essere un numero, in kWp.'), 'info.kwp'); if (i.w.trim() && !(num(i.w) > 0)) return ferma('dati', $T('La potenza del modulo deve essere un numero, in W.'), 'info.w');
    if (i.coord.trim() && !coordinate(i.coord)) return ferma('dati', $T('Le coordinate vanno scritte come due numeri, per esempio 45.1234, 11.5678.'), 'info.coord'); if (!P.id && !D.m && !D.mano && !ripresa) return ferma('doc', $T('Allega il layout dell\'impianto, oppure disegna i tavoli a mano.')); if (!c.t) return ferma('tavoli', $T('La mappa non ha nessun tavolo.'));
    const v = persi(); if (v.length) return ferma('tavoli', $T.t`${v.length === 1 ? $T('Un modulo che hai tolto ha') : n1(v.length) + $T(' moduli che hai tolto hanno')} già una scheda compilata (${v.slice(0, 4).join(', ')}${v.length > 4 ? '…' : ''}). Rimetti quei tavoli, o usa "Annulla modifica".`);
    if (!navigator.onLine) return dice($T('Per salvare la mappa serve la connessione. La bozza resta su questo dispositivo.'));
    occupato = true; const b = q('#cr-ok'); b.disabled = true; b.textContent = $T('Salvo…');
    try {
      let id = P.id, plan = [], nuovo = false;
      if (!id) { plan = (await OV.dati.leggi('impianti')).dati; id = i.imp && plan.some(x => x.id === i.imp) ? i.imp : ''; if (!id) { nuovo = true; let s = slug(i.impianto); if (s.length < 2) s = $T('impianto') + (s && '-' + s); id = s; for (let n = 2; OV.mappe.has(id) || plan.some(x => x.id === id); n++) id = s + '-' + n; } }
      const d = componi(id), r = P.id ? await OV.sb.rpc('aggiorna_mappa', { p_id: id, p_aggiornata: P.ver, p_scheda: d.scheda, p_dati: d.dati, p_seriali: d.seriali }) : await OV.sb.rpc('crea_mappa', { p_id: id, p_scheda: d.scheda, p_dati: d.dati, p_seriali: d.seriali });
      if (r.error) throw r.error; if (P.id && r.data === null) throw { chiaro: $T('Un collega ha cambiato questa mappa mentre la modificavi. Chiudi, premi Aggiorna e rifai le modifiche.') };
      buttaBozza(); cambiata = false;
      if (nuovo) try { const k = num(i.kwp), voce = { id, nome: i.impianto.trim(), localita: i.localita.trim(), ...(k ? { kw: k } : {}), fonte: 'planner', creato: new Date().toISOString(), creatoDa: OV.stato.io.nome };
        for (let n = 0; n < 6; n++) { const x = await OV.dati.leggi('impianti'); if (x.dati.some(y => y.id === id) || await OV.dati.salva('impianti', x.versione, [...x.dati, voce]) !== null) break; } } catch (e) { console.warn(e); }
      await OV.leggiMappe(); location.hash = id; location.reload();
    } catch (e) { console.warn(e); occupato = false; b.disabled = false; b.textContent = $T('Salva mappa'); dice(e.chiaro || OV.testo(e)); }
  }
})();
