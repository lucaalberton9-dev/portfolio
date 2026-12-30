/* PLANNER legge e scrive "file": qui ogni richiesta diventa una chiamata all'archivio dell'azienda. La sessione è della pagina principale. */
(() => {
  const OV = parent.OV, B = 'https://archivio.invalid/', conto = { username: OV.stato.io.email, name: OV.stato.io.nome };
  const tok = async () => ({ accessToken: '-', account: conto });
  window.msal = { PublicClientApplication: function () { return { getAllAccounts: () => [conto], loginPopup: tok, acquireTokenSilent: tok, acquireTokenPopup: tok }; } };
  const J = (o, st = 200) => new Response(o === null ? null : JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json' } });
  const no = e => { if (OV.dati.manca(e) || !e.status && !e.code) throw new TypeError($T('connessione assente')); return new Response(OV.testo(e), { status: e.code === '42501' ? 403 : 500 }); };
  const RAC = { 'lavori.json': 'lavori', 'risorse.json': 'risorse', 'impianti.json': 'impianti', 'storico.json': 'storico' };
  const ruoli = { amministratore: 'amministratori', pianificatore: 'pianificatori', tecnico: 'tecnici' };
  const rete = window.fetch.bind(window), foto = OV.sb.storage.from('foto'), az = OV.stato.azienda.id;
  const percorso = id => az + '/' + id.replace('~', '/');
  async function rotta(p, m, o) {
    if (p.startsWith('/me')) return J({ displayName: OV.stato.io.nome, mail: OV.stato.io.email });
    const el = /\/items\/([^/?]+)/.exec(p);
    if (el) {
      if (m === 'DELETE') { const r = await foto.remove([percorso(el[1])]); return r.error ? no(r.error) : J(null, 204); }
      const r = await foto.download(percorso(el[1])); return r.error ? J({}, 404) : J({ url: URL.createObjectURL(r.data) });
    }
    if (m === 'PUT' && typeof o.body !== 'string') {
      const mese = new Date().toISOString().slice(0, 7), nome = crypto.randomUUID();   // un nome nuovo per ogni foto: due foto non si sovrappongono mai
      const r = await foto.upload(`${az}/${mese}/${nome}`, o.body, { contentType: o.body.type || 'image/jpeg' });
      return r.error ? no(r.error) : J({ id: mese + '~' + nome, webUrl: '' }, 201);
    }
    const f = /root:\/dati\/([^:?/]+):?(\/content)?(\?|$)/.exec(p);
    if (!f) return J({ id: 'oversun' });
    if (f[1] === 'ruoli.json') return J({ [ruoli[OV.stato.io.ruolo] || 'x']: [OV.stato.io.email] });
    const rac = RAC[f[1]]; if (!rac) return J({}, 404);
    if (m === 'PUT') {
      const v = /"(\d+)"/.exec((o.headers || {})['If-Match'] || ''); if (!v) return J({}, 412);
      try { const n = await OV.dati.salva(rac, +v[1], JSON.parse(o.body), true); return n === null ? J({}, 412) : J({ eTag: `"${n}"` }); } catch (e) { return no(e); }
    }
    try {
      if (f[2]) { const r = await OV.dati.leggi(rac); return r ? J(r.dati) : J({}, 403); }
      const v = await OV.dati.versione(rac); return v ? J({ eTag: `"${v}"` }) : J({}, 403);
    } catch (e) { return no(e); }
  }
  window.fetch = async (u, o = {}) => { u = String(u && u.url || u); return u.startsWith(B) ? rotta(decodeURIComponent(u.split('/v1.0')[1] || ''), (o.method || 'GET').toUpperCase(), o) : rete(u, o); };
})();
