/* Strato dati della mappa: le richieste passano da ponte.js all'archivio dell'azienda. */
(function () {
  'use strict';
  const CLIENT_ID = 'oversun';
  const TENANT_ID = 'oversun';
  const SITE_HOST = 'archivio.invalid';
  const SITE_PATH = '/oversun';
  const BASE = 'dati';
  const SCOPES = ['User.Read', 'Sites.ReadWrite.All', 'Files.ReadWrite.All'];
  const PAGES_URL = '';
  const POLL_MS = 15000;

  const redirectUri = location.hostname.endsWith('github.io') ? PAGES_URL : location.origin + location.pathname;
  const pca = new msal.PublicClientApplication({
    auth: { clientId: CLIENT_ID, authority: `https://archivio.invalid/${TENANT_ID}`, redirectUri },
    cache: { cacheLocation: 'localStorage' }
  });

  const IM = window.IMAPS = { account: null, ready: null };

  IM.login = () => pca.loginRedirect({ scopes: SCOPES, prompt: 'select_account' });
  IM.logout = () => pca.logoutRedirect({ account: IM.account, postLogoutRedirectUri: redirectUri });

  async function token() {
    try {
      return (await pca.acquireTokenSilent({ scopes: SCOPES, account: IM.account })).accessToken;
    } catch (e) {
      if (e instanceof msal.InteractionRequiredAuthError) { await pca.acquireTokenRedirect({ scopes: SCOPES, account: IM.account }); }
      throw e;
    }
  }
  async function graph(path, opt = {}) {
    const t = await token();
    const headers = Object.assign({ Authorization: 'Bearer ' + t }, opt.headers || {});
    if (opt.ms && window.AbortSignal && AbortSignal.timeout) opt = Object.assign({ signal: AbortSignal.timeout(opt.ms) }, opt);
    return fetch('https://archivio.invalid/v1.0' + path, Object.assign({}, opt, { headers }));
  }
  let siteId = null;
  async function site() {
    if (siteId) return siteId;
    const r = await graph(`/sites/${SITE_HOST}:${SITE_PATH}?$select=id`);
    if (!r.ok) throw new Error($T('Sito archivio non raggiungibile (') + r.status + ')');
    return siteId = (await r.json()).id;
  }
  const item = rel => `/sites/${siteId}/drive/root:/${encodeURI(BASE + '/' + rel).replace(/#/g, '%23')}:`;

  async function getFile(rel, asText) {
    await site();
    const r = await graph(item(rel) + '/content', { cache: 'no-store', ms: 45000 });
    if (r.status === 404) return null;
    if (!r.ok) { const e = new Error($T.t`Lettura di ${rel} non riuscita (${r.status})`); e.status = r.status; throw e; }
    return { body: asText ? await r.text() : await r.json(), etag: r.headers.get('ETag') };
  }
  async function etagOf(rel) {
    await site();
    const r = await graph(item(rel) + '?$select=eTag', { cache: 'no-store', ms: 20000 });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error($T.t`Lettura di ${rel} non riuscita (${r.status})`);
    return (await r.json()).eTag;
  }
  async function putFile(rel, obj, etag) {
    await site();
    const h = { 'Content-Type': 'application/json' };
    if (etag) h['If-Match'] = etag; else h['If-None-Match'] = '*';
    const r = await graph(item(rel) + '/content', { method: 'PUT', headers: h, body: JSON.stringify(obj), ms: 45000 });
    if (r.status === 412 || r.status === 409) { const e = new Error('conflict'); e.code = 'conflict'; throw e; }
    if (!r.ok) { const e = new Error($T.t`Salvataggio non riuscito (${r.status})`); e.code = 'save_failed'; e.status = r.status; throw e; }
    return (await r.json()).eTag;
  }

  // ---------- archivio a documenti, un file per impianto ----------
  const FILES = {};      // rel -> { data, etag, loaded }
  const LIS = {};        // rel -> Set(callback)
  function where(path) {
    const p = path.split('/');
    if (p[0] === 'impianti') return { rel: `dati/${p[1]}.json`, key: p.slice(2).join('/') };
    if (p[0] === 'richieste') return { rel: 'richieste/richieste.json', key: p.join('/') };
    return { rel: 'dati/_altro.json', key: path };
  }
  async function load(rel, force) {
    const f = FILES[rel];
    if (f && f.loaded && !force) return f;
    const got = await getFile(rel);
    const data = got && got.body && got.body.docs ? got.body : { versione: 1, docs: {} };
    return FILES[rel] = { data, etag: got ? got.etag : null, loaded: true };
  }
  function notify(rel) { (LIS[rel] || []).forEach(cb => { try { cb(); } catch (e) { console.error(e); } }); }

  // ---------- coda di scrittura ----------
  // Ogni modifica viene prima annotata sul dispositivo (localStorage) e tolta solo quando archivio l'ha ricevuta:
  // senza rete (o chiudendo la pagina) non si perde nulla e l'invio riparte da solo.
  // Operazioni: set (documento intero), merge (solo i campi indicati, sopra la versione più recente), del.
  const Q = {}, WAIT = {}, MEM = [];
  let FAILS = 0;   // salvataggi rifiutati (per IM.idle)
  const outKey = () => 'imaps_outbox:' + parent.OV.stato.azienda.id + ':' + parent.OV.stato.io.id;
  function stored() { try { return JSON.parse(localStorage.getItem(outKey())) || []; } catch (e) { return []; } }
  function store(list) { try { localStorage.setItem(outKey(), JSON.stringify(list)); return true; } catch (e) { return false; } }
  const pending = rel => stored().concat(MEM).filter(o => !rel || o.rel === rel).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  function addOp(o) { const l = stored(); l.push(o); if (!store(l)) MEM.push(o); }
  function removeOps(ids) {
    const l = stored(), n = l.filter(o => !ids.has(o.id)); if (n.length !== l.length) store(n);
    for (let i = MEM.length - 1; i >= 0; i--) if (ids.has(MEM[i].id)) MEM.splice(i, 1);
  }
  function applyOp(docs, o) {
    if (o.t === 'del') delete docs[o.key];
    else docs[o.key] = o.t === 'merge' ? Object.assign({}, docs[o.key], clone(o.v)) : clone(o.v);
  }
  // quello che si vede: la versione di archivio con sopra le modifiche non ancora inviate
  function view(rel) {
    const docs = clone(FILES[rel] ? FILES[rel].data.docs : {});
    pending(rel).forEach(o => applyOp(docs, o));
    return docs;
  }
  // rifiuto definitivo (permessi, richiesta non valida); tutto il resto (rete, server, accesso scaduto, conflitto) si ritenta
  const definitivo = e => e && [400, 403, 413].includes(e.status);
  let seq = 0;
  function mutate(rel, key, t, v) {
    if (!IM.canEdit) { const e = new Error($T('Accesso in sola lettura')); e.code = 'invalid_argument'; return Promise.reject(e); }
    const o = { id: Date.now().toString(36) + '-' + (100000 + seq++) + Math.random().toString(36).slice(2, 6), ts: Date.now(), rel, key, t };
    if (v !== undefined) o.v = clone(v);
    addOp(o);
    return new Promise((res, rej) => { WAIT[o.id] = { res, rej, key, rel }; schedule(rel, 250); });
  }
  function schedule(rel, ms) {
    const q = Q[rel] = Q[rel] || { timer: null, busy: false };
    if (!q.timer && !q.busy) q.timer = setTimeout(() => flush(rel), ms);
  }
  function settle(rel, ids, queued, err) {
    const docs = err ? null : view(rel);
    ids.forEach(id => { const w = WAIT[id]; if (!w) return; delete WAIT[id]; if (err) w.rej(err); else w.res({ queued, doc: docs[w.key] ? clone(docs[w.key]) : null }); });
  }
  async function flush(rel) {
    const q = Q[rel]; q.timer = null;
    const ops = pending(rel), ids = new Set(ops.map(o => o.id));
    // modifiche già inviate da un'altra finestra: chi le aspetta va avvisato
    const altrove = () => Object.keys(WAIT).filter(id => WAIT[id].rel === rel && !pending(rel).some(o => o.id === id));
    if (!ops.length) { settle(rel, altrove(), false); return; }
    q.busy = true;
    try {
      for (let tent = 0; ; tent++) {
        const f = await load(rel, tent > 0);
        const next = clone(f.data);
        ops.forEach(o => applyOp(next.docs, o));
        next.versione = 1; next.aggiornato = new Date().toISOString();
        try { f.etag = await putFile(rel, next, f.etag); f.data = next; FILES[rel] = f; break; }
        catch (e) { if (e.code !== 'conflict' || tent >= 4) throw e; }
      }
      removeOps(ids); settle(rel, ids, false); notify(rel);
    } catch (e) {
      if (definitivo(e)) {
        FAILS++; removeOps(ids);
        const soli = [...ids].filter(id => !WAIT[id]).length;
        settle(rel, ids, false, e); notify(rel);
        if (soli && IM.onLost) IM.onLost(soli);
      } else { settle(rel, ids, true); notify(rel); }
    } finally {
      q.busy = false;
      if (pending(rel).some(o => !ids.has(o.id))) schedule(rel, 50);
    }
  }
  function resend() { if (IM.canEdit) new Set(pending().map(o => o.rel)).forEach(rel => schedule(rel, 0)); }
  addEventListener('online', resend);
  setInterval(resend, 10000);
  // modifiche ancora sul dispositivo (con età: solo quelle ferme da almeno quei millisecondi)
  IM.pending = (age = 0) => pending().filter(o => Date.now() - o.ts >= age).length;
  // attende che le scritture in corso finiscano (usato da "Aggiorna" prima di ricaricare la pagina);
  // errore con code 'timeout', 'save_failed' (rifiutato) o 'offline' (restano modifiche da inviare)
  IM.idle = async (maxMs = 20000) => {
    resend();
    const busy = () => Object.values(Q).some(q => q.busy || q.timer);
    const f0 = FAILS, t0 = Date.now();
    while (busy()) {
      if (Date.now() - t0 > maxMs) { const e = new Error('timeout'); e.code = 'timeout'; throw e; }
      await new Promise(r => setTimeout(r, 100));
    }
    if (FAILS > f0) { const e = new Error('save_failed'); e.code = 'save_failed'; throw e; }
    if (pending().length) { const e = new Error('offline'); e.code = 'offline'; throw e; }
    return true;
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  function snapshot(rel, prefix) {
    const docs = view(rel);
    return { docs: Object.keys(docs).filter(k => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
      .map(k => ({ id: k.slice(prefix.length), exists: true, data: () => clone(docs[k]) })) };
  }
  // controllo periodico: se il file è cambiato su archivio lo si ricarica e si avvisano le viste aperte
  setInterval(async () => {
    for (const rel of Object.keys(LIS)) {
      if (!LIS[rel].size || (Q[rel] && Q[rel].busy)) continue;
      try { const et = await etagOf(rel); const f = FILES[rel];
        if (!f || et !== f.etag) { await load(rel, true); notify(rel); } } catch (e) { /* rete assente: si riprova al giro dopo */ }
    }
  }, POLL_MS);

  const db = {
    collection(path) {
      const { rel, key } = where(path + '/x'); const prefix = key.slice(0, -1);
      return {
        async get() { await load(rel, true); return snapshot(rel, prefix); },
        onSnapshot(cb, err) {
          const fire = () => cb(snapshot(rel, prefix));
          (LIS[rel] = LIS[rel] || new Set()).add(fire);
          load(rel, true).then(fire, e => { if (FILES[rel] || pending(rel).length) fire(); else if (err) err(e); });
          return () => LIS[rel].delete(fire);
        }
      };
    },
    doc(path) {
      const { rel, key } = where(path);
      return {
        async get() { await load(rel); const v = view(rel)[key]; return { id: key.split('/').pop(), exists: v !== undefined, data: () => clone(v) }; },
        set(body) { return mutate(rel, key, 'set', body); },
        merge(patch) { return mutate(rel, key, 'merge', patch); },
        delete() { return mutate(rel, key, 'del'); }
      };
    }
  };
  // ---------- documenti delle richieste di nuovi impianti ----------
  // <BASE>/richieste/<id richiesta>/<nome file>: caricamento semplice fino a 4 MB, a blocchi oltre (sessione di upload Graph).
  // Il nome non si sovrascrive mai (conflictBehavior rename). Eliminare = cestino di archivio.
  const pulisciNome = n => String(n || 'file').replace(/[\\/:*?"<>|#%]+/g, '_').replace(/^[\s.]+|[\s.]+$/g, '').slice(0, 120) || 'file';
  const pulisciId = n => String(n || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || ('q' + Date.now().toString(36));
  function vietato() { const e = new Error($T('Accesso in sola lettura')); e.code = 'invalid_argument'; return e; }
  const assets = {
    async upload(file, opt) {
      if (!IM.canEdit) throw vietato();
      await site();
      const rel = `richieste/${pulisciId(opt && opt.cartella)}/${pulisciNome(file.name)}`;
      let r;
      if (file.size <= 4 * 1024 * 1024) {
        r = await graph(item(rel) + '/content?@conflictBehavior=rename', { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
      } else {
        const s = await graph(item(rel) + '/createUploadSession', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ item: { '@conflictBehavior': 'rename' } }) });
        if (!s.ok) throw new Error($T.t`Caricamento di ${file.name} non riuscito (${s.status})`);
        const url = (await s.json()).uploadUrl, CH = 320 * 1024 * 10;   // blocchi da 3,2 MB (multipli di 320 KiB)
        for (let a = 0; a < file.size; a += CH) {
          const b = Math.min(a + CH, file.size);
          r = await fetch(url, { method: 'PUT', headers: { 'Content-Range': `bytes ${a}-${b - 1}/${file.size}` }, body: file.slice(a, b) });
          if (!r.ok && r.status !== 202) break;
        }
      }
      if (!r || !r.ok) throw new Error($T.t`Caricamento di ${file.name} non riuscito (${r ? r.status : '?'})`);
      const it = await r.json();
      return { id: it.id, url: it.webUrl, sizeBytes: it.size, nome: it.name };
    },
    async delete(id) {
      if (!IM.canEdit) throw vietato();
      await site();
      const r = await graph(`/sites/${siteId}/drive/items/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!r.ok && r.status !== 404) throw new Error($T.t`Eliminazione non riuscita (${r.status})`);
    },
    async removeFolder(cartella) {   // solo se vuota: i documenti si tolgono prima uno per uno
      if (!IM.canEdit) throw vietato();
      await site();
      const rel = `richieste/${pulisciId(cartella)}`;
      const r = await graph(item(rel) + '/children?$select=id&$top=1');
      if (!r.ok) return;
      if ((await r.json()).value.length) return;
      const m = await graph(item(rel) + '?$select=id'); if (!m.ok) return;
      await graph(`/sites/${siteId}/drive/items/${encodeURIComponent((await m.json()).id)}`, { method: 'DELETE' });
    }
  };
  const user = {
    id: async () => IM.account ? (IM.account.name || IM.account.username) : null,
    profiles: async ids => Object.fromEntries((ids || []).map(i => [i, { name: i }])),
    can: async () => !!IM.canEdit
  };
  window.IMCL = {
    async use(name) {
      const ok = await IM.ready;
      if (!ok) return null;
      if (name === 'db') return db;
      if (name === 'user') return user;
      if (name === 'assets') return null;   // nessun documento da caricare
      if (name === 'downloads') return null;
      return null;
    }
  };

  // ---------- ruoli ----------
  // ruoli.json nella cartella di iMAPS (non nel codice: il repository è pubblico):
  //   { dominio, amministratori: [...], editori: [...] }   voce = email oppure nome (tutte le sue parole nel nome dell'account)
  // amministratori ed editori modificano tutto; chiunque altro del dominio vede in sola lettura.
  // Senza ruoli.json leggibile: sola lettura per tutti.
  const norm = t => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9@.]+/g, ' ').trim();
  const words = t => norm(t).replace(/[@.]/g, ' ').split(' ').filter(w => w.length > 1);
  function matches(v, me) {
    v = norm(v); if (!v) return false;
    if (v.includes('@')) return v === me.email;
    const w = words(v); return w.length > 0 && w.every(x => me.tok.has(x));
  }
  async function resolveRole() {
    let me = {};
    try { const r = await graph('/me?$select=displayName,mail,userPrincipalName'); if (r.ok) me = await r.json(); } catch (e) { /* si usa l'account MSAL */ }
    const email = String(me.mail || me.userPrincipalName || IM.account.username || '').toLowerCase();
    const who = { email, tok: new Set(words(me.displayName || IM.account.name || '')) };
    let R = null; try { const f = await getFile('ruoli.json'); R = f && f.body; } catch (e) { R = null; }
    const has = k => !!(R && Array.isArray(R[k]) && R[k].some(v => matches(v, who)));
    if (R && R.dominio && !email.endsWith('@' + String(R.dominio).toLowerCase())) throw new Error($T('Accesso riservato agli account aziendali.'));
    IM.role = has('amministratori') ? 'amministratore' : has('editori') ? 'editore' : 'lettura';
    IM.canEdit = IM.role !== 'lettura';
  }

  // ---------- avvio: login, poi catalogo e dati base degli impianti nella pagina ----------
  function inject(attr, id, text) {
    const s = document.createElement('script'); s.type = 'application/json'; s.setAttribute(attr, id);
    s.textContent = text; document.body.appendChild(s);
  }
  IM.ready = (async () => {
    await pca.initialize();
    const r = await pca.handleRedirectPromise();
    IM.account = (r && r.account) || pca.getAllAccounts()[0] || null;
    if (!IM.account) return false;
    await site(); await resolveRole();
    resend();   // modifiche rimaste sul dispositivo dall'ultima volta
    const cat = await getFile('app/mappe/catalogo.json', true);
    if (!cat) throw new Error($T('Catalogo degli impianti non trovato su archivio.'));
    const list = JSON.parse(cat.body);
    inject('id', 'catalogo', cat.body);
    await Promise.all(list.map(async c => {
      const [d, s] = await Promise.all([getFile(`app/mappe/${c.id}/dati.json`, true), getFile(`app/mappe/${c.id}/seriali.json`, true)]);
      if (d) inject('data-dati', c.id, d.body);
      if (s) inject('data-seriali', c.id, s.body);
    }));
    return true;
  })();
})();
