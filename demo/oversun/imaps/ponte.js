/* iMAPS legge e scrive "file": qui ogni richiesta diventa una chiamata all'archivio dell'azienda. La sessione è della pagina principale. */
(() => {
  const OV = parent.OV, B = 'https://archivio.invalid/', conto = { username: OV.stato.io.email, name: OV.stato.io.nome };
  const tok = async () => ({ accessToken: '-', account: conto });
  function PCA() { } Object.assign(PCA.prototype, { initialize: async () => { }, handleRedirectPromise: async () => null, getAllAccounts: () => [conto], acquireTokenSilent: tok, acquireTokenRedirect: tok, loginRedirect: tok, logoutRedirect: tok });
  window.msal = { PublicClientApplication: PCA, InteractionRequiredAuthError: function () { } };
  const J = (o, st = 200, h = {}) => new Response(o === null ? null : JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json', ...h } });
  // rifiuto definitivo (400, 403): la modifica non si ritenta; senza rete o con un guasto momentaneo resta sul dispositivo e riparte da sola
  const no = e => { if (OV.dati.manca(e)) throw new TypeError($T('connessione assente')); return J({}, e.code === '42501' ? 403 : /^(22|23)/.test(e.code) ? 400 : 500); };
  const rete = window.fetch.bind(window); let mappe = {};
  window.versioneMappa = id => mappe[id] ? mappe[id].aggiornata : null;   // per l'editor: da quale versione si parte
  async function rotta(p, m, o) {
    if (p.startsWith('/me')) return J({ displayName: conto.name, mail: conto.username });
    const f = /root:\/dati\/([^:?]+):?(\/content)?(\?|$)/.exec(p); if (!f) return J({ id: 'oversun' });
    if (f[1] === 'ruoli.json') return J({ [{ amministratore: 'amministratori', pianificatore: 'amministratori', tecnico: 'editori' }[OV.stato.io.ruolo] || 'x']: [conto.username] });
    if (f[1] === 'app/mappe/catalogo.json') {
      let r; try { r = await OV.dati.mappe(); } catch (e) { return no(e); }
      mappe = Object.fromEntries(r.map(x => [x.id, x])); return J(r.map(x => x.scheda));
    }
    const b = /^app\/mappe\/([^/]+)\/(dati|seriali)\.json$/.exec(f[1]); if (b) { const x = mappe[b[1]]; return x ? J(x[b[2]]) : J({}, 404); }
    const d = /^dati\/([a-z0-9-]+)\.json$/.exec(f[1]); if (!d) return J({}, m === 'PUT' ? 403 : 404);
    const rac = 'mappa:' + d[1];
    if (m === 'PUT') {
      const v = /"(\d+)"/.exec((o.headers || {})['If-Match'] || ''); if (!v) return J({}, 403);
      try { const n = await OV.dati.salva(rac, +v[1], Object.entries(JSON.parse(o.body).docs).map(([id, x]) => ({ id, d: x }))); return n === null ? J({}, 412) : J({ eTag: `"${n}"` }); } catch (e) { return no(e); }
    }
    try {
      if (f[2]) { const r = await OV.dati.leggi(rac); return r ? J({ versione: 1, docs: Object.fromEntries(r.dati.map(x => [x.id, x.d])) }, 200, { ETag: `"${r.versione}"` }) : J({}, 403); }
      const v = await OV.dati.versione(rac); return v ? J({ eTag: `"${v}"` }) : J({}, 403);
    } catch (e) { return no(e); }
  }
  window.fetch = async (u, o = {}) => { u = String(u && u.url || u); return u.startsWith(B) ? rotta(decodeURIComponent(u.split('/v1.0')[1] || ''), (o.method || 'GET').toUpperCase(), o) : rete(u, o); };
})();
