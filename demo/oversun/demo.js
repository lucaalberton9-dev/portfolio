/* Portfolio demo of OVERSUN: the real PLANNER and iMAPS, with an in-memory archive in place of the server.
   Invented data only; nothing is sent, and a reload starts over. */
(() => {
  const en = OV.lingua === 'en', tr = o => en ? OV_IN_INGLESE(o) : JSON.parse(JSON.stringify(o));
  const E = tr(OV_ESEMPIO), M = tr(OV_MAPPE), R = {}, mappe = [], copia = o => JSON.parse(JSON.stringify(o));
  for (const k of ['lavori', 'risorse', 'impianti']) R[k] = { versione: 1, dati: E[k] };
  R.storico = { versione: 1, dati: [] };
  for (const c of M['app/mappe/catalogo.json']) {
    const f = x => M['app/mappe/' + c.id + '/' + x + '.json'];
    mappe.push({ id: c.id, scheda: c, dati: f('dati'), seriali: f('seriali'), aggiornata: '2026-12-01T00:00:00Z' });
    R['mappa:' + c.id] = { versione: 1, dati: Object.entries(M['dati/' + c.id + '.json'].docs).map(([id, d]) => ({ id, d })) };
  }
  const file = new Map(), si = data => ({ data, error: null });
  const foto = { upload: async (p, b) => (file.set(p, b), si({})), download: async p => file.has(p) ? si(file.get(p)) : { data: null, error: {} }, remove: async l => (l.forEach(p => file.delete(p)), si({})) };
  Object.assign(OV, {
    stato: { io: { id: 'demo', nome: 'Ada Demo', cognome: '', email: 'ada@example.com', ruolo: 'pianificatore' }, azienda: { id: 'demo' + Date.now(), nome: en ? 'Sample Energy Services' : 'Servizi Solari Esempio', aree: tr({ a: ['Nord', 'Centro', 'Puglia', 'Calabria'] }).a } },
    sb: { storage: { from: () => foto } }, testo: e => String(e && e.message || e), mappe: new Map(mappe.map(m => [m.id, m.scheda.impianto])),
    dati: { manca: e => e instanceof TypeError, sospese: new Set(), rifiutate: false,
      leggi: async r => R[r] ? copia(R[r]) : null, versione: async r => R[r] && R[r].versione, mappe: async () => copia(mappe),
      salva: async (r, v, d) => { if (!R[r] || R[r].versione !== v) return null; R[r] = { versione: v + 1, dati: copia(d) }; return v + 1; } }
  });
  document.getElementById('az').textContent = OV.stato.azienda.nome;
  const F = {}; let pronto = false, attesa = null;
  function apri(v, id) {
    if (!F[v]) { const f = F[v] = document.createElement('iframe'); f.title = v === 'imaps' ? 'iMAPS' : 'PLANNER'; f.src = v + '/index.html' + (id ? '#' + id : ''); document.body.append(f); }
    else if (id) F[v].contentWindow.location.hash = id;
    for (const k in F) F[k].hidden = k !== v;
    document.querySelectorAll('nav [data-v]').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  }
  const consegna = () => { if (pronto && attesa) { F.planner.contentWindow.postMessage(attesa, '*'); attesa = null; } };
  addEventListener('message', e => {
    const m = e.data; if (!m || typeof m !== 'object') return;
    if (F.planner && e.source === F.planner.contentWindow) { if (m.app === 'pronto') { pronto = true; consegna(); } if (m.app === 'apri' && OV.mappe.has(m.id)) apri('imaps', m.id); }
    else if (F.imaps && e.source === F.imaps.contentWindow && m.app === 'lavoro' && Array.isArray(m.moduli)) {
      const n = m.moduli.length; attesa = { app: 'nuovo', id: String(m.id), testo: n === 1 ? $T('Sostituzione di 1 modulo') : $T.t`Sostituzione di ${n} moduli`, note: m.moduli.slice(0, 40).join('; ') };
      apri('planner'); consegna();
    }
  });
  document.querySelector('nav').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) apri(b.dataset.v); });
  const [v, id] = location.hash.slice(1).split('.'); apri(v === 'imaps' ? 'imaps' : 'planner', OV.mappe.has(id) ? id : '');
})();
