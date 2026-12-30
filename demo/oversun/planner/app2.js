
(() => {
"use strict";
const AREAS = parent.OV.stato.azienda.aree.slice();
const AREA_C = { "": "--a-none" }; AREAS.forEach((a, i) => { AREA_C[a] = "--a-" + ["nord", "centro", "puglia", "calabria", "quinta", "sesta"][i % 6]; });
const STATI = ["Da pianificare", "Da confermare", "Pianificato", "In corso", "Sospeso", "Completato", "Annullato"];
const ST_CLS = { "Da pianificare": "s-todo", "Da confermare": "s-tbc", "Pianificato": "s-plan", "In corso": "s-run", "Sospeso": "s-hold", "Completato": "s-done", "Annullato": "s-off" };
const ST_DOT = { "Da pianificare": "--todo-dot", "Da confermare": "--tbc-dot", "Pianificato": "--plan-dot", "In corso": "--run-dot", "Sospeso": "--hold-dot", "Completato": "--done-dot", "Annullato": "--hold-dot" };
const COUNTED = new Set(["Pianificato", "In corso", "Da confermare", "Completato"]);
const TIPI = ["Allaccio", "Collaudo", "Manutenzione", "Manutenzione straordinaria", "MIS", "Commissioning", "Sopralluogo", "Sfalcio", "Lavaggio", "Altro"];
const ASSENZE = ["Ferie", "Permesso", "Malattia", "Formazione", "Altro"];
const HOL = { "2024-04-01": $T("Pasquetta"), "2024-04-25": $T("Liberazione"), "2024-05-01": $T("Festa del lavoro"), "2024-08-15": $T("Ferragosto"), "2024-11-01": $T("Ognissanti"),
  "2024-12-25": $T("Natale"), "2024-12-26": $T("S. Stefano"), "2025-01-01": $T("Capodanno"), "2025-01-06": $T("Epifania"), "2025-04-21": $T("Pasquetta"),
  "2025-04-25": $T("Liberazione"), "2025-05-01": $T("Festa del lavoro"), "2025-06-02": $T("Repubblica"), "2025-08-15": $T("Ferragosto"), "2025-12-08": $T("Immacolata"),
  "2025-12-25": $T("Natale"), "2025-12-26": $T("S. Stefano"), "2026-01-01": $T("Capodanno"), "2026-01-06": $T("Epifania"), "2026-04-06": $T("Pasquetta"), "2026-05-01": $T("Festa del lavoro"),
  "2026-06-02": $T("Repubblica"), "2026-12-08": $T("Immacolata"), "2026-12-25": $T("Natale"), "2027-01-01": $T("Capodanno"), "2027-01-06": $T("Epifania"),
  "2027-03-29": $T("Pasquetta"), "2027-06-02": $T("Repubblica"), "2027-11-01": $T("Ognissanti"), "2027-12-08": $T("Immacolata") };
const MESI = [$T("gen"), $T("feb"), $T("mar"), $T("apr"), $T("mag"), $T("giu"), $T("lug"), $T("ago"), $T("set"), $T("ott"), $T("nov"), $T("dic")];
const GG = [$T("Lun"), $T("Mar"), $T("Mer"), $T("Gio"), $T("Ven"), $T("Sab"), $T("Dom")];
const NONE = "__none";
const LIVE_FROM = "2020-01-01"; // prima di questa data: storico in sola lettura

/* ---------- date ---------- */
const DAY = 864e5;
const toN = iso => {
  if (!iso || typeof iso !== "string" || iso.length < 10) return 0;
  return Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY);
};
const toIso = n => new Date(n * DAY).toISOString().slice(0, 10);
const dow = n => (new Date(n * DAY).getUTCDay() + 6) % 7;
const isWork = n => dow(n) < 5 && !HOL[toIso(n)];
const countWork = (a, b) => { let c = 0; for (let d = a; d <= b; d++) if (isWork(d)) c++; return c; };
const addWork = (n, k) => { let d = n; while (k > 0) { d++; if (isWork(d)) k--; } return d; };
const subWork = (n, k) => { let d = n; while (k > 0) { d--; if (isWork(d)) k--; } return d; };
const mondayOf = n => n - dow(n);
const now = new Date();
const TODAY = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
const dd = n => { const d = new Date(n * DAY); return d.getUTCDate() + " " + MESI[d.getUTCMonth()]; };
const isoWeek = n => { const t = n - dow(n) + 3; const y = new Date(t * DAY).getUTCFullYear(); const j4 = Math.round(Date.UTC(y, 0, 4) / DAY); return 1 + Math.round((t - (j4 - dow(j4) + 3)) / 7); };
const range = (a, b) => a === b ? dd(a) : dd(a) + " – " + dd(b);
const fmt = v => (Math.round(v * 10) / 10).toString().replace(".", $T.en ? "." : ",");

/* ---------- stato ---------- */
const S = { res: [], cards: [], hist: [], imp: new Map(), assets: null, week: mondayOf(TODAY), weeks: 1, weekend: false, area: "", tec: "", reg: "", q: "", issues: false,
  collapsed: new Set(), mine: null, canWrite: false, canField: false, isAdmin: false, role: "lettura", db: null, gotRes: false, gotCards: false, drag: null, pending: false, noDb: false,
  saving: 0, saveErr: new Set(), formDirty: false };
const pref = (() => { try { return JSON.parse(localStorage.getItem("planner-om") || "{}"); } catch (e) { return {}; } })();
if (pref.weeks) S.weeks = pref.weeks; if (pref.weekend) S.weekend = true; if (pref.area !== undefined) S.area = pref.area;
if (Array.isArray(pref.collapsed)) S.collapsed = new Set(pref.collapsed);
if (typeof pref.mine === "boolean") S.mine = pref.mine;
if (typeof pref.tec === "string") S.tec = pref.tec; if (typeof pref.reg === "string") S.reg = pref.reg;
let HH = null;
const savePref = () => { try { localStorage.setItem("planner-om", JSON.stringify({ hh: HH, weeks: S.weeks, weekend: S.weekend, area: S.area, tec: S.tec, reg: S.reg, mine: S.mine, collapsed: [...S.collapsed] })); } catch (e) {} };

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const resById = () => { const m = new Map(); S.res.forEach(r => m.set(r.id, r)); return m; };
const all = () => S.cards.concat(S.hist);
const cardById = id => S.cards.find(c => c.id === id) || S.hist.find(c => c.id === id);
const pclass = p => p > 1.0001 ? "crit" : p >= 0.8 ? "warn" : "ok";
const initials = n => { const p = String(n).replace(/[^\p{L}\s'.]/gu, " ").split(/\s+/).filter(Boolean); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : (p[0] || "").slice(1, 2))).toUpperCase(); };
const slug = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* regione dell'impianto: dal campo "regione" se impostato, altrimenti dal testo (località e impianti di anagrafica) */
const KW = {"l aquila": "Abruzzo", "pescara": "Abruzzo", "potenza": "Basilicata", "matera": "Basilicata", "crotone": $T("Calabria"), "cosenza": $T("Calabria"), "napoli": "Campania", "salerno": "Campania", "bologna": "Emilia-Romagna", "parma": "Emilia-Romagna", "udine": "Friuli-Venezia Giulia", "trieste": "Friuli-Venezia Giulia", "roma": "Lazio", "latina": "Lazio", "genova": "Liguria", "savona": "Liguria", "milano": "Lombardia", "lodi": "Lombardia", "ancona": "Marche", "macerata": "Marche", "campobasso": "Molise", "isernia": "Molise", "torino": "Piemonte", "asti": "Piemonte", "bari": $T("Puglia"), "foggia": $T("Puglia"), "cagliari": "Sardegna", "sassari": "Sardegna", "palermo": "Sicilia", "catania": "Sicilia", "firenze": "Toscana", "arezzo": "Toscana", "trento": "Trentino-Alto Adige", "bolzano": "Trentino-Alto Adige", "perugia": "Umbria", "terni": "Umbria", "aosta": "Valle d'Aosta", "venezia": "Veneto", "padova": "Veneto"};
const KW_RE = new RegExp("\\b(" + Object.keys(KW).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b");
const REGIONI = [...new Set(Object.values(KW))].sort((a, b) => a.localeCompare(b, "it"));
const normTxt = s => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const regCache = new Map();
function autoRegion(text, area) {
  const k = (text || "") + "|" + (area || "");
  if (regCache.has(k)) return regCache.get(k);
  const m = KW_RE.exec(normTxt(text));
  const r = m ? KW[m[1]] : (area === "Puglia" || area === "Calabria" ? area : "");
  regCache.set(k, r); return r;
}
/* impianti (anagrafica da anagrafica): riconosciuti dal testo con parole chiave univoche, oppure scelti a mano */
let IMP_RE = null, IMP_KEY = new Map(), AMB_RE = null, AMB_KEY = new Map();
const impCache = new Map();
const reEsc = k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function buildImpRe() {
  IMP_KEY = new Map();
  AMB_KEY = new Map();   // chiavi comuni a più impianti (es. "stef nogarole"): non riconoscono un impianto, ma servono per chiedere quale
  S.imp.forEach((d, id) => (d.chiavi || []).forEach(k => { const n = normTxt(k); if (n.length < 3) return;
    if (!AMB_KEY.has(n)) AMB_KEY.set(n, new Set()); AMB_KEY.get(n).add(id);
    IMP_KEY.set(n, IMP_KEY.has(n) && IMP_KEY.get(n) !== id ? null : id); }));
  [...AMB_KEY].forEach(([k, v]) => { if (v.size < 2) AMB_KEY.delete(k); });
  const keys = [...IMP_KEY].filter(([, v]) => v).map(([k]) => k).sort((a, b) => b.length - a.length);
  IMP_RE = keys.length ? new RegExp("\\b(" + keys.map(reEsc).join("|") + ")\\b", "g") : null;
  const ak = [...AMB_KEY.keys()].sort((a, b) => b.length - a.length);
  AMB_RE = ak.length ? new RegExp("\\b(" + ak.map(reEsc).join("|") + ")\\b", "g") : null;
  impCache.clear();
}
function autoImp(text) {
  const t = normTxt(text); if (impCache.has(t)) return impCache.get(t);
  const out = []; if (IMP_RE) { IMP_RE.lastIndex = 0; let m; while ((m = IMP_RE.exec(t))) { const id = IMP_KEY.get(m[1]); if (id && !out.includes(id)) out.push(id); } }
  impCache.set(t, out); return out;
}
function ambOf(text) {   // gruppi di impianti nominati in modo ambiguo nel testo: [{key, ids}]
  const t = normTxt(text), out = []; if (!AMB_RE) return out;
  AMB_RE.lastIndex = 0; let m;
  while ((m = AMB_RE.exec(t))) if (!out.some(g => g.key === m[1])) out.push({ key: m[1], ids: [...AMB_KEY.get(m[1])] });
  return out;
}
function impsOf(c) {
  if (c.kind === "assenza") return [];
  if (Array.isArray(c.impianti)) return c.impianti.filter(id => S.imp.has(id));
  return autoImp(c.testo);
}
/* testo della card: se gli impianti sono stati scelti dall'elenco e il testo non li nomina, il nome va davanti all'attività */
function cardLabel(c) {
  const t = c.testo || "";
  if (!Array.isArray(c.impianti) || !c.impianti.length) return t || $T("(senza descrizione)");
  const nomi = c.impianti.filter(id => S.imp.has(id)).map(id => S.imp.get(id).nome), nt = normTxt(t);
  if (!nomi.length || nomi.every(n => nt.includes(normTxt(n)))) return t || nomi.join(", ") || $T("(senza descrizione)");
  return nomi[0] + (nomi.length > 1 ? ` +${nomi.length - 1}` : "") + (t ? " → " + t : "");
}
function regionOf(c, rm) {
  if (c.kind === "assenza") return "";
  if (c.regione) return c.regione;
  const ii = impsOf(c); if (ii.length && S.imp.get(ii[0]).regione) return S.imp.get(ii[0]).regione;
  return autoRegion(c.testo, c.hist ? c.harea : ((rm.get(c.risorsa) || {}).area || ""));
}

function columns() {
  const cols = [];
  for (let w = 0; w < S.weeks; w++) for (let i = 0; i < (S.weekend ? 7 : 5); i++) cols.push(S.week + 7 * w + i);
  return cols;
}
function dailyHours(c, r) {
  const s = toN(c.inizio), e = toN(c.fine), wd = countWork(s, e);
  if (!wd) return 0;
  const tot = (c.ore === null || c.ore === undefined || c.ore === "") ? (r ? +r.ore || 8 : 8) * wd : +c.ore;
  return tot / wd;
}

/* righe storiche (ex tecnici, righe Provvisorio/Ufficio) presenti nel periodo */
function histRows(cols) {
  if (!cols || !cols.length) return [];
  const rm = resById(), first = cols[0], last = cols[cols.length - 1], out = new Map();
  (S.hist || []).forEach(c => {
    if (!c || !c.inizio || !c.fine || rm.has(c.risorsa) || toN(c.fine) < first || toN(c.inizio) > last) return;
    if (!out.has(c.risorsa)) out.set(c.risorsa, { id: c.risorsa, nome: c.hname || $T("Storico"), area: c.harea || "", tipo: $T("Storico"), ore: 8, hist: true });
  });
  return [...out.values()].sort((a, b) => a.nome.localeCompare(b.nome));
}

function compute(cols, rows) {
  const rmap = new Map(rows.map(r => [r.id, r])), out = new Map();
  rows.forEach(r => out.set(r.id, cols.map(d => ({ d, load: 0, cap: r.id === NONE ? 0 : (isWork(d) ? +r.ore || 0 : 0), absH: 0, full: false, work: false }))));
  const first = cols[0], last = cols[cols.length - 1], active = new Set();
  for (const c of all()) {
    const rid = rmap.has(c.risorsa) ? c.risorsa : NONE;
    const s = toN(c.inizio), e = toN(c.fine);
    if (e < first || s > last) continue;
    active.add(rid);
    const arr = out.get(rid), r = rmap.get(rid);
    if (c.kind === "assenza") {
      arr.forEach(x => { if (x.d >= s && x.d <= e && isWork(x.d)) { if (c.ore === null || c.ore === undefined || c.ore === "") x.full = true; else x.absH += +c.ore; } });
    } else if (COUNTED.has(c.stato)) {
      const h = dailyHours(c, r);
      arr.forEach(x => { if (x.d >= s && x.d <= e && isWork(x.d)) { x.load += h; x.work = true; } });
    }
  }
  for (const [rid, arr] of out) {
    if (rid === NONE) continue;
    const r = rmap.get(rid);
    const idle = !active.has(rid); // nello storico: chi non ha voci nel periodo non era in squadra
    arr.forEach(x => { if (isWork(x.d)) x.cap = x.full || (idle && toIso(x.d) < LIVE_FROM) ? 0 : Math.max(0, (+r.ore || 0) - x.absH); });
  }
  return out;
}
function segments(c, cols) {
  const s = toN(c.inizio), e = toN(c.fine), seg = [];
  let cur = null;
  cols.forEach((d, i) => {
    const inside = d >= s && d <= e;
    if (inside && cur && cur.b === i - 1 && d === cols[i - 1] + 1) cur.b = i;
    else if (inside) { cur = { a: i, b: i }; seg.push(cur); }
  });
  seg.forEach(g => { g.cl = cols[g.a] > s; g.cr = cols[g.b] < e; });
  return seg;
}
const matches = c => {
  if (!S.q) return true;
  const q = S.q.toLowerCase();
  return [c.testo, c.tk, c.cliente, c.assenza, c.note, c.tipo, $T.v(c.stato), $T.v(c.tipo), $T.v(c.assenza), ...impsOf(c).map(id => S.imp.get(id).nome)].some(v => String(v || "").toLowerCase().includes(q));
};

const telefono = window.matchMedia("(max-width: 760px)");
telefono.addEventListener("change", () => render());
function agendaHtml(rid) {
  const mie = all().filter(c => c.risorsa === rid);
  let h = "";
  for (let d = S.week; d < S.week + 7 * S.weeks; d++) {
    const oggi = mie.filter(c => toN(c.inizio) <= d && toN(c.fine) >= d && (isWork(d) || c.kind !== "assenza"));
    if (dow(d) > 4 && !oggi.length) continue;
    h += `<h3 class="${d === TODAY ? "today" : ""}">${GG[dow(d)]} ${dd(d)}${d === TODAY ? $T(" · oggi") : ""}${HOL[toIso(d)] ? " · " + esc(HOL[toIso(d)]) : ""}</h3>`;
    h += oggi.map(c => {
      const abs = c.kind === "assenza", label = abs ? ($T.v(c.assenza) || $T("Assenza")) : cardLabel(c);
      const cls = ["card", abs ? "abs" : c.hist ? "hist" : (ST_CLS[c.stato] || "s-plan"), S.q ? (matches(c) ? "hit" : "dim") : ""].join(" ");
      const meta = abs ? esc(c.note || "") : [$T.v(c.stato), c.tk, Array.isArray(c.foto) && c.foto.length ? c.foto.length + $T(" foto") : ""].filter(Boolean).map(esc).join(" · ");
      return `<div class="${cls}" data-id="${esc(c.id)}" tabindex="0" role="button"><div class="t">${esc(label)}</div>${meta ? `<div class="m">${meta}</div>` : ""}</div>`;
    }).join("") || $T.t`<div class="nulla">Nessun lavoro</div>`;
  }
  return h;
}

/* ---------- disegno ---------- */
function render() {
  if (S.drag) { S.pending = true; return; }
  const cols = columns(), N = cols.length;
  $("wlabel").innerHTML = (S.weeks === 1 ? $T("Settimana ") + isoWeek(S.week) : $T("Settimane ") + isoWeek(S.week) + "–" + isoWeek(S.week + 7)) +
    "<small>" + range(cols[0], cols[N - 1]) + " " + new Date(cols[N - 1] * DAY).getUTCFullYear() + "</small>";
  $("v1").setAttribute("aria-pressed", S.weeks === 1); $("v2").setAttribute("aria-pressed", S.weeks === 2);
  $("wkend").setAttribute("aria-pressed", S.weekend);
  $("newBtn").disabled = !S.canWrite || !S.res.length;
  document.body.classList.toggle("can-write", S.canWrite);

  const ready = S.gotRes && S.gotCards;
  if (S.noDb || !ready || !S.res.length) {
    $("board").hidden = true; $("empty").hidden = false; $("kpis").innerHTML = ""; $("areas").innerHTML = "";
    if (S.noDb) $("empty").innerHTML = $T("<h2>Pianificazione non caricata</h2><p>Non riesco a leggere i dati. Controlla la connessione e riprova.</p>") +
      $T('<button class="btn primary" data-act="reload">Riprova</button>');
    else if (!ready) $("empty").innerHTML = $T("<h2>Caricamento della pianificazione…</h2><p>Risorse, lavori e assenze arrivano dal salvataggio condiviso del team.</p>");
    else $("empty").innerHTML = $T("<h2>Nessuna risorsa in pianificazione</h2><p>Aggiungi i tecnici e i subappaltatori: poi potrai assegnare lavori e assenze giorno per giorno.</p>") +
      (S.canWrite ? $T('<button class="btn primary" data-act="res">Aggiungi la prima risorsa</button>') : "");
    return;
  }
  $("board").hidden = false; $("empty").hidden = true;

  const rm = resById(), hrows = histRows(cols);
  const rowsAll = [{ id: NONE, nome: $T("Da assegnare"), area: "", tipo: "", ore: 0 }, ...S.res, ...hrows];
  const data = compute(cols, rowsAll);
  const workIdx = cols.map((d, i) => isWork(d) ? i : -1).filter(i => i >= 0);
  const sum = (rid, k) => workIdx.reduce((t, i) => t + data.get(rid)[i][k], 0);
  const flagsOf = rid => data.get(rid).map(x => rid !== NONE && isWork(x.d) && ((x.full && x.work) || x.load > x.cap + 0.01));
  const isLive = cols[N - 1] >= toN(LIVE_FROM);

  /* filtri: area, tecnico, regione → righe e card mostrate */
  const first = cols[0], lastD = cols[N - 1];
  const inRange = c => toN(c.fine) >= first && toN(c.inizio) <= lastD;
  const regOk = c => c.kind === "assenza" || !S.reg || (S.reg === "__none" ? !regionOf(c, rm) : regionOf(c, rm) === S.reg);
  const byRes = new Map(), known = new Set(rowsAll.map(r => r.id));
  for (const c of all()) {
    if (!regOk(c)) continue;
    const rid = known.has(c.risorsa) ? c.risorsa : NONE;
    if (!byRes.has(rid)) byRes.set(rid, []); byRes.get(rid).push(c);
  }
  const hasWork = rid => (byRes.get(rid) || []).some(c => c.kind !== "assenza" && inRange(c) && segments(c, cols).length);
  const rowShown = r => (!S.tec || r.id === S.tec) && (!S.reg || hasWork(r.id)) && (!S.issues || (r.id !== NONE && flagsOf(r.id).some(Boolean)));
  const areaRows = a => S.res.filter(r => r.area === a).concat(hrows.filter(r => r.area === a));
  const useArea = S.tec ? "" : S.area;
  const groups = [{ key: "__none", name: $T("Da assegnare"), c: "", rows: [{ id: NONE, nome: $T("Senza tecnico"), area: "", tipo: "", ore: 0 }] },
    ...AREAS.filter(a => !useArea || a === useArea).map(a => ({ key: a, name: a, c: a, rows: areaRows(a) })),
    ...(useArea ? [] : [{ key: "__other", name: $T("Altre"), c: "", rows: S.res.concat(hrows).filter(r => !AREAS.includes(r.area)) }])];
  groups.forEach(g => {
    if (g.key === "__none") g.shown = !S.tec && !S.issues && (hasWork(NONE) || (S.canWrite && isLive && !S.reg)) ? g.rows : [];
    else g.shown = g.rows.filter(rowShown);
  });
  const shownRes = groups.flatMap(g => g.shown).filter(r => r.id !== NONE);
  const shownIds = new Set(shownRes.map(r => r.id).concat(groups[0].shown.length ? [NONE] : []));

  /* indicatori: calcolati sulle righe mostrate */
  let L = 0, C = 0, conflicts = 0;
  shownRes.forEach(r => { if (r.tipo === "Interno") { L += sum(r.id, "load"); C += sum(r.id, "cap"); } conflicts += flagsOf(r.id).filter(Boolean).length; });
  const vis = [...byRes.entries()].filter(([rid]) => shownIds.has(rid)).flatMap(([, cs]) => cs).filter(inRange);
  const tbc = vis.filter(c => c.kind !== "assenza" && c.stato === "Da confermare").length;
  const lav = vis.filter(c => c.kind !== "assenza").length;
  const absent = vis.filter(c => c.kind === "assenza").length;
  const scopeName = S.tec ? ((rowsAll.find(r => r.id === S.tec) || {}).nome || "tecnico") : S.reg ? (S.reg === "__none" ? $T("senza regione") : S.reg) : S.area || "team";
  const unassigned = S.cards.filter(c => c.kind !== "assenza" && !rm.has(c.risorsa) && c.stato !== "Annullato" && c.stato !== "Completato").length;
  const u = C ? L / C : 0;
  $("kpis").innerHTML =
    $T.t`<div class="stat ${pclass(u)}"><span class="l">Utilizzo ${esc(scopeName)}</span><span class="v">${Math.round(u * 100)}%<small>${fmt(L)} / ${fmt(C)} h</small></span><span class="gauge"><i class="g-${pclass(u)}" style="width:${Math.min(100, Math.round(u * 100))}%"></i></span></div>` +
    $T.t`<div class="stat"><span class="l">Ore libere</span><span class="v">${Math.round(Math.max(0, C - L))}<small>interni</small></span></div>` +
    $T.t`<button class="stat ${conflicts ? "crit" : "ok"}" id="kIssues" aria-pressed="${S.issues}" title="Mostra solo le risorse con conflitti"><span class="l">Conflitti</span><span class="v">${conflicts}<small>${conflicts === 1 ? $T("giorno") : $T("giorni")} · ${S.issues ? $T("filtro attivo") : $T("filtra")}</small></span></button>` +
    $T.t`<div class="stat"><span class="l">Lavori nel periodo</span><span class="v">${lav}<small>${absent} assenze</small></span></div>` +
    $T.t`<div class="stat ${tbc ? "warn" : ""}"><span class="l">Da confermare</span><span class="v">${tbc}</span></div>` +
    $T.t`<div class="stat ${unassigned ? "warn" : ""}"><span class="l">Senza tecnico</span><span class="v">${unassigned}</span></div>`;

  const areaCount = a => S.res.filter(r => r.area === a).length;
  $("areas").innerHTML = [["", $T("Tutte le aree")], ...AREAS.map(a => [a, a])].map(([v, l]) =>
    `<button class="chip" data-area="${esc(v)}" aria-pressed="${!S.tec && S.area === v}">${v ? `<span class="dot" style="--c:var(${AREA_C[v]})"></span>` : ""}${esc(l)}${v ? `<span class="n">${areaCount(v)}</span>` : ""}</button>`).join("");

  /* selettori tecnico e regione */
  const tecOpts = AREAS.map(a => {
    const rs = S.res.filter(r => r.area === a).concat(hrows.filter(r => r.area === a)); if (!rs.length) return "";
    return `<optgroup label="${esc(a)}">` + rs.map(r => `<option value="${esc(r.id)}" ${S.tec === r.id ? "selected" : ""}>${esc(r.nome)}${r.hist ? $T(" (storico)") : r.tipo === "Subappalto" ? $T(" (subappalto)") : ""}</option>`).join("") + `</optgroup>`;
  }).join("");
  const tecMissing = S.tec && !rowsAll.some(r => r.id === S.tec) ? $T.t`<option value="${esc(S.tec)}" selected>${esc(S.tecName || $T("Tecnico"))} (assente nel periodo)</option>` : "";
  $("fTec").innerHTML = $T.t`<option value="">Tutti</option>` + tecMissing + tecOpts;
  const regCount = new Map(); let regNone = 0;
  all().forEach(c => {
    if (c.kind === "assenza" || !inRange(c)) return;
    const rid = known.has(c.risorsa) ? c.risorsa : NONE, r = rowsAll.find(x => x.id === rid);
    if (S.tec && rid !== S.tec) return;
    if (!S.tec && S.area && r && r.area !== S.area) return;
    const g = regionOf(c, rm); if (g) regCount.set(g, (regCount.get(g) || 0) + 1); else regNone++;
  });
  const regList = REGIONI.slice().sort((a, b) => (regCount.get(b) || 0) - (regCount.get(a) || 0) || a.localeCompare(b, "it"));
  $("fReg").innerHTML = $T.t`<option value="">Tutte</option>` +
    regList.map(g => `<option value="${esc(g)}" ${S.reg === g ? "selected" : ""}>${esc(g)}${regCount.get(g) ? ` · ${regCount.get(g)}` : ""}</option>`).join("") +
    $T.t`<option value="__none" ${S.reg === "__none" ? "selected" : ""}>Non indicata${regNone ? ` · ${regNone}` : ""}</option>`;
  $("selTec").classList.toggle("on", !!S.tec); $("selReg").classList.toggle("on", !!S.reg);
  $("fClear").hidden = !(S.tec || S.reg || S.area || S.issues);

  /* griglia */
  const b = $("board");
  /* telefono, "I miei lavori": elenco giorno per giorno della propria riga, al posto del tabellone */
  const mio = telefono.matches && S.res.find(r => r.tipo !== "Subappalto" && S.me && corrisponde(r.nome, { email: S.me.email, tok: new Set(nomeTok(S.me.nome)) }));
  const agenda = !!mio && (S.mine ?? S.role === "tecnico");
  $("mineBtn").hidden = !mio; $("mineBtn").setAttribute("aria-pressed", agenda);
  $("moreBtn").classList.toggle("on", !!(S.tec || S.reg || S.area || S.issues || S.q));
  document.body.classList.toggle("agenda-on", agenda);
  b.classList.toggle("agenda", agenda);
  if (agenda) { b.style.width = ""; b.innerHTML = agendaHtml(mio.id); return; }
  b.style.gridTemplateColumns = `var(--rh) repeat(${N}, minmax(var(--cm), 1fr))`;
  b.style.width = `max(100%, calc(var(--rh) + ${N} * var(--cm)))`;
  let h = $T.t`<div class="corner">Risorse</div>`;
  cols.forEach((d, i) => {
    const cls = ["dh", d === TODAY ? "today" : "", !isWork(d) ? "off" : "", i > 0 && dow(d) === 0 ? "wkstart" : ""].join(" ");
    const hol = HOL[toIso(d)], dt = new Date(d * DAY);
    h += `<div class="${cls}"><span class="num">${dt.getUTCDate()}</span><span class="tx"><span class="wd">${GG[dow(d)]}</span>` +
      `<span class="mo ${hol ? "hol" : ""}">${hol ? esc(hol) : MESI[dt.getUTCMonth()] + " " + dt.getUTCFullYear()}</span></span>${dow(d) === 0 ? $T.t`<span class="wk">S${isoWeek(d)}</span>` : ""}</div>`;
  });

  let shownAny = false;
  for (const g of groups) {
    const rows = g.shown;
    if (!rows.length) continue;
    shownAny = true;
    const open = !S.collapsed.has(g.key);
    let info;
    if (g.key === "__none") info = $T.t`${(byRes.get(NONE) || []).filter(c => segments(c, cols).length).length} nel periodo`;
    else {
      let gl = 0, gc = 0; rows.forEach(r => { if (r.tipo === "Interno") { gl += sum(r.id, "load"); gc += sum(r.id, "cap"); } });
      const p = gc ? gl / gc : 0;
      info = `${rows.length} ${rows.length === 1 ? $T("risorsa") : $T("risorse")}<span class="pct ${pclass(p)}">${Math.round(p * 100)}%</span>`;
    }
    h += `<button class="gh" data-group="${esc(g.key)}" aria-expanded="${open}" style="--c:var(${AREA_C[g.c] || "--a-none"})"><span class="lbl"><span class="car">▼</span><span class="tagA">${esc(g.name)}</span><span class="info">${info}</span></span></button>`;
    if (!open) continue;
    for (const r of rows) {
      const arr = data.get(r.id), flags = flagsOf(r.id), hist = !!r.hist;
      const ac = `var(${AREA_C[r.area] || "--a-none"})`;
      if (r.id === NONE) h += $T.t`<div class="rh none"><span class="av" style="--c:var(--a-none)">?</span><div class="n">Senza tecnico</div><div class="mt">trascina su una risorsa per assegnare</div></div>`;
      else {
        const l = sum(r.id, "load"), cp = sum(r.id, "cap"), p = cp ? l / cp : (l ? 2 : 0);
        const tag = r.tipo === "Subappalto" ? $T('<span class="tag">Subappalto</span>') : hist ? $T('<span class="tag">Storico</span>') : $T.t`<span>${esc(fmt(+r.ore))} h/g</span>`;
        h += `<div class="rh" title="${esc(r.nome)}"><span class="av ${r.tipo === "Subappalto" ? "sub" : ""} ${hist ? "hist" : ""}" style="--c:${ac}">${esc(initials(r.nome))}</span>` +
          `<div class="n">${esc(r.nome)}</div><div class="mt">${tag}<span class="hrs">${fmt(l)}/${fmt(cp)} h</span></div>` +
          `<div class="meter"><i class="${pclass(p)}" style="width:${Math.min(100, Math.round(p * 100))}%"></i></div></div>`;
      }
      const segs = [];
      (byRes.get(r.id) || []).forEach(c => segments(c, cols).forEach(sg => segs.push({ c, ...sg })));
      segs.sort((x, y) => x.a - y.a || (x.c.kind === "assenza" ? 0 : 1) - (y.c.kind === "assenza" ? 0 : 1) || (y.b - y.a) - (x.b - x.a));
      const lanes = [];
      segs.forEach(sg => { let k = lanes.findIndex(end => end < sg.a); if (k < 0) { k = lanes.length; lanes.push(-1); } lanes[k] = sg.b; sg.lane = k; });
      const nl = Math.max(1, lanes.length);
      h += `<div class="lane${r.id === NONE && !segs.length ? " slim" : ""}" data-row="${esc(r.id)}" style="grid-column:2/-1;grid-template-columns:repeat(${N},minmax(0,1fr));grid-template-rows:repeat(${nl},auto) minmax(18px,1fr)">`;
      cols.forEach((d, i) => {
        const x = arr[i], addable = S.canWrite && !hist && toIso(d) >= LIVE_FROM;
        const cls = ["cell", !isWork(d) ? "off" : "", d === TODAY ? "today" : "", flags[i] ? "over flag" : "", addable ? "add" : "", i > 0 && dow(d) === 0 ? "wkstart" : ""].join(" ");
        const flag = flags[i] ? (x.full && x.work ? $T("assente") : `${fmt(x.load)}/${fmt(x.cap)} h`) : "";
        h += `<div class="${cls}" data-res="${esc(r.id)}" data-day="${d}"${hist ? ' data-hist="1"' : ""}${flag ? ` data-flag="${flag}"` : ""} style="grid-column:${i + 1};grid-row:1/-1"></div>`;
      });
      segs.forEach(sg => {
        const c = sg.c, abs = c.kind === "assenza";
        const s = toN(c.inizio), e = toN(c.fine);
        const clash = !abs && !c.hist && COUNTED.has(c.stato) && arr.some((x, i) => i >= sg.a && i <= sg.b && x.full && isWork(x.d));
        const cls = ["card", abs ? "abs" : c.hist ? "hist" : (ST_CLS[c.stato] || "s-plan"), c.hist ? "ro" : "", sg.cl ? "cl" : "", sg.cr ? "cr" : "", clash ? "clash" : "", S.q ? (matches(c) ? "hit" : "dim") : ""].join(" ");
        const label = abs ? ($T.v(c.assenza) || $T("Assenza")) + (c.ore ? ` · ${fmt(+c.ore)} h` : "") : cardLabel(c);
        const meta = abs ? (c.note ? `<span>${esc(c.note)}</span>` : "") :
          `${c.prio === "Alta" && !c.hist ? $T('<span class="p">ALTA</span>') : ""}${c.tk ? `<span>${esc(c.tk)}</span>` : ""}${Array.isArray(c.foto) && c.foto.length ? $T.t`<span>${c.foto.length} foto</span>` : ""}${e > s ? `<span>${range(s, e)}</span>` : ""}${c.hist && c.tipo && c.tipo !== "Altro" ? `<span>${esc($T.v(c.tipo))}</span>` : ""}`;
        h += `<div class="${cls}" data-id="${esc(c.id)}" tabindex="0" role="button" aria-label="${esc(label)}" title="${esc(label + " · " + range(s, e))}" style="grid-column:${sg.a + 1}/${sg.b + 2};grid-row:${sg.lane + 1}">` +
          `<div class="t">${esc(label)}</div>` + (meta ? `<div class="m">${meta}</div>` : "") +
          (S.canWrite && !c.hist && !sg.cr ? '<span class="grip" aria-hidden="true"></span>' : "") + `</div>`;
      });
      h += `</div>`;
    }
  }
  if (!shownAny) h += $T.t`<div class="nores" style="grid-column:1/-1"><b>Nessun lavoro con questi filtri</b><span>Cambia settimana o <button class="clear" data-act="clear">azzera i filtri</button>.</span></div>`;
  b.innerHTML = h;
}

/* ---------- avvisi ---------- */
let tTimer = null, undoFn = null;
function toast(msg, undo, ms) {
  $("tmsg").textContent = msg; undoFn = undo || null; $("tundo").hidden = !undo; $("toast").hidden = false;
  clearTimeout(tTimer); tTimer = setTimeout(() => { $("toast").hidden = true; undoFn = null; }, ms || (undo ? 7000 : 3500));
}
$("tundo").addEventListener("click", () => { $("toast").hidden = true; const f = undoFn; undoFn = null; if (f) f(); });

/* ---------- scrittura ---------- */
async function write(fn) {
  if (!S.canField) return false;   // i tecnici arrivano qui solo da stato, ore, note e foto (ogni altra modifica controlla S.canWrite)
  S.saving++;
  try {
    await fn();
    // salva su archivio solo le voci cambiate, fondendole con le modifiche dei colleghi (vedi SYNC più sotto)
    const ok = await Promise.all(SYNC_FILES.map(flush));
    return ok.every(Boolean);
  } catch (e) {
    console.error("Write error", e);
    toast($T("Modifica non salvata"));
    return false;
  } finally { S.saving--; }
}
function showReadOnly() {
  if (S.canWrite) { $("banner").hidden = true; return; }
  $("banner").hidden = false;
  $("banner").textContent = S.canField ?
    $T("Accesso tecnico: nei lavori puoi aggiornare stato, ore, note e foto. Date, risorse e nuovi lavori li gestisce chi pianifica.") :
    $T("Sola lettura: puoi consultare il planner ma non modificarlo. Per i permessi rivolgiti all'amministratore del planner.");
}
/* ---------- ruoli ----------
   ruoli.json nella cartella dei dati (non nel codice): { dominio, amministratori, pianificatori, tecnici, tecnici_da_risorse }.
   Ogni voce è un indirizzo email oppure un nome (vale se tutte le sue parole sono nel nome dell'account).
   amministratore = tutto; pianificatore = pianificazione completa (lavori, assenze, risorse); tecnico = stato, ore, note e foto
   dei lavori; chiunque altro del dominio = sola lettura. Senza ruoli.json leggibile: sola lettura per tutti. */
const nomeTok = t => normTxt(t).split(" ").filter(w => w.length > 1);
function corrisponde(voce, me) {
  voce = String(voce || "").trim().toLowerCase(); if (!voce) return false;
  if (voce.includes("@")) return voce === me.email;
  const w = nomeTok(voce); return w.length > 0 && w.every(x => me.tok.has(x));
}
async function loadRuoli() {
  const sid = await getSiteId();
  for (const p of PATH_PREFIXES) {
    try { const d = await graph(`/sites/${sid}/drive/root:/${p}${FOLDER_PATH}/ruoli.json:/content`, { cache: "no-store" }); if (d && typeof d === "object") return d; }
    catch (e) { /* prova il percorso successivo */ }
  }
  return null;
}
async function resolveRole() {
  let me = {};
  try { me = await graph("/me?$select=displayName,mail,userPrincipalName"); } catch (e) { const a = msalInstance.getAllAccounts()[0] || {}; me = { displayName: a.name, mail: a.username }; }
  const email = String(me.mail || me.userPrincipalName || "").toLowerCase();
  const who = { email, tok: new Set(nomeTok(me.displayName || "")) };
  const R = await loadRuoli(), has = k => R && Array.isArray(R[k]) && R[k].some(v => corrisponde(v, who));
  S.me = { nome: me.displayName || "", email };
  if (R && R.dominio && !email.endsWith("@" + String(R.dominio).toLowerCase())) throw new Error($T("Accesso riservato agli account aziendali."));
  S.role = has("amministratori") ? "amministratore" : has("pianificatori") ? "pianificatore" : has("tecnici") ? "tecnico" : "lettura";
  S.ruoli = R;
  S.isAdmin = S.role === "amministratore";
  S.canWrite = S.isAdmin || S.role === "pianificatore";
  S.canField = S.canWrite || S.role === "tecnico";
}
function roleFromRisorse() {   // tecnici in campo: chi ha il nome di una risorsa del planner
  if (S.role !== "lettura" || !S.ruoli || !S.ruoli.tecnici_da_risorse || !S.me) return;
  const who = { email: S.me.email, tok: new Set(nomeTok(S.me.nome)) };
  if (S.res.some(r => r.tipo !== "Subappalto" && corrisponde(r.nome, who))) { S.role = "tecnico"; S.canField = true; }
}
const lavRef = id => S.db.collection("lavori").doc(id);
async function patchCard(id, patch, label) {
  const c = S.cards.find(x => x.id === id); if (!c) return;
  const prev = {}; Object.keys(patch).forEach(k => prev[k] = c[k] ?? null);
  Object.assign(c, patch); render();
  const ok = await write(() => lavRef(id).update({ ...patch, updatedAt: new Date().toISOString() }));
  if (ok && label) toast(label, () => patchCard(id, prev, $T("Modifica annullata")));
}

/* ---------- trascinamento ---------- */
const board = $("board");
/* ---------- maniglia: alza/abbassa la tabella (trascina verso l'alto per dare piu' spazio alla tabella) ---------- */
const bandEl = document.querySelector("header.band"), splitEl = $("split"), HMIN = 64;
function setHH(px, persist) {
  const max = Math.max(HMIN, window.innerHeight - 170);
  HH = px == null ? null : Math.round(Math.min(max, Math.max(HMIN, px)));
  if (HH == null) { bandEl.classList.remove("sized"); bandEl.style.removeProperty("--hh"); }
  else { bandEl.classList.add("sized"); bandEl.style.setProperty("--hh", HH + "px"); }
  if (persist) savePref();
}
if (typeof pref.hh === "number") setHH(pref.hh);
let sp = null;
splitEl.addEventListener("pointerdown", ev => {
  if (ev.button !== 0) return;
  sp = { y: ev.clientY, h: bandEl.offsetHeight }; splitEl.classList.add("on"); splitEl.setPointerCapture(ev.pointerId); ev.preventDefault();
});
splitEl.addEventListener("pointermove", ev => { if (sp) setHH(sp.h + ev.clientY - sp.y); });
const spEnd = () => { if (!sp) return; sp = null; splitEl.classList.remove("on"); savePref(); };
splitEl.addEventListener("pointerup", spEnd);
splitEl.addEventListener("pointercancel", spEnd);
splitEl.addEventListener("dblclick", () => setHH(null, true));
splitEl.addEventListener("keydown", ev => {
  if (ev.key === "ArrowUp" || ev.key === "ArrowDown") { ev.preventDefault(); setHH(bandEl.offsetHeight + (ev.key === "ArrowDown" ? 24 : -24), true); }
  else if (ev.key === "Home" || ev.key === "Enter") { ev.preventDefault(); setHH(null, true); }
});
window.addEventListener("resize", () => { if (HH != null) setHH(HH); });
let suppressClick = false;
function dayAt(lane, x) {
  for (const el of lane.querySelectorAll(".cell")) { const r = el.getBoundingClientRect(); if (x >= r.left && x < r.right) return el; }
  return null;
}
function moveRange(c, grab, target) {
  const s = toN(c.inizio), e = toN(c.fine), wd = countWork(s, e);
  if (isWork(target) && wd > 0) {
    const off = Math.max(0, countWork(s, grab) - (isWork(grab) ? 1 : 0));
    const ns = subWork(target, off);
    return [ns, addWork(ns, wd - 1)];
  }
  const ns = target - (grab - s);
  return [ns, ns + (e - s)];
}
const clearDrop = () => board.querySelectorAll(".cell.drop").forEach(el => el.classList.remove("drop"));
function markDrop(rid, a, b) {
  clearDrop();
  board.querySelectorAll(`.cell[data-res="${CSS.escape(rid)}"]`).forEach(el => { const d = +el.dataset.day; if (d >= a && d <= b) el.classList.add("drop"); });
}
board.addEventListener("pointerdown", ev => {
  if (!S.canWrite || ev.button !== 0 || ev.pointerType === "touch") return;
  const card = ev.target.closest(".card"); if (!card) return;
  const c = S.cards.find(x => x.id === card.dataset.id); if (!c) return;
  const lane = card.parentElement, cell = dayAt(lane, ev.clientX), r = card.getBoundingClientRect();
  S.drag = { id: c.id, el: card, x0: ev.clientX, y0: ev.clientY, started: false, resize: !!ev.target.closest(".grip"),
    grab: cell ? +cell.dataset.day : toN(c.inizio), dx: ev.clientX - r.left, dy: ev.clientY - r.top, target: null };
  card.setPointerCapture(ev.pointerId);
  ev.preventDefault();
});
board.addEventListener("pointermove", ev => {
  const D = S.drag; if (!D) return;
  if (!D.started) {
    if (Math.hypot(ev.clientX - D.x0, ev.clientY - D.y0) < 5) return;
    D.started = true; document.body.classList.add("is-dragging"); D.el.classList.add("src");
    if (!D.resize) { const g = D.el.cloneNode(true); g.classList.add("ghost"); g.classList.remove("src"); g.style.width = D.el.offsetWidth + "px"; document.body.appendChild(g); D.ghost = g; }
  }
  const c = S.cards.find(x => x.id === D.id);
  if (D.ghost) { D.ghost.style.left = (ev.clientX - D.dx) + "px"; D.ghost.style.top = (ev.clientY - D.dy) + "px"; }
  if (D.resize) {
    const lane = D.el.parentElement, cell = dayAt(lane, ev.clientX); if (!cell) return;
    const ne = Math.max(toN(c.inizio), +cell.dataset.day);
    D.target = { rid: c.risorsa, s: toN(c.inizio), e: ne };
    markDrop(lane.dataset.row, D.target.s, ne); return;
  }
  const under = document.elementFromPoint(ev.clientX, ev.clientY), cell = under && under.closest(".cell");
  if (!cell || cell.dataset.hist) { clearDrop(); D.target = null; return; }
  const [ns, ne] = moveRange(c, D.grab, +cell.dataset.day);
  if (toIso(ns) < LIVE_FROM) { clearDrop(); D.target = null; return; }
  D.target = { rid: cell.dataset.res, s: ns, e: ne };
  markDrop(cell.dataset.res, ns, ne);
});
function endDrag(commit) {
  const D = S.drag; if (!D) return;
  S.drag = null; document.body.classList.remove("is-dragging");
  if (D.ghost) D.ghost.remove(); D.el.classList.remove("src"); clearDrop();
  if (D.started) { suppressClick = true; setTimeout(() => suppressClick = false, 0); }
  if (D.started && commit && D.target) {
    const c = S.cards.find(x => x.id === D.id), rm = resById();
    const patch = {}, ni = toIso(D.target.s), nf = toIso(D.target.e), newRid = D.target.rid === NONE ? "" : D.target.rid;
    if (ni !== c.inizio) patch.inizio = ni;
    if (nf !== c.fine) patch.fine = nf;
    if (!D.resize && newRid !== (rm.has(c.risorsa) ? c.risorsa : "")) patch.risorsa = newRid;
    if (Object.keys(patch).length) {
      const who = newRid ? (rm.get(newRid) || {}).nome : $T("Da assegnare");
      S.pending = false;
      patchCard(D.id, patch, D.resize ? $T.t`Durata: ${range(D.target.s, D.target.e)}` : $T.t`Spostato su ${who} · ${range(D.target.s, D.target.e)}`);
      return;
    }
  }
  if (D.started || S.pending) { S.pending = false; render(); }
}
board.addEventListener("pointerup", () => endDrag(true));
board.addEventListener("pointercancel", () => endDrag(false));
document.addEventListener("keydown", ev => { if (ev.key === "Escape") { if (S.drag) endDrag(false); else if (!$("drawer").hidden) askClose(); } });
board.addEventListener("click", ev => {
  if (suppressClick) return;
  const gh = ev.target.closest(".gh");
  if (gh) { const k = gh.dataset.group; S.collapsed.has(k) ? S.collapsed.delete(k) : S.collapsed.add(k); savePref(); render(); return; }
  const card = ev.target.closest(".card");
  if (card) { openCard(cardById(card.dataset.id)); return; }
  const cell = ev.target.closest(".cell.add");
  if (cell) {
    const d = +cell.dataset.day, rid = cell.dataset.res === NONE ? "" : cell.dataset.res;
    openCard(null, { risorsa: rid, inizio: toIso(d), fine: toIso(d), stato: rid ? "Pianificato" : "Da pianificare" });
  }
});
board.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.classList.contains("card")) { ev.preventDefault(); openCard(cardById(ev.target.dataset.id)); } });

/* ---------- scheda lavoro ---------- */
let edit = null;
function resOptions(sel, withNone) {
  let o = withNone ? $T.t`<option value="" ${!sel ? "selected" : ""}>— Da assegnare —</option>` : "";
  [...AREAS, ""].forEach(a => {
    const rs = S.res.filter(r => a ? r.area === a : !AREAS.includes(r.area)); if (!rs.length) return;
    o += `<optgroup label="${esc(a || $T("Altre"))}">` + rs.map(r => `<option value="${esc(r.id)}" ${r.id === sel ? "selected" : ""}>${esc(r.nome)}</option>`).join("") + `</optgroup>`;
  });
  return o;
}
function impChips(ro) {
  return edit.imps.map(id => { const d = S.imp.get(id); return d ? `<span class="ichip">${esc(d.nome)}${ro ? "" : $T.t`<button type="button" data-rmimp="${esc(id)}" aria-label="Togli ${esc(d.nome)}">×</button>`}</span>` : ""; }).join("") ||
    $T.t`<span class="sub">Nessun impianto collegato</span>`;
}
/* Impianti scelti da un elenco (anagrafica impianti.json): si cerca per nome, località o PM e si clicca il risultato,
   così l'impianto non dipende da come è scritto il testo. Un nome che non è in elenco si aggiunge all'elenco dallo stesso
   campo ("+ Aggiungi …"): chi pianifica può poi correggerlo o toglierlo dalla scheda dell'impianto. Per i lavori nuovi
   va scelto almeno un impianto, oppure spuntato "Nessun impianto" (magazzino, formazione). */
function impNote() { return edit.impExplicit ? (edit.noImp ? $T("nessun impianto") : "") : $T("riconosciuti dal testo"); }
function impField(ro) {
  return $T.t`<div class="fld"><span>Impianti${edit.isNew && !ro ? " *" : ""}<em class="auto" id="f-impnote">${impNote()}</em></span><div class="ichips" id="f-imps">${impChips(ro)}</div>` +
    (ro ? "" : $T.t`<input id="f-impadd" placeholder="Cerca l'impianto per nome o località e sceglilo dall'elenco" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="f-impres">` +
      `<div class="impres" id="f-impres" role="listbox" hidden></div>` +
      (edit.isNew ? $T.t`<label class="impnone"><input type="checkbox" id="f-noimp" ${edit.noImp ? "checked" : ""}>Nessun impianto (magazzino, formazione, attività in ufficio)</label>` : "")) + `</div>`;
}
function impCerca(q) {   // tutte le parole cercate devono stare in nome, località, id o PM dell'impianto
  const w = normTxt(q).split(" ").filter(Boolean); if (!w.length) return [];
  const out = [];
  for (const [id, d] of S.imp) {
    const t = " " + normTxt([d.nome, d.localita, id, d.pm, d.pm2].join(" ")) + " ";
    if (w.every(x => t.includes(x))) out.push([id, d, normTxt(d.nome).startsWith(w[0]) ? 0 : t.includes(" " + w[0]) ? 1 : 2]);
  }
  return out.sort((a, b) => a[2] - b[2] || String(a[1].nome).localeCompare(String(b[1].nome), "it")).slice(0, 12);
}
const nomeLibero = q => q.replace(/\s+/g, " ").trim().slice(0, 80);
function impRes(show) {
  const box = $("f-impres"), inp = $("f-impadd"); if (!box || !inp) return;
  const q = nomeLibero(inp.value);
  if (!show || !q) { box.hidden = true; box.innerHTML = ""; inp.setAttribute("aria-expanded", "false"); return; }
  const hits = impCerca(q).filter(([id]) => !edit.imps.includes(id));
  const uguale = [...S.imp.values()].some(d => normTxt(d.nome) === normTxt(q));
  box.innerHTML = hits.map(([id, d]) => `<button type="button" role="option" data-addimp="${esc(id)}">${esc(d.nome)}<small>${esc([d.localita, d.fonte === "planner" ? $T("aggiunto dal planner") : ""].filter(Boolean).join(" · ") || $T("Località non presente"))}</small></button>`).join("") +
    (uguale || hits.length || !normTxt(q) ? "" : $T.t`<button type="button" role="option" class="nuovo" data-newimp="1">+ Aggiungi "${esc(q)}" all'elenco impianti<small>Non è in anagrafica: lo aggiungi tu, poi puoi completarlo o correggerlo dalla scheda dell'impianto</small></button>`) ||
    $T.t`<div class="vuoto">Impianto già scelto. Per un impianto diverso scrivi il nome completo.</div>`;
  const first = box.querySelector("button"); if (first) first.classList.add("on");
  box.hidden = false; inp.setAttribute("aria-expanded", "true");
}
function addImp(id) {
  if (!edit || !S.imp.has(id)) return;
  if (!edit.impExplicit) edit.imps = [];   // prima scelta dall'elenco: gli impianti riconosciuti dal testo lasciano il posto alla scelta
  if (!edit.imps.includes(id)) edit.imps.push(id);
  edit.impExplicit = true; edit.noImp = false; if ($("f-noimp")) $("f-noimp").checked = false;
  const inp = $("f-impadd"); if (inp) { inp.value = ""; inp.focus(); }
  impRes(false); renderImps();
}
async function newImp() {   // nuovo impianto nell'anagrafica, con il nome scritto nel campo di ricerca
  const inp = $("f-impadd"), nome = inp ? nomeLibero(inp.value) : ""; if (!nome || !S.canWrite || !edit) return;
  const gia = [...S.imp.entries()].find(([, d]) => normTxt(d.nome) === normTxt(nome)); if (gia) { addImp(gia[0]); return; }
  const id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const body = { nome, localita: "", fonte: "planner", creato: new Date().toISOString(), creatoDa: (S.me && S.me.nome) || "" };
  S.imp.set(id, { id, ...body }); buildImpRe(); addImp(id);
  const ok = await write(() => S.db.collection("impianti").doc(id).set(body));
  if (ok) toast($T.t`"${nome}" aggiunto all'elenco impianti`);
}
const impUsi = id => S.cards.filter(c => Array.isArray(c.impianti) && c.impianti.includes(id)).length;
function impPanel(id, ro) {
  const d = S.imp.get(id); if (!d) return "";
  const r = d.referente || {}, ll = typeof d.lat === "number" && typeof d.lon === "number", nuovo = d.fonte === "planner";
  const maps = ll ? `https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.localita || d.nome)}`;
  const tel = (r.tel || []).map(t => $T.t`<span class="copy"><span class="mono">${esc(t)}</span><button type="button" data-copy="${esc(t)}">Copia</button></span>`).join("");
  const mail = (r.email || []).map(e => $T.t`<span class="copy"><span>${esc(e)}</span><button type="button" data-copy="${esc(e)}">Copia</button></span>`).join("");
  const kw = d.kw && !isNaN(+d.kw) ? fmt(+d.kw) + " kWp" : d.kw;
  return `<section class="imp"><header><b>${esc(d.nome)}</b><span>${[d.tipo, kw, d.regione].filter(Boolean).map(esc).join(" · ")}</span></header><dl>` +
    (nuovo && !ro && S.canWrite ? $T.t`<dt>Nome</dt><dd><input data-impf="nome" data-imp="${esc(id)}" value="${esc(d.nome || "")}" aria-label="Nome impianto"></dd>` : "") +
    $T.t`<dt>Località</dt><dd>${nuovo && !ro && S.canWrite ? $T.t`<input data-impf="localita" data-imp="${esc(id)}" value="${esc(d.localita || "")}" placeholder="Comune (provincia)" aria-label="Località impianto">` : esc(d.localita || "—")}</dd>` +
    $T.t`<dt>Indirizzo</dt><dd>${ro || !S.canWrite ? esc(d.indirizzo || $T("Non presente in anagrafica")) : $T.t`<input data-impf="indirizzo" data-imp="${esc(id)}" value="${esc(d.indirizzo || "")}" placeholder="${nuovo ? $T("Via, numero civico") : $T("Non presente in anagrafica: inseriscilo qui")}" aria-label="Indirizzo impianto">`}</dd>` +
    $T.t`<dt>Coordinate</dt><dd>${ll ? `<span class="mono">${d.lat.toFixed(5)}, ${d.lon.toFixed(5)}</span>` : `<span class="sub">${esc(d.coord || $T("Non presenti in anagrafica"))}</span>`}<a href="${maps}" target="_blank" rel="noopener">Apri in Google Maps ↗</a></dd>` +
    $T.t`<dt>Referente</dt><dd>${r.nome ? `<b>${esc(r.nome)}</b>` : ""}${tel}${mail}${!r.nome && !tel && !mail ? (r.testo ? esc(r.testo) : $T("Non presente in anagrafica")) : ""}</dd>` +
    `<dt>PM</dt><dd><span>${esc(d.pm || "—")}${d.pm2 ? $T.t`<span class="sub"> · 2ª linea ${esc(d.pm2)}</span>` : ""}</span></dd>` +
    (d.tempi ? $T.t`<dt>Tempi intervento</dt><dd class="sub">${esc(d.tempi)}</dd>` : "") +
    (nuovo ? $T.t`<dt>Origine</dt><dd class="sub">Aggiunto dal planner${d.creatoDa ? $T(" da ") + esc(d.creatoDa) : ""}${d.creato ? $T(" il ") + new Date(d.creato).toLocaleDateString($T.loc) : ""}: non è nell'anagrafica di partenza</dd>` : "") +
    `</dl>${parent.OV.mappe.has(id) ? $T.t`<button type="button" class="btn" style="margin:0 14px 14px" data-mappa="${esc(id)}">Apri in iMAPS</button>` : ""}${nuovo && !ro && S.canWrite ? $T.t`<button type="button" class="btn danger impdel" data-delimp="${esc(id)}">Togli dall'elenco impianti</button>` : ""}</section>`;
}
function fotoSection(c, ro) {
  const f = Array.isArray(c.foto) ? c.foto : [];
  return $T.t`<div class="fld" id="f-fotosec"><span>Foto intervento${f.length ? ` · ${f.length}` : ""}</span><div class="fotos">` +
    f.map((x, i) => `<figure>${x.sp ? `<a title="${esc(x.nome || $T("Foto intervento"))}"><img data-fid="${esc(x.id)}" alt="${esc(x.nome || $T("Foto intervento"))}"></a>` : $T.t`<div class="fotona" title="Foto del vecchio archivio dell'app, non più disponibile">Foto non disponibile</div>`}${ro ? "" : $T.t`<button type="button" class="rmf" data-rmfoto="${i}" aria-label="Elimina foto">×</button>`}</figure>`).join("") +
    (!ro && S.assets ? $T.t`<label class="addf" id="f-addf">+ Aggiungi foto<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple data-fotoup="1" hidden></label>` : "") +
    `</div>${!f.length && (ro || !S.assets) ? $T('<span class="sub">Nessuna foto</span>') : ""}` +
    (!ro && S.assets ? `<div class="sub fotodest"><span id="f-fotosel"></span><span id="f-fotodest"></span></div>` : "") + `</div>`;
}
function renderImps() {
  if (!edit) return;
  $("f-imps").innerHTML = impChips(!S.canWrite);
  $("f-impnote").textContent = impNote();
  $("f-panels").innerHTML = edit.imps.map(id => impPanel(id, false)).join("");
}
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 2.5e6) return file;
    const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    const b = await new Promise(res => cv.toBlob(res, "image/jpeg", 0.85));
    return b || file;
  } catch (e) { return file; }
}
async function uploadAsset(blob, d, cid) {
  try { return await S.assets.upload(blob, d, cid); }
  catch (e) { toast($T("Caricamento non riuscito") + (e && e.message ? ": " + e.message : $T(". Riprova."))); return null; }
}
function openDrawer() { S.formDirty = false; $("scrim").hidden = false; $("drawer").hidden = false; }
let chiudiFino = 0;
/* Esc, clic fuori e ×: con modifiche non salvate serve una seconda pressione ("Annulla" chiude subito) */
function askClose() {
  if (formDirty() && Date.now() > chiudiFino) { chiudiFino = Date.now() + 5000; toast($T("Modifiche non salvate. Premi di nuovo per chiudere senza salvare."), null, 5000); return; }
  closeDrawer();
}
function closeDrawer() { chiudiFino = 0; S.formDirty = false; $("scrim").hidden = true; $("drawer").hidden = true; edit = null; render(); }
$("scrim").addEventListener("click", askClose);
// campi che si salvano da soli o sono solo di ricerca non contano come modifiche della scheda
$("dbody").addEventListener("input", ev => { const t = ev.target; if (t.id !== "f-impadd" && t.id !== "f-fotoimp" && !t.dataset.impf && !t.dataset.fotoup) S.formDirty = true; });
$("dbody").addEventListener("click", ev => { if (ev.target.closest("[data-st],[data-rmimp],[data-addimp],[data-newimp]")) S.formDirty = true; }, true);
$("dclose").addEventListener("click", askClose);

function openCard(c, preset) {
  if (!c && !S.canWrite) return;
  if (c && c.hist) return openHist(c);
  const isNew = !c;
  const v = isNew ? { kind: "lavoro", testo: "", tk: "", cliente: "", tipo: "Manutenzione", prio: "Media", stato: "Pianificato", ore: null, note: "", assenza: "Ferie", ...preset } : { ...c };
  edit = { id: isNew ? null : c.id, v, isNew, impExplicit: isNew || Array.isArray(v.impianti), imps: Array.isArray(v.impianti) ? v.impianti.filter(id => S.imp.has(id)) : isNew ? [] : autoImp(v.testo) };
  edit.noImp = isNew && !!v.noImp && !edit.imps.length;
  const lavoro = v.kind !== "assenza";
  edit.fo = !S.canWrite && S.canField && !isNew && lavoro;   // tecnico: aggiorna stato, ore, note e foto, non la pianificazione
  const ro = !S.canWrite ? "disabled" : "", rof = S.canWrite || edit.fo ? "" : "disabled";
  $("deyebrow").textContent = isNew ? $T("Nuovo") : (lavoro ? ($T.v(v.tipo) || $T("Lavoro")) : $T("Assenza"));
  $("dtitle").textContent = isNew ? (lavoro ? $T("Nuovo lavoro") : $T("Nuova assenza")) : lavoro ? (v.testo || $T("Lavoro")).slice(0, 60) : ($T.v(v.assenza) || $T("Assenza"));
  const wd = countWork(toN(v.inizio), toN(v.fine)), r = resById().get(v.risorsa);
  $("dbody").innerHTML =
    $T.t`<div class="kind" role="group" aria-label="Tipo"><button type="button" data-kind="lavoro" aria-pressed="${lavoro}" ${ro}>Lavoro</button><button type="button" data-kind="assenza" aria-pressed="${!lavoro}" ${ro}>Assenza</button></div>` +
    (lavoro ?
      impField(!S.canWrite) + `<div class="panels" id="f-panels">${edit.imps.map(id => impPanel(id, false)).join("")}</div>` +
      $T.t`<label class="fld"><span>Attività</span><textarea id="f-testo" ${ro} placeholder="Es. check moduli + inst. HSC">${esc(v.testo)}</textarea></label>` +
      $T.t`<div class="fld"><span>Stato</span><div class="stati" id="f-stato">${STATI.map(s => `<button type="button" data-st="${s}" aria-pressed="${v.stato === s}" style="--d:var(${ST_DOT[s]})" ${rof}>${$T.v(s)}</button>`).join("")}</div></div>`
      : $T.t`<label class="fld"><span>Tipo di assenza</span><select id="f-assenza" ${ro}>${ASSENZE.map(a => `<option value="${a}" ${v.assenza === a ? "selected" : ""}>${$T.v(a)}</option>`).join("")}</select></label>`) +
    $T.t`<label class="fld"><span>Risorsa</span><select id="f-risorsa" ${ro}>${resOptions(v.risorsa, lavoro)}</select></label>` +
    $T.t`<div class="row2"><label class="fld"><span>Dal</span><input type="date" id="f-inizio" value="${esc(v.inizio)}" min="${LIVE_FROM}" ${ro}></label>` +
    $T.t`<label class="fld"><span>Al</span><input type="date" id="f-fine" value="${esc(v.fine)}" min="${LIVE_FROM}" ${ro}></label></div>` +
    (lavoro ?
      $T.t`<div class="row2"><label class="fld"><span>Tipo intervento</span><select id="f-tipo" ${ro}>${TIPI.map(t => `<option value="${t}" ${v.tipo === t ? "selected" : ""}>${$T.v(t)}</option>`).join("")}</select></label>` +
      $T.t`<label class="fld"><span>Priorità</span><select id="f-prio" ${ro}>${["Alta", "Media", "Bassa"].map(t => `<option value="${t}" ${v.prio === t ? "selected" : ""}>${$T.v(t)}</option>`).join("")}</select></label></div>` +
      `<div class="row2"><label class="fld"><span>Ticket</span><input id="f-tk" value="${esc(v.tk)}" placeholder="TK 952" ${ro}></label>` +
      $T.t`<label class="fld"><span>Cliente</span><input id="f-cliente" value="${esc(v.cliente)}" ${ro}></label></div>` +
      $T.t`<label class="fld"><span>Regione impianto</span><select id="f-reg" ${ro}><option value="">${(() => { const a = autoRegion(v.testo, r ? r.area : ""); return a ? $T("Automatica: ") + esc(a) : $T("Automatica (non riconosciuta dal testo)"); })()}</option>` +
      REGIONI.map(g => `<option ${v.regione === g ? "selected" : ""}>${esc(g)}</option>`).join("") + `</select></label>` +
      $T.t`<label class="fld"><span>Ore stimate in totale</span><input type="number" min="0" step="0.5" id="f-ore" value="${v.ore ?? ""}" placeholder="automatico: ${fmt((r ? r.ore : 8) * Math.max(1, wd))} h" ${rof}></label>` +
      $T.t`<div class="sub">Vuoto = ore giornaliere della risorsa × giorni lavorativi (${wd || 1}).</div>`
      : $T.t`<label class="fld"><span>Ore (vuoto = giornata intera)</span><input type="number" min="0" max="12" step="0.5" id="f-ore" value="${v.ore ?? ""}" placeholder="giornata intera" ${ro}></label>`) +
    $T.t`<label class="fld"><span>Note</span><input id="f-note" value="${esc(v.note)}" ${rof}></label>` +
    (!isNew && lavoro && S.canWrite ? $T.t`<div class="fld"><span>Duplica per un collega</span><div class="dup"><select id="f-dup">${resOptions("", false)}</select><button type="button" class="btn" id="dupBtn">Duplica</button></div><div class="sub">Per lavori in squadra: stessa attività e stesse date sul collega scelto.</div></div>` : "") +
    `<div class="err" id="f-err" hidden></div>` +
    (lavoro ? (isNew ? $T.t`<div class="sub">Dopo aver salvato il lavoro potrai aggiungere le foto.</div>` : fotoSection(c, !S.canWrite && !edit.fo)) : "") +
    (c && c.updatedAt ? $T.t`<div class="sub">Ultima modifica ${new Date(c.updatedAt).toLocaleString($T.loc, { dateStyle: "short", timeStyle: "short" })}</div>` : "");
  $("dft").innerHTML = edit.fo ? $T.t`<span class="sp"></span><button class="btn" id="cancelBtn">Annulla</button><button class="btn primary" id="saveBtn">Salva</button>` : S.canWrite ?
    $T.t`${!isNew ? $T('<button class="btn danger" id="delBtn">Elimina</button>') : ""}<span class="sp"></span><button class="btn" id="cancelBtn">Annulla</button><button class="btn primary" id="saveBtn">${isNew ? $T("Aggiungi") : $T("Salva")}</button>` :
    $T.t`<span class="sp"></span><button class="btn" id="cancelBtn">Chiudi</button>`;
  openDrawer();
  if (!isNew) edit.snap = formBody(readForm());
  const f = $("f-impadd") || $("f-testo") || $("f-assenza"); if (f && S.canWrite && isNew) setTimeout(() => f.focus(), 30);
}
function openHist(c) {
  edit = null;
  const abs = c.kind === "assenza", s = toN(c.inizio), e = toN(c.fine);
  $("deyebrow").textContent = $T("Storico · ") + (abs ? $T("Assenza") : (c.tipo && c.tipo !== "Altro" ? $T.v(c.tipo) : $T("Lavoro")));
  $("dtitle").textContent = abs ? ($T.v(c.assenza) || $T("Assenza")) : $T("Lavoro registrato");
  const rowv = (k, v) => v ? `<div class="fld"><span>${k}</span><div>${esc(v)}</div></div>` : "";
  $("dbody").innerHTML = $T.t`<div class="note-ro">Questa voce viene dallo storico ed è in sola lettura. </div>` +
    rowv(abs ? $T("Note") : $T("Impianto / attività"), abs ? c.note : c.testo) + rowv($T("Risorsa"), c.hname || (resById().get(c.risorsa) || {}).nome) +
    rowv($T("Periodo"), range(s, e) + " " + new Date(e * DAY).getUTCFullYear() + (e > s ? $T.t` · ${countWork(s, e)} giorni lavorativi` : "")) +
    (abs ? rowv($T("Ore"), c.ore ? fmt(+c.ore) + " h" : $T("Giornata intera")) : rowv($T("Tipo intervento"), c.tipo !== "Altro" ? $T.v(c.tipo) : "") + rowv("Ticket", c.tk) + rowv($T("Regione impianto"), regionOf(c, resById()) || $T("Non indicata"))) +
    rowv("Area", c.harea) +
    (abs ? "" : `<div class="panels">${impsOf(c).map(id => impPanel(id, true)).join("")}</div>`);
  $("dft").innerHTML = $T.t`<span class="sp"></span><button class="btn" id="cancelBtn">Chiudi</button>`;
  openDrawer();
}
function readForm() {
  const v = edit.v, g = id => $(id) ? $(id).value : undefined;
  if (v.kind !== "assenza") { v.testo = g("f-testo").trim(); v.tipo = g("f-tipo"); v.prio = g("f-prio"); v.tk = g("f-tk").trim(); v.cliente = g("f-cliente").trim(); v.regione = g("f-reg") || ""; }
  else v.assenza = g("f-assenza");
  v.risorsa = g("f-risorsa") || ""; v.inizio = g("f-inizio"); v.fine = g("f-fine"); v.note = g("f-note").trim();
  const o = g("f-ore"); v.ore = o === "" ? null : +o;
  if (v.kind !== "assenza" && edit.impExplicit) v.impianti = edit.imps.slice();
  v.noImp = !!edit.noImp;   // serve solo a riaprire la scheda (cambio Lavoro/Assenza): non viene salvato
  return v;
}
$("dbody").addEventListener("click", ev => {
  const k = ev.target.closest("[data-kind]");
  if (k && edit) { readForm(); const v = edit.v; if (v.kind !== k.dataset.kind) { v.kind = k.dataset.kind; if (v.kind === "assenza") v.ore = null; reopen(v); } return; }
  const st = ev.target.closest("[data-st]");
  if (st && edit) { edit.v.stato = st.dataset.st; $("f-stato").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === st)); return; }
  if (ev.target.id === "dupBtn") duplicate();
});
function reopen(v) { const id = edit.id, snap = edit.snap; if (id) { openCard({ ...cardById(id), ...v }); edit.v = v; edit.snap = snap; } else openCard(null, v); S.formDirty = true; }
$("dft").addEventListener("click", async ev => {
  const t = ev.target;
  if (t.id === "cancelBtn") closeDrawer();
  if (t.id === "saveBtn") save();
  if (t.id === "delBtn") {
    if (!t.classList.contains("armed")) { t.classList.add("armed"); t.textContent = $T("Conferma eliminazione"); return; }
    const id = edit.id, old = { ...cardById(id) }; delete old.id;
    S.cards = S.cards.filter(c => c.id !== id); closeDrawer();
    const ok = await write(() => lavRef(id).delete());
    if (ok) toast($T("Eliminato"), async () => { S.cards.push({ id, ...old }); render(); await write(() => lavRef(id).set(old)); });
  }
});
/* campi del lavoro come li mostra la scheda */
function formBody(v) {
  const body = v.kind === "assenza" ?
    { kind: "assenza", risorsa: v.risorsa, assenza: v.assenza, inizio: v.inizio, fine: v.fine, ore: v.ore, note: v.note } :
    { kind: "lavoro", risorsa: v.risorsa, testo: v.testo, inizio: v.inizio, fine: v.fine, stato: v.stato, tipo: v.tipo, prio: v.prio, tk: v.tk, cliente: v.cliente, regione: v.regione || "", ore: v.ore, note: v.note };
  if (v.kind !== "assenza" && edit.impExplicit) body.impianti = edit.imps.slice();
  return body;
}
/* solo ciò che è stato cambiato in questa scheda: il resto resta com'è ora, anche se nel frattempo l'ha aggiornato un collega */
const changed = body => Object.fromEntries(Object.entries(body).filter(([k, val]) => !edit.snap || JSON.stringify(val) !== JSON.stringify(edit.snap[k])));
async function save() {
  if (edit && edit.fo) {   // tecnico: solo stato, ore e note sulla card esistente
    const v = readForm(), id = edit.id, c = cardById(id); if (!c) { closeDrawer(); return; }
    const patch = changed({ stato: v.stato, ore: v.ore, note: v.note });
    if (!Object.keys(patch).length) { closeDrawer(); return; }
    patch.updatedAt = new Date().toISOString();
    Object.assign(c, patch); closeDrawer();
    if (await write(() => lavRef(id).update(patch))) toast($T("Salvato"));
    return;
  }
  const v = readForm(), err = $("f-err");
  const bad = !v.inizio || !v.fine ? $T("Indica le date di inizio e fine.") : v.fine < v.inizio ? $T("La data di fine viene prima dell'inizio.") :
    v.inizio < LIVE_FROM ? $T("Scegli una data dal 2020 in poi.") :
    v.kind !== "assenza" && edit.isNew && !edit.imps.length && !edit.noImp ? $T("Scegli l'impianto dall'elenco (o aggiungilo se manca), oppure spunta \"Nessun impianto\".") :
    v.kind !== "assenza" && !v.testo ? $T("Scrivi l'attività.") : v.kind === "assenza" && !v.risorsa ? $T("Scegli la risorsa assente.") : "";
  if (bad) { err.textContent = bad; err.hidden = false; return; }
  const id = edit.id || S.db.collection("lavori").doc().id, isNew = !edit.id;
  const cur = isNew ? null : cardById(id);
  let body = formBody(v);
  if (cur && edit.snap && edit.snap.kind === body.kind) {
    const patch = changed(body);
    if (!Object.keys(patch).length) { closeDrawer(); return; }
    body = { ...cur, ...patch }; delete body.id;
  } else if (cur && body.kind === "lavoro" && Array.isArray(cur.foto)) body.foto = cur.foto;
  body.updatedAt = new Date().toISOString();
  const idx = S.cards.findIndex(c => c.id === id);
  if (idx >= 0) S.cards[idx] = { id, ...body }; else S.cards.push({ id, ...body });
  closeDrawer();
  const ok = await write(() => lavRef(id).set(body));
  if (ok) toast(isNew ? $T("Aggiunto") : $T("Salvato"));
}
async function duplicate() {
  const v = readForm(), to = $("f-dup").value; if (!to) return;
  const body = { kind: "lavoro", risorsa: to, testo: v.testo, inizio: v.inizio, fine: v.fine, stato: v.stato, tipo: v.tipo, prio: v.prio, tk: v.tk, cliente: v.cliente, regione: v.regione || "", ore: v.ore, note: v.note, updatedAt: new Date().toISOString() };
  if (edit.impExplicit) body.impianti = edit.imps.slice();
  const id = S.db.collection("lavori").doc().id;
  S.cards.push({ id, ...body }); render();
  const ok = await write(() => lavRef(id).set(body));
  if (ok) toast($T.t`Duplicato per ${(resById().get(to) || {}).nome}`);
}

/* ---------- impianti e foto nella scheda ---------- */
$("dbody").addEventListener("click", async ev => {
  const t = ev.target;
  const rm = t.closest("[data-rmimp]");
  if (rm && edit) { edit.imps = edit.imps.filter(id => id !== rm.dataset.rmimp); edit.impExplicit = true; renderImps(); return; }
  const ad = t.closest("[data-addimp]"); if (ad && edit) { addImp(ad.dataset.addimp); return; }
  if (t.closest("[data-newimp]") && edit) { newImp(); return; }
  const di = t.closest("[data-delimp]");
  if (di && edit && S.canWrite) {
    const id = di.dataset.delimp, d = S.imp.get(id); if (!d || d.fonte !== "planner") return;
    const altri = S.cards.filter(c => c.id !== edit.id && Array.isArray(c.impianti) && c.impianti.includes(id)).length;
    if (altri) { toast($T.t`Non si può togliere: "${d.nome}" è collegato ${altri === 1 ? $T("a un altro lavoro") : $T.t`ad altri ${altri} lavori`}.`, null, 6000); return; }
    if (!di.classList.contains("armed")) { di.classList.add("armed"); di.textContent = $T("Conferma: togli dall'elenco"); return; }
    edit.imps = edit.imps.filter(x => x !== id); S.imp.delete(id); buildImpRe(); renderImps(); render();
    const ok = await write(() => S.db.collection("impianti").doc(id).delete());
    if (ok) toast($T.t`"${d.nome}" tolto dall'elenco impianti`);
    return;
  }
  const mp = t.closest("[data-mappa]"); if (mp) { parent.postMessage({ app: "apri", id: mp.dataset.mappa }, "*"); return; }
  const cp = t.closest("[data-copy]");
  if (cp) {
    try { await navigator.clipboard.writeText(cp.dataset.copy); cp.textContent = $T("Copiato"); setTimeout(() => cp.textContent = $T("Copia"), 1500); }
    catch (e) { const s = cp.previousElementSibling; const r = document.createRange(); r.selectNodeContents(s); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
    return;
  }
  const rf = t.closest("[data-rmfoto]");
  if (rf && edit && edit.id) {
    if (!rf.classList.contains("armed")) { rf.classList.add("armed"); rf.title = $T("Clicca di nuovo per eliminare"); return; }
    const c = cardById(edit.id), list = (c.foto || []).slice(), [gone] = list.splice(+rf.dataset.rmfoto, 1);
    c.foto = list; $("f-fotosec").outerHTML = fotoSection(c, false); render();
    const ok = await write(() => lavRef(c.id).update({ foto: list, updatedAt: new Date().toISOString() }));
    if (ok && gone && gone.id && gone.sp && S.assets) for (const fid of [gone.id].concat(gone.copie || [])) { try { await S.assets.delete(fid); } catch (e) { /* solo gli editor possono cancellare il file: resta nell'archivio */ } }
  }
});
$("dbody").addEventListener("input", ev => { if (ev.target.id === "f-impadd" && edit) impRes(true); });
$("dbody").addEventListener("keydown", ev => {
  if (ev.target.id !== "f-impadd" || !edit) return;
  const box = $("f-impres"), opts = box && !box.hidden ? [...box.querySelectorAll("button")] : [], i = opts.findIndex(b => b.classList.contains("on"));
  if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && opts.length) {
    ev.preventDefault(); const j = (i + (ev.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
    opts.forEach((b, k) => b.classList.toggle("on", k === j)); opts[j].scrollIntoView({ block: "nearest" });
  } else if (ev.key === "Enter") { ev.preventDefault(); const b = opts[Math.max(0, i)]; if (b) b.click(); }
  else if (ev.key === "Escape" && box && !box.hidden) { ev.preventDefault(); ev.stopPropagation(); impRes(false); }
});
$("dbody").addEventListener("change", async ev => {
  const t = ev.target;
  if (t.id === "f-noimp" && edit) {
    edit.noImp = t.checked;
    if (t.checked) { edit.imps = []; edit.impExplicit = true; impRes(false); renderImps(); }
    else $("f-impnote").textContent = impNote();
    return;
  }
  if (t.dataset.impf) {
    const id = t.dataset.imp, d = S.imp.get(id), f = t.dataset.impf; if (!d || !S.canWrite) return;
    if (f !== "indirizzo" && d.fonte !== "planner") return;   // nome e località degli impianti in anagrafica non si cambiano dal planner
    const val = f === "nome" ? nomeLibero(t.value) : t.value.trim();
    if (f === "nome" && (!val || [...S.imp.entries()].some(([k, x]) => k !== id && normTxt(x.nome) === normTxt(val)))) {
      toast(val ? $T("C'è già un impianto con questo nome.") : $T("Il nome non può essere vuoto.")); t.value = d.nome; return;
    }
    d[f] = val; if (f === "nome") { buildImpRe(); renderImps(); render(); }
    const ok = await write(() => S.db.collection("impianti").doc(id).update({ [f]: val }));
    if (ok) toast(f === "nome" ? $T("Nome salvato") : f === "localita" ? $T("Località salvata") : $T("Indirizzo salvato"));
    return;
  }
  if (t.dataset.fotoup && t.files && t.files.length && edit && edit.id) {
    const cid = edit.id, d = fotoDest(cardById(cid)), files = [...t.files], added = [], lab = $("f-addf");
    if (d.scegli) { t.value = ""; toast($T("Scegli prima l'impianto delle foto: il testo ne nomina più di uno.")); const s = $("f-fotoimp"); if (s) s.focus(); return; }
    S.fotoBusy = (S.fotoBusy || 0) + 1;
    try {
      for (let i = 0; i < files.length; i++) {
        if (lab && lab.isConnected) lab.firstChild.textContent = $T.t`Caricamento ${i + 1}/${files.length}…`;
        const blob = await shrink(files[i]), a = await uploadAsset(blob, d, cid);
        if (a) added.push({ id: a.id, url: a.url, nome: files[i].name, at: new Date().toISOString(), sp: !!a.sp, ...(a.copie ? { copie: a.copie } : {}) });
      }
    } finally { S.fotoBusy--; }
    if (!added.length) { if (lab && lab.isConnected) lab.firstChild.textContent = $T("+ Aggiungi foto"); return; }
    const c = cardById(cid); if (!c) { toast($T("Foto caricate, ma il lavoro non c'è più: avvisa l'amministratore.")); return; }
    const list = (Array.isArray(c.foto) ? c.foto : []).concat(added);
    c.foto = list; if (edit && edit.id === cid && $("f-fotosec")) $("f-fotosec").outerHTML = fotoSection(c, false); render();
    const ok = await write(() => lavRef(cid).update({ foto: list, updatedAt: new Date().toISOString() }));
    if (ok) toast((added.length === 1 ? $T("Foto aggiunta") : $T.t`${added.length} foto aggiunte`), null, 6000);
  }
});

/* ---------- risorse ---------- */
function openRes() {
  $("deyebrow").textContent = $T("Anagrafica"); $("dtitle").textContent = $T("Risorse");
  const ro = S.canWrite ? "" : "disabled", used = new Set(S.cards.map(c => c.risorsa).concat(S.hist.map(c => c.risorsa)));
  $("dbody").innerHTML = $T.t`<div class="sub">Tecnici interni e subappaltatori. I subappaltatori compaiono nel planner ma non entrano nell'utilizzo del team.</div>` +
    $T.t`<div class="rtable"><div class="rrow rhead"><span>Nome</span><span>Area</span><span class="opt">Tipo</span><span class="opt">Ore/g</span><span></span></div>` +
    S.res.map(r => $T.t`<div class="rrow" data-rid="${esc(r.id)}">
      <input data-f="nome" value="${esc(r.nome)}" aria-label="Nome" ${ro}>
      <select data-f="area" aria-label="Area" ${ro}>${AREAS.map(a => `<option ${r.area === a ? "selected" : ""}>${a}</option>`).join("")}</select>
      <select data-f="tipo" class="opt" aria-label="Tipo" ${ro}>${["Interno", "Subappalto"].map(a => `<option value="${a}" ${r.tipo === a ? "selected" : ""}>${$T.v(a)}</option>`).join("")}</select>
      <input data-f="ore" class="opt" type="number" min="0" max="12" step="0.5" value="${r.ore}" aria-label="Ore al giorno" ${ro}>
      ${S.canWrite ? $T.t`<button class="x" data-del="${esc(r.id)}" ${used.has(r.id) ? $T('disabled title="Ha lavori o assenze: spostali prima di eliminarla"') : $T('title="Elimina risorsa"')} aria-label="Elimina">×</button>` : "<span></span>"}
    </div>`).join("") + `</div>` +
    (S.canWrite ? $T.t`<div class="fld"><span>Nuova risorsa</span><div class="rrow">
      <input id="nr-nome" placeholder="Nome e cognome" aria-label="Nome">
      <select id="nr-area" aria-label="Area">${AREAS.map(a => `<option ${S.area === a ? "selected" : ""}>${a}</option>`).join("")}</select>
      <select id="nr-tipo" class="opt" aria-label="Tipo"><option>Interno</option><option>Subappalto</option></select>
      <input id="nr-ore" class="opt" type="number" min="0" max="12" step="0.5" value="8" aria-label="Ore al giorno"><span></span></div>
      <div class="err" id="nr-err" hidden></div></div>` : "");
  $("dft").innerHTML = S.canWrite ? $T.t`<span class="sp"></span><button class="btn" id="cancelBtn">Chiudi</button><button class="btn primary" id="addRes">Aggiungi risorsa</button>` : $T.t`<span class="sp"></span><button class="btn" id="cancelBtn">Chiudi</button>`;
  edit = null; openDrawer();
}
$("resBtn").addEventListener("click", openRes);
$("mineBtn").addEventListener("click", () => { S.mine = $("mineBtn").getAttribute("aria-pressed") !== "true"; savePref(); render(); });
$("moreBtn").addEventListener("click", () => { const open = document.querySelector("header.band").classList.toggle("open"); $("moreBtn").setAttribute("aria-expanded", open); });
$("empty").addEventListener("click", ev => { if (ev.target.closest('[data-act="reload"]')) location.reload(); });
$("empty").addEventListener("click", ev => { if (ev.target.closest('[data-act="res"]')) openRes(); });
$("dbody").addEventListener("change", async ev => {
  const row = ev.target.closest(".rrow[data-rid]"); if (!row || !S.canWrite) return;
  const f = ev.target.dataset.f; let val = ev.target.value;
  if (f === "ore") val = Math.max(0, Math.min(12, +val || 0));
  if (f === "nome" && !val.trim()) { ev.target.value = resById().get(row.dataset.rid).nome; return; }
  const r = S.res.find(x => x.id === row.dataset.rid); r[f] = f === "nome" ? val.trim() : val; render();
  await write(() => S.db.collection("risorse").doc(r.id).update({ [f]: r[f] }));
});
$("dbody").addEventListener("click", async ev => {
  const del = ev.target.closest("[data-del]"); if (!del || del.disabled) return;
  if (!del.classList.contains("armed")) { del.classList.add("armed"); del.title = $T("Clicca di nuovo per eliminare"); return; }
  const id = del.dataset.del; S.res = S.res.filter(r => r.id !== id); openRes(); render();
  await write(() => S.db.collection("risorse").doc(id).delete());
});
$("dft").addEventListener("click", async ev => {
  if (ev.target.id !== "addRes") return;
  const nome = $("nr-nome").value.trim(), err = $("nr-err");
  if (!nome) { err.textContent = $T("Scrivi il nome della risorsa."); err.hidden = false; return; }
  if (S.res.some(r => r.nome.toLowerCase() === nome.toLowerCase())) { err.textContent = $T("Esiste già una risorsa con questo nome."); err.hidden = false; return; }
  const base = slug(nome) || "risorsa";
  let id = base, k = 2; while (S.res.some(r => r.id === id)) id = base + "-" + k++;
  const body = { nome, area: $("nr-area").value, tipo: $("nr-tipo").value, ore: +$("nr-ore").value || 8, ordine: S.res.length + 1 };
  S.res.push({ id, ...body }); sortRes(); openRes(); render();
  const ok = await write(() => S.db.collection("risorse").doc(id).set(body));
  if (ok) toast($T.t`Aggiunta: ${nome}`);
});

/* ---------- barra comandi ---------- */
function setWeek(n) { S.week = mondayOf(n); subHist(); render(); }
$("prev").addEventListener("click", () => setWeek(S.week - 7));
$("next").addEventListener("click", () => setWeek(S.week + 7));
$("today").addEventListener("click", () => setWeek(TODAY));
/* ---------- calendario "Vai a" ---------- */
const MESI_L = [$T("gennaio"), $T("febbraio"), $T("marzo"), $T("aprile"), $T("maggio"), $T("giugno"), $T("luglio"), $T("agosto"), $T("settembre"), $T("ottobre"), $T("novembre"), $T("dicembre")];
const MIN_DAY = toN("2024-02-12");
const calEl = document.createElement("div");
calEl.className = "cal"; calEl.hidden = true; calEl.setAttribute("role", "dialog"); calEl.setAttribute("aria-label", $T("Scegli una data"));
document.body.appendChild(calEl);
const jumpBtn = $("jumpbtn");
let calM = 0; // primo giorno del mese mostrato
const monthStart = n => { const d = new Date(n * DAY); return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / DAY); };
const shiftMonth = (n, k) => { const d = new Date(n * DAY); return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1) / DAY); };
function drawCal() {
  const d0 = new Date(calM * DAY), y = d0.getUTCFullYear(), m = d0.getUTCMonth();
  const next = shiftMonth(calM, 1), vFrom = S.week, vTo = S.week + 7 * S.weeks - 1;
  let g = `<div class="cal-w"></div>` + [$T("lu"), $T("ma"), $T("me"), $T("gi"), $T("ve"), $T("sa"), $T("do")].map(x => `<div class="cal-w">${x}</div>`).join("");
  for (let w = mondayOf(calM); w < next; w += 7) {
    g += $T.t`<button class="cal-wk" data-n="${w}" title="Vai alla settimana ${isoWeek(w)}" aria-label="Settimana ${isoWeek(w)}">${isoWeek(w)}</button>`;
    for (let k = 0; k < 7; k++) {
      const n = w + k, inM = n >= calM && n < next, iso = toIso(n);
      const c = ["cal-d", inM ? "" : "out", k > 4 ? "we" : "", HOL[iso] ? "hol" : "", n >= vFrom && n <= vTo ? "view" : "", n === vFrom ? "first" : "", n === vTo ? "last" : "", n === TODAY ? "today" : ""].filter(Boolean).join(" ");
      g += `<button class="${c}" data-n="${n}" aria-label="${new Date(n * DAY).getUTCDate()} ${MESI_L[new Date(n * DAY).getUTCMonth()]}${HOL[iso] ? " (" + esc(HOL[iso]) + ")" : ""}"${HOL[iso] ? ` title="${esc(HOL[iso])}"` : ""}>${new Date(n * DAY).getUTCDate()}</button>`;
    }
  }
  calEl.innerHTML = $T.t`<div class="cal-hd"><b>${MESI_L[m]} ${y}</b><button class="cal-nav" id="calp" aria-label="Mese precedente"${calM <= monthStart(MIN_DAY) ? " disabled" : ""}>‹</button><button class="cal-nav" id="caln" aria-label="Mese successivo">›</button></div><div class="cal-grid">${g}</div><div class="cal-ft"><button id="calt">Oggi</button><button id="calx">Chiudi</button></div>`;
}
function placeCal() {
  const r = jumpBtn.getBoundingClientRect(), w = calEl.offsetWidth;
  calEl.style.top = Math.round(r.bottom + 8) + "px";
  calEl.style.left = Math.round(Math.min(Math.max(8, r.left), window.innerWidth - w - 8)) + "px";
}
function openCal() { calM = monthStart(S.week); drawCal(); calEl.hidden = false; placeCal(); jumpBtn.setAttribute("aria-expanded", "true"); }
function closeCal() { calEl.hidden = true; jumpBtn.setAttribute("aria-expanded", "false"); }
jumpBtn.addEventListener("click", () => calEl.hidden ? openCal() : closeCal());
calEl.addEventListener("click", ev => {
  const t = ev.target.closest("button"); if (!t) return;
  if (t.id === "calp") { calM = shiftMonth(calM, -1); drawCal(); return; }
  if (t.id === "caln") { calM = shiftMonth(calM, 1); drawCal(); return; }
  if (t.id === "calt") { setWeek(TODAY); closeCal(); return; }
  if (t.id === "calx") { closeCal(); return; }
  if (t.dataset.n) { setWeek(Math.max(+t.dataset.n, MIN_DAY)); closeCal(); }
});
document.addEventListener("pointerdown", ev => { if (!calEl.hidden && !calEl.contains(ev.target) && !jumpBtn.contains(ev.target)) closeCal(); });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && !calEl.hidden) closeCal(); });
window.addEventListener("resize", () => { if (!calEl.hidden) placeCal(); });
$("v1").addEventListener("click", () => { S.weeks = 1; savePref(); subHist(); render(); });
$("v2").addEventListener("click", () => { S.weeks = 2; savePref(); subHist(); render(); });
$("wkend").addEventListener("click", () => { S.weekend = !S.weekend; savePref(); render(); });
let qT = null;
$("q").addEventListener("input", ev => { clearTimeout(qT); qT = setTimeout(() => { S.q = ev.target.value.trim(); render(); }, 150); });
$("areas").addEventListener("click", ev => { const c = ev.target.closest("[data-area]"); if (!c) return; S.area = c.dataset.area; S.tec = ""; savePref(); render(); });
$("fTec").addEventListener("change", ev => { S.tec = ev.target.value; S.tecName = S.tec ? ev.target.selectedOptions[0].textContent.replace(/ \(.*\)$/, "") : ""; savePref(); render(); });
$("fReg").addEventListener("change", ev => { S.reg = ev.target.value; savePref(); render(); });
function clearFilters() { S.tec = ""; S.reg = ""; S.area = ""; S.issues = false; savePref(); render(); }
$("fClear").addEventListener("click", clearFilters);
board.addEventListener("click", ev => { if (ev.target.closest('[data-act="clear"]')) clearFilters(); });
$("kpis").addEventListener("click", ev => { if (ev.target.closest("#kIssues")) { S.issues = !S.issues; render(); } });
$("newBtn").addEventListener("click", () => {
  let d = S.week <= TODAY && TODAY < S.week + 7 * S.weeks && isWork(TODAY) ? TODAY : S.week;
  if (toIso(d) < LIVE_FROM) d = Math.max(TODAY, toN(LIVE_FROM));
  openCard(null, { risorsa: "", inizio: toIso(d), fine: toIso(d), stato: "Da pianificare" });
});

/* ---------- dati ---------- */
function sortRes() { S.res.sort((a, b) => (AREAS.indexOf(a.area) + 1 || 99) - (AREAS.indexOf(b.area) + 1 || 99) || (a.tipo === "Subappalto") - (b.tipo === "Subappalto") || (a.ordine || 0) - (b.ordine || 0) || a.nome.localeCompare(b.nome)); }
let rTimer = null;
const schedule = () => { cancelAnimationFrame(rTimer); rTimer = requestAnimationFrame(render); };
const isDate = s => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s);

/* storico: un documento per settimana; si leggono le settimane visibili più le 8 precedenti (interventi lunghi) */
let unsubH = null, histKey = "";
function subHist() {
  if (!S.db || S.histLocal) return; // su archivio lo storico e' gia' tutto in memoria
  const mons = []; for (let w = -8; w < S.weeks; w++) { const m = S.week + 7 * w; if (toIso(m) < LIVE_FROM) mons.push(toIso(m)); }
  const key = mons.join(",");
  if (key === histKey) return;
  histKey = key; if (unsubH) { unsubH(); unsubH = null; }
  if (!mons.length) { S.hist = []; schedule(); return; }
  unsubH = S.db.collection("storico").where("lunedi", "in", mons).onSnapshot(snap => {
    const out = [];
    snap.docs.forEach(d => {
      if (!d.exists) return;
      const items = (d.data() || {}).items; if (!Array.isArray(items)) return;
      items.forEach((it, i) => {
        if (!it || !isDate(it.s) || !isDate(it.e)) return;
        out.push({ id: "h:" + d.id + ":" + i, hist: true, kind: it.k === "a" ? "assenza" : "lavoro", risorsa: it.r || "h:" + slug(it.n || "storico"),
          hname: String(it.n || $T("Storico")), harea: String(it.a || ""), testo: String(it.t || ""), inizio: it.s, fine: it.e, stato: "Completato",
          tipo: it.tipo || "", prio: it.prio || "", tk: it.tk || "", assenza: it.ass || "", ore: it.ore ?? null, note: it.note || "" });
      });
    });
    S.hist = out; schedule();
  }, () => { S.hist = []; schedule(); });
}

render();

/* ========== ARCHIVIO ========== */
const CLIENT_ID = "prototipo";
const TENANT_ID = "prototipo";
const SITE_HOST = "archivio.invalid";
const SITE_PATH = "/prototipo";
const FOLDER_PATH = "dati";

const msalConfig = {
  auth: {
    clientId: CLIENT_ID,
    authority: `https://archivio.invalid/${TENANT_ID}`,
    redirectUri: window.location.origin === "null" || window.location.origin.startsWith("file") ? "http://localhost" : window.location.origin
  },
  cache: { cacheLocation: "sessionStorage" }
};
const msalInstance = new msal.PublicClientApplication(msalConfig);
const loginRequest = { scopes: ["User.Read", "Sites.ReadWrite.All", "Files.ReadWrite.All"] };

let accessToken = null;

async function getToken() {
  const accounts = msalInstance.getAllAccounts();
  if (!accounts.length) {
    toast($T("Accesso richiesto…")); { const m = $("gate-msg"); if (m) m.textContent = $T("Accesso in corso…"); }
    const result = await msalInstance.loginPopup(loginRequest);
    return result.accessToken;
  }
  try {
    const result = await msalInstance.acquireTokenSilent({ ...loginRequest, account: accounts[0] });
    return result.accessToken;
  } catch (e) {
    toast($T("Rinnovo login…"));
    const result = await msalInstance.acquireTokenPopup(loginRequest);
    return result.accessToken;
  }
}

async function graphRaw(path, options = {}) {
  if (!accessToken) accessToken = await getToken();
  const res = await fetch(`https://archivio.invalid/v1.0${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  if (res.status === 401 && !options._retry) {
    accessToken = await getToken();
    return graphRaw(path, { ...options, _retry: true });
  }
  return res;
}
async function graph(path, options = {}) {
  const res = await graphRaw(path, options);
  if (!res.ok) { const e = new Error(await res.text()); e.status = res.status; throw e; }
  return res.status === 204 ? null : res.json();
}

// Debug: rendi graph accessibile dalla console

let siteId = null;

async function getSiteId() {
  if (siteId) return siteId;
  const site = await graph(`/sites/${SITE_HOST}:${SITE_PATH}`);
  siteId = site.id;
  return siteId;
}

/* ========== SYNC: salvataggio con controllo di versione e fusione per voce ==========
   Ogni file si salva con If-Match sull'eTag dell'ultima versione letta. Se nel frattempo un collega ha salvato
   (412), si rilegge il file e si riapplicano sopra solo le voci cambiate su questo dispositivo dall'ultima lettura
   (aggiunte, modificate, eliminate): le modifiche degli altri restano. Due persone sulla stessa voce: vince l'ultima,
   solo per quella voce. Ogni 15 s si controlla l'eTag e, se il file è cambiato, si aggiorna la vista. */
const PATH_PREFIXES = [""];
const hashId = x => { const t = JSON.stringify(x); let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return "x" + (h >>> 0).toString(36); };
const newLavId = () => "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const lavKey = x => x.id || hashId(x);   // voci senza id (create prima di questa versione): id stabile dal contenuto, uguale su tutti i dispositivi
const SYNC_DEF = {
  "lavori.json":   { get: () => S.cards, set: a => { S.cards = a; }, key: lavKey,
                     view: a => a.filter(c => c && c.inizio && c.fine).map(c => c.id ? c : { ...c, id: lavKey(c) }) },
  "risorse.json":  { get: () => S.res, set: a => { S.res = a; sortRes(); }, key: x => x.id, view: a => a.filter(x => x && x.id) },
  "impianti.json": { get: () => Array.from(S.imp.values()), set: a => { S.imp = new Map(a.map(i => [i.id || i.nome, i])); buildImpRe(); },
                     key: x => x.id || x.nome, view: a => a.filter(x => x && (x.id || x.nome)) }
};
const SYNC_FILES = Object.keys(SYNC_DEF);
const FS = {};   // per file: path, etag, server (array completo), base (chiave -> JSON della vista all'ultima lettura/scrittura), inflight, again
const clone = a => JSON.parse(JSON.stringify(a));
const mapJson = (arr, k) => new Map(arr.map(x => [k(x), JSON.stringify(x)]));
function diffOf(base, local, k) {
  const up = new Map(), del = new Set(), seen = new Set();
  local.forEach(x => { const key = k(x); seen.add(key); if (base.get(key) !== JSON.stringify(x)) up.set(key, { x, base: base.get(key) }); });
  base.forEach((_, key) => { if (!seen.has(key)) del.add(key); });
  return { up, del, empty: !up.size && !del.size };
}
/* voce modificata qui: sulla versione del server si riportano solo i campi cambiati dall'ultima lettura; le foto si fondono una per una */
function mergeItem(prima, x, altro) {
  if (!prima) return x;
  const b = JSON.parse(prima), out = { ...altro };
  for (const f of new Set([...Object.keys(b), ...Object.keys(x)])) {
    if (JSON.stringify(b[f]) === JSON.stringify(x[f])) continue;
    if (f === "foto" && Array.isArray(x[f])) {
      const era = new Set((b[f] || []).map(p => p.id)), ora = new Set(x[f].map(p => p.id)), srv = Array.isArray(altro[f]) ? altro[f] : [];
      const gia = new Set(srv.map(p => p.id));
      out[f] = srv.filter(p => ora.has(p.id) || !era.has(p.id)).concat(x[f].filter(p => !era.has(p.id) && !gia.has(p.id)));
    } else if (x[f] === undefined) delete out[f]; else out[f] = x[f];
  }
  if (x.id && !out.id) out.id = x.id;
  return out;
}
function applyDiff(arr, d, k) {
  const out = [], done = new Set();
  arr.forEach(x => {
    const key = x == null ? undefined : k(x);
    if (key !== undefined && d.del.has(key)) return;
    if (key !== undefined && d.up.has(key)) { const u = d.up.get(key); out.push(mergeItem(u.base, u.x, x)); done.add(key); } else out.push(x);
  });
  d.up.forEach((u, key) => { if (!done.has(key)) out.push(u.x); });
  return out;
}
async function readFile(filename) {
  const sid = await getSiteId(), F = FS[filename] || (FS[filename] = {});
  const paths = F.path ? [F.path] : PATH_PREFIXES.map(p => `${p}${FOLDER_PATH}/${filename}`);
  let guasto = null;   // errore diverso da "file non trovato": il file potrebbe esserci, non va trattato come vuoto
  for (const path of paths) {
    let meta;
    try { meta = await graph(`/sites/${sid}/drive/root:/${path}?$select=eTag`, { cache: "no-store" }); }
    catch (e) { console.warn("Tried and failed:", path); if (e.status !== 404) guasto = e; continue; }
    const data = await graph(`/sites/${sid}/drive/root:/${path}:/content`, { cache: "no-store" });
    F.path = path;
    return { etag: meta.eTag, data: Array.isArray(data) ? data : [] };
  }
  console.error("All paths failed for", filename);
  if (guasto) throw new Error($T("lettura di ") + filename + $T(" non riuscita"));
  // file non trovato o non raggiungibile: nessun eTag, quindi il primo salvataggio parte con If-None-Match: *
  // e non può sovrascrivere un file esistente (riceve 412, rilegge e fonde)
  F.path = F.path || `${FOLDER_PATH}/${filename}`;
  return { etag: null, data: [] };
}
async function loadJson(filename) {
  const r = await readFile(filename), F = FS[filename], def = SYNC_DEF[filename];
  if (!def) return r.data;
  F.server = r.data; F.etag = r.etag;
  const view = def.view(r.data); F.base = mapJson(view, def.key);
  return view;
}
async function putFile(filename, body, etag) {
  const sid = await getSiteId(), F = FS[filename];
  const res = await graphRaw(`/sites/${sid}/drive/root:/${F.path}:/content`, {
    method: "PUT", headers: etag ? { "If-Match": etag } : { "If-None-Match": "*" }, body: JSON.stringify(body, null, 2)
  });
  if (res.ok) return { ok: true, etag: (await res.json()).eTag };
  return { ok: false, status: res.status, text: await res.text() };
}
async function syncRound(filename) {
  const def = SYNC_DEF[filename], F = FS[filename];
  const local0 = clone(def.get()), d = diffOf(F.base, local0, def.key);
  if (d.empty) return;
  let server = F.server, etag = F.etag, merged = false;
  for (let i = 0; i < 6; i++) {
    const body = applyDiff(server, d, def.key), r = await putFile(filename, body, etag);
    if (r.ok) {
      F.server = body; F.etag = r.etag;
      const view = def.view(body); F.base = mapJson(view, def.key);
      if (merged) {   // vista locale = versione unita + quello che è cambiato qui mentre si salvava
        const late = diffOf(mapJson(local0, def.key), clone(def.get()), def.key);
        def.set(applyDiff(clone(view), late, def.key));
        if (!late.empty) F.again = true;
        render();
        console.log("Saved", filename, "merged with remote changes");
      } else console.log("Saved", filename, "OK");
      return;
    }
    if (r.status !== 412 && r.status !== 409) { const e = new Error(r.text || "HTTP " + r.status); e.status = r.status; throw e; }
    const fresh = await readFile(filename); server = fresh.data; etag = fresh.etag; merged = true;
  }
  throw new Error($T("il file è cambiato troppe volte durante il salvataggio"));
}
function flush(filename) {
  const F = FS[filename];
  if (!F || !F.base) return Promise.resolve(true);   // file non ancora caricato
  if (F.inflight) { F.again = true; return F.inflight; }
  F.inflight = (async () => {
    S.saving++;
    try {
      do { F.again = false; await syncRound(filename); } while (F.again);
      S.saveErr.delete(filename);
      return true;
    } catch (e) {
      console.error("Save failed", filename, e);
      if (!S.saveErr.has(filename)) toast(parent.OV.dati.sospese.size ? $T("Salvato su questo dispositivo: parte quando torna il segnale") : $T("Errore salvataggio: ") + e.message);
      S.saveErr.add(filename);
      return false;
    } finally { S.saving--; F.inflight = null; showUnsaved(); }
  })();
  return F.inflight;
}
/* salvataggio non riuscito (rete assente): le modifiche restano qui, si riprova da soli e l'avviso resta finché non è salvato */
function showUnsaved() {
  $("unsaved").hidden = !S.saveErr.size;
}
const retrySaves = () => S.saveErr.forEach(f => flush(f));
setInterval(retrySaves, 10000);
window.addEventListener("online", retrySaves);
window.addEventListener("beforeunload", ev => { if (S.saving || (S.saveErr.size && !parent.OV.dati.sospese.size)) { ev.preventDefault(); ev.returnValue = ""; } });
const saveJson = filename => flush(filename);   // compatibilità con le chiamate esistenti: i dati si leggono dallo stato
/* ---------- foto: cartella foto/AAAA-MM/ accanto ai file dei dati ----------
   Caricamento con PUT (le foto sono già ridotte da shrink, sotto i 4 MB), mai sovrascrivendo un file esistente.
   In lavori.json ogni foto è {id, url, nome, at, sp: true}: id = driveItem di archivio, url = pagina archivio.
   La miniatura si chiede a Graph con il token (gli <img> non possono usare il token) e si tiene in memoria. */
/* Destinazione: cartella FOTO dell'impianto (campo "service" di impianti.json = percorso della sua
   SERVICE IMPIANTO), sottocartella "AAAA.MM.GG - descrizione" del lavoro (data d'inizio), come nell'archiviazione
   manuale. Si creano solo FOTO e la sottocartella, mai cartelle di cliente o impianto: se l'impianto non ha cartella
   (o la cartella non esiste più) le foto vanno nella cartella di riserva PLANNER/foto/AAAA-MM. */
const fotoRiserva = () => (FS["lavori.json"] && FS["lavori.json"].path ? FS["lavori.json"].path.replace(/\/[^/]*$/, "") : FOLDER_PATH) + "/foto/" + new Date().toISOString().slice(0, 7);
const segEnc = p => p.split("/").map(encodeURIComponent).join("/");
const pulisci = t => String(t || "").trim().replace(/^\d{1,2}\)\s*/, "").replace(/(^|\s)\d{1,2}\)(?=\S)/g, "$1").replace(/→/g, "-").replace(/["*:<>?\/\\|#%{}~&\n\r\t]/g, " ").replace(/\s+/g, " ").trim();
/* Maiuscole normali nel nome della cartella: i testi scritti tutti in maiuscolo (come nei fogli) diventano
   "Prima lettera maiuscola, resto minuscolo". Restano come sono le parole già scritte con le minuscole, le sigle note,
   le parole con cifre (SPV12, C2, 2026) e le lettere sole (campo C); i nomi di impianti e risorse hanno l'iniziale maiuscola. */
const SIGLE = new Set(("TK MIS SPI SPG FV FTV PV INV QE QC QM QGBT TVCC CCTV POD MT BT AT UPS SCADA ODV RDI PRV SAL SUF " +
  "AC DC SPD IMS PLC GSE ENEL SPV SRL SPA SAS SNC KW KWP MW MWP NDVI II III IV VI VII VIII IX XI XII").split(" "));
const MINUSC = new Set("di del della dello dei degli delle da dal dalla e ed a al alla in nel nella su sul sulla per con tra fra il lo la i gli le un una".split(" "));
const chiaveN = w => w.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "");
let nomiProp = null, nomiDi = null;
function paroleNomi() {   // parole dei nomi di impianti e risorse, ricalcolate quando cambiano anagrafica o risorse
  if (nomiProp && nomiDi && nomiDi[0] === S.imp && nomiDi[1] === S.res) return nomiProp;
  nomiProp = new Set(); nomiDi = [S.imp, S.res];
  const nomi = [...(S.imp ? S.imp.values() : []), ...(S.res && S.res.values ? S.res.values() : [])].map(v => v && v.nome);
  for (const n of nomi) for (const w of String(n || "").split(/[^\p{L}'’]+/u)) {
    const k = chiaveN(w); if (k.length > 2 && !MINUSC.has(k)) nomiProp.add(k);
  }
  return nomiProp;
}
const iniz = w => w.toLowerCase().replace(/(^|['’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());   // D'AGOSTINO → D'Agostino
function maiuscole(d) {
  const nomi = paroleNomi(); let prima = true;
  return d.replace(/[\p{L}\p{N}'’]+/gu, w => {
    const era = prima; prima = false;
    if (/\p{Ll}/u.test(w) || /\p{N}/u.test(w) || SIGLE.has(w)) return w;   // già con minuscole, con cifre o sigla
    if (w.length === 1 && !"AEIO".includes(w)) return w;                    // lettera sola: campo C, lotto B
    if (era || nomi.has(chiaveN(w))) return iniz(w);
    return w.toLowerCase();
  });
}
function descr(t) {   // descrizione breve per il nome della cartella: max 60 caratteri, parola intera, niente parentesi aperte
  let d = maiuscole(pulisci(t)); if (d.length > 60) d = d.slice(0, 60).replace(/\s+\S*$/, "");
  const a = d.lastIndexOf("("); if (a >= 0 && d.indexOf(")", a) < 0) d = d.slice(0, a);
  return d.replace(/[\s.\-]+$/, "") || $T("Intervento");
}
const servs = id => { const v = S.imp.has(id) && S.imp.get(id).service; return !v ? [] : Array.isArray(v) ? v : [v]; };
function fotoIds() { return ((edit && edit.imps) || []).filter(id => servs(id).length); }
/* scelte per la cartella delle foto: impianti del lavoro + impianti nominati in modo ambiguo nel testo (es. "STEF NOGAROLE").
   Con un'ambiguità la scheda chiede di scegliere (un impianto oppure "tutti", una copia per cartella) invece di prendere un altro impianto. */
function fotoScelte() {
  if (!edit) return { opts: [], scegli: false };
  const testo = ($("f-testo") && $("f-testo").value) || (edit.v && edit.v.testo) || "";
  const base = fotoIds(), groups = edit.impExplicit ? [] : ambOf(testo)
    .filter(g => !g.ids.some(id => edit.imps.includes(id)))   // il testo indica già l'impianto preciso (es. "NOGAROLE A1"): nessuna domanda
    .map(g => ({ key: g.key, ids: g.ids.filter(id => servs(id).length) })).filter(g => g.ids.length);
  const opts = base.map(id => ({ v: id, ids: [id], l: S.imp.get(id).nome }));
  groups.forEach(g => {
    g.ids.forEach(id => { if (!opts.some(o => o.v === id)) opts.push({ v: id, ids: [id], l: S.imp.get(id).nome }); });
    if (g.ids.length > 1) opts.push({ v: "g:" + g.key, ids: g.ids, l: $T.t`Tutti gli impianti "${g.key.toUpperCase()}" (${g.ids.length})` });
  });
  return { opts, scegli: groups.length > 0 && opts.length > 1 };
}
/* Impianto con più cartelle (sottoimpianti, es. tetto e terra): si sceglie la cartella se il testo del lavoro contiene
   un dato che la distingue: il nome della cartella (es. "CAMPO C", "BENOZZI C2") oppure parole che stanno solo in alcune
   cartelle (es. TETTO, SUD, MIA, GASDOTTO, 2023, C4). Le parole del nome dell'impianto contano solo se stanno in una
   cartella sola; le abbreviazioni col punto (IST., S.) valgono come la parola intera. Senza dato distintivo la foto va
   in tutte le cartelle . */
const parole = t => normTxt(t).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
const NOPAR = new Set(["SRL", "SPA", "SNC", "SAS", "KWP", "MWP", "IMP", "IMPIANTO", "SERVICE"]);
const foglia = sv => sv.split("/").slice(-2)[0];
const utile = w => !NOPAR.has(w) && (/^(19|20)\d\d$/.test(w) || (/[A-Z]/.test(w) && (w.length >= 3 || /\d/.test(w))));
function scegliServs(id, testo) {
  const list = servs(id); if (list.length < 2) return list;
  const nome = " " + parole(S.imp.get(id).nome).join(" ") + " ", nomeP = new Set(parole(S.imp.get(id).nome));
  const txt = " " + parole(testo).join(" ") + " ", tw = new Set(parole(testo));
  const fogli = list.map(foglia), W = fogli.map(f => new Set(parole(f)));
  const abbr = fogli.map(f => [...f.matchAll(/([A-Za-z]+)\./g)].map(x => x[1].toUpperCase()));
  const presente = (w, j) => W[j].has(w) || abbr[j].some(a => w.startsWith(a) && a.length < w.length)
    || (/^[A-Z]{3,}$/.test(w) && [...W[j]].some(x => x.length > w.length && x.startsWith(w)));   // IST = ISTITUTI
  const frasi = fogli.map(f => parole(f.replace(/\(.*$/, "")).join(" "));
  const punti = list.map((sv, i) => {
    const fr = frasi[i];
    let n = fr && fr.includes(" ") && frasi.filter(x => x === fr).length === 1 && !nome.includes(" " + fr + " ") && txt.includes(" " + fr + " ") ? 10 : 0;
    for (const w of W[i]) {
      if (!utile(w) || !tw.has(w)) continue;
      const dove = list.map((x, j) => presente(w, j)).filter(Boolean).length;
      if (dove === list.length) continue;            // in tutte le cartelle: non distingue
      if (nomeP.has(w) && dove > 1) continue;        // parola del nome dell'impianto non esclusiva
      n++;
    }
    return n;
  });
  const max = Math.max(...punti);
  return max > 0 ? list.filter((sv, i) => punti[i] === max) : list;
}
function fotoDest(c) {
  const { opts, scegli } = fotoScelte(), ids = opts.map(o => o.v), sel = $("f-fotoimp");
  const o = sel && opts.find(x => x.v === sel.value) || (scegli ? null : opts[0]);
  if (scegli && !o) return { dirs: [], scegli: true, label: $T("scegli qui sotto l'impianto (il testo ne nomina più di uno)"), ids };
  if (o && o.ids.length > 1 && c) {   // "tutti": una copia per ogni cartella diversa
    const sub = (c.inizio || "").replace(/-/g, ".") + " - " + descr(c.testo);
    const list = [...new Set(o.ids.flatMap(servs))];
    return { dirs: list.map(base => ({ base, dir: base + "/FOTO/" + sub })), label: `${o.l} › FOTO › ${sub} (copiata in ${list.length} cartelle: ${list.map(foglia).join("; ")})`, ids, id: o.ids[0] };
  }
  const id = o && o.ids[0];
  if (!id || !c) return { dirs: [{ dir: fotoRiserva() }], label: "cartella di riserva PLANNER › foto (impianto senza cartella)", ids };
  const sub = (c.inizio || "").replace(/-/g, ".") + " - " + descr(c.testo), list = scegliServs(id, c.testo);
  const label = S.imp.get(id).nome + " › FOTO › " + sub + (list.length > 1 ? ` (copiata in ${list.length} cartelle: ${list.map(foglia).join("; ")})` : servs(id).length > 1 ? ` (cartella ${foglia(list[0])})` : "");
  return { dirs: list.map(base => ({ base, dir: base + "/FOTO/" + sub })), label, ids, id };
}
async function mkdir(sid, parent, name) {   // crea la cartella se manca; false se manca la cartella superiore
  const r = await graphRaw(`/sites/${sid}/drive/root:/${segEnc(parent)}:/children`, {
    method: "POST", body: JSON.stringify({ name, folder: {}, "@conflictBehavior": "fail" })
  });
  if (r.ok || r.status === 409) return true;
  if (r.status === 404) return false;
  throw new Error("HTTP " + r.status);
}
async function putFoto(sid, dir, nome, blob) {
  return graphRaw(`/sites/${sid}/drive/root:/${segEnc(dir)}/${encodeURIComponent(nome)}:/content`, {
    method: "PUT", headers: { "Content-Type": blob.type || "image/jpeg", "If-None-Match": "*" }, body: blob
  });
}
const ASSETS = {
  async upload(blob, d, cid) {   // d = destinazione e cid = lavoro, fissati all'inizio del caricamento (la scheda può chiudersi nel frattempo)
    const sid = await getSiteId(), ext = (blob.type || "").includes("png") ? "png" : (blob.type || "").includes("webp") ? "webp" : "jpg";
    const nome = `${cid || "foto"}_${new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const fatti = [];
    for (const t of d.dirs) {   // una copia per cartella
      let res = await putFoto(sid, t.dir, nome, blob);
      if (res.status === 404 && t.base) {   // FOTO o sottocartella mancanti: si creano (solo queste due)
        const sub = t.dir.slice((t.base + "/FOTO/").length);
        if (await mkdir(sid, t.base, "FOTO") && await mkdir(sid, t.base + "/FOTO", sub)) res = await putFoto(sid, t.dir, nome, blob);
        else continue;   // cartella dell'impianto non trovata
      }
      if (res.status === 404 && !t.base) {   // prima foto del mese nella cartella di riserva
        const up = t.dir.replace(/\/[^/]*$/, ""), last = t.dir.slice(up.length + 1), fo = up.replace(/\/[^/]*$/, "");
        await mkdir(sid, fo, "foto"); await mkdir(sid, up, last); res = await putFoto(sid, t.dir, nome, blob);
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
      fatti.push(await res.json());
    }
    S.lastFotoDest = d.label;
    if (!fatti.length) {   // nessuna cartella dell'impianto trovata: cartella di riserva
      const dir = fotoRiserva(); let res = await putFoto(sid, dir, nome, blob);
      if (res.status === 404) { const up = dir.replace(/\/[^/]*$/, ""); await mkdir(sid, up.replace(/\/[^/]*$/, ""), "foto"); await mkdir(sid, up, dir.slice(up.length + 1)); res = await putFoto(sid, dir, nome, blob); }
      if (!res.ok) throw new Error("HTTP " + res.status);
      fatti.push(await res.json()); S.lastFotoDest = "cartella di riserva PLANNER › foto (cartella dell'impianto non trovata)";
    }
    const out = { id: fatti[0].id, url: fatti[0].webUrl, sp: true };
    if (fatti.length > 1) out.copie = fatti.slice(1).map(x => x.id);
    return out;
  },
  async delete(id) {
    const sid = await getSiteId(), res = await graphRaw(`/sites/${sid}/drive/items/${id}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) throw new Error("HTTP " + res.status);
  }
};
const THUMB = new Map();
async function thumbUrl(id) {
  if (!THUMB.has(id)) THUMB.set(id, (async () => {
    const sid = await getSiteId(), r = await graph(`/sites/${sid}/drive/items/${id}/thumbnails/0/large`, { cache: "no-store" });
    return r && r.url;
  })().catch(e => { THUMB.delete(id); throw e; }));
  return THUMB.get(id);
}
function hydrateFotos(root) {
  (root || document).querySelectorAll("img[data-fid]:not([src])").forEach(img => {
    if (img.dataset.loading) return; img.dataset.loading = "1";
    thumbUrl(img.dataset.fid).then(u => { if (u) img.src = u; else throw 0; })
      .catch(() => { const fig = img.closest("figure"); if (fig) fig.querySelector("a").outerHTML = $T.t`<div class="fotona">Foto non trovata</div>`; });
  });
}
function refreshFotoDest() {
  const el = $("f-fotodest"), box = $("f-fotosel"); if (!el || !box || !edit) return;
  const { opts, scegli } = fotoScelte(), key = (scegli ? "?" : "") + opts.map(o => o.v).join("|");
  if (box.dataset.k !== key) {
    box.dataset.k = key;
    box.innerHTML = opts.length > 1 ? $T.t`<select id="f-fotoimp" aria-label="Impianto delle foto">${scegli ? $T.t`<option value="">Scegli l'impianto delle foto…</option>` : ""}${opts.map(o => `<option value="${esc(o.v)}">${esc(o.l)}</option>`).join("")}</select>` : "";
  }
  const t = $T("Le foto vanno in: ") + fotoDest(edit.id ? cardById(edit.id) : null).label;
  if (el.textContent !== t) el.textContent = t;
}
new MutationObserver(() => { hydrateFotos($("dbody")); refreshFotoDest(); }).observe($("dbody"), { childList: true, subtree: true });
$("dbody").addEventListener("change", ev => { if (ev.target.id === "f-fotoimp") refreshFotoDest(); });
// controllo periodico: se un collega ha salvato, aggiorna la vista (le modifiche in sospeso qui vanno al salvataggio, che fonde)
async function pollRemote() {
  if (document.hidden || !S.gotCards) return;   // anche in sola lettura: si vedono le modifiche dei colleghi
  let changed = false;
  for (const filename of SYNC_FILES) {
    const F = FS[filename], def = SYNC_DEF[filename];
    if (!F || !F.base || F.inflight || !F.etag) continue;
    let et;
    try { et = (await graph(`/sites/${await getSiteId()}/drive/root:/${F.path}?$select=eTag`, { cache: "no-store" })).eTag; } catch (e) { continue; }
    if (et === F.etag || F.inflight) continue;
    if (!diffOf(F.base, def.get(), def.key).empty) { flush(filename); continue; }
    const local0 = clone(def.get());
    let fresh; try { fresh = await readFile(filename); } catch (e) { continue; }
    if (!fresh.etag || F.inflight) continue;
    F.server = fresh.data; F.etag = fresh.etag;
    const view = def.view(fresh.data); F.base = mapJson(view, def.key);
    const late = diffOf(mapJson(local0, def.key), clone(def.get()), def.key);   // modifiche fatte qui durante la lettura
    def.set(applyDiff(clone(view), late, def.key));
    if (!late.empty) flush(filename);
    changed = true;
  }
  if (changed) render();
}
setInterval(() => { pollRemote().catch(e => console.warn("poll", e)); }, 15000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) pollRemote().catch(() => {}); });

/* ---------- Aggiorna: schermata di aggiornamento e pulsante ---------- */
let REFRESH = false;   // true se la pagina nasce da "Aggiorna"
try { REFRESH = sessionStorage.getItem("planner_refresh") === "1"; sessionStorage.removeItem("planner_refresh"); } catch (e) {}
$("gate-msg").textContent = REFRESH ? $T("Aggiornamento dei dati…") : $T("Caricamento della pianificazione…");
const gate = (() => {
  const el = $("gate"); let closed = false;
  const beatMs = () => { const v = getComputedStyle(el).getPropertyValue("--beat").trim(), n = parseFloat(v); return (v.endsWith("ms") ? n : n * 1000) || 1000; };
  const finish = () => { if (closed) return; closed = true; el.classList.add("out");
    setTimeout(() => { document.documentElement.classList.remove("gating"); el.classList.remove("out"); }, 500); };
  return {
    // a dati caricati: chiude alla fine del terzo battito dall'apertura della pagina (minimo 3 s), o al primo battito utile se i dati arrivano dopo
    ready() {
      if (closed) return; $("gate-msg").textContent = REFRESH ? $T("Dati aggiornati") : $T("Dati caricati");
      const B = beatMs(), c = el.querySelector(".gate-pulse .c"), an = c && c.getAnimations ? c.getAnimations()[0] : null;
      const t = an && an.currentTime != null ? Number(an.currentTime) : performance.now();
      setTimeout(finish, Math.ceil(Math.max(t, 3 * B - 1) / B) * B - t);
    },
    fail: finish   // errore di accesso: chiude subito, per non coprire il messaggio
  };
})();
setTimeout(gate.fail, 45000);
const doReload = () => { try { sessionStorage.setItem("planner_refresh", "1"); } catch (e) {} location.reload(); };
const formDirty = () => $("drawer").hidden ? false : ($("dtitle").textContent === "Risorse" ? !!($("nr-nome") && $("nr-nome").value.trim()) : S.formDirty);
{
  const btn = $("reloadBtn"), lbl = $("reloadLbl"); let busy = false, forceUntil = 0, forceTimer = null;
  const reset = () => { lbl.textContent = $T("Aggiorna"); forceUntil = 0; };
  btn.addEventListener("click", async () => {
    if (busy) return;
    if (Date.now() < forceUntil) { doReload(); return; }   // seconda pressione dopo l'avviso: ricarica comunque
    if (S.saving > 0) {   // salvataggi in corso: aspetta (max 30 s), poi ricontrolla
      busy = true; btn.disabled = true; lbl.textContent = $T("Salvataggio…");
      const t0 = Date.now(); while (S.saving > 0 && Date.now() - t0 < 30000) await new Promise(r => setTimeout(r, 100));
      busy = false; btn.disabled = false; reset();
      if (S.saving > 0) { toast($T("Salvataggio ancora in corso: riprova tra qualche istante"), null, 5000); return; }
    }
    if (S.saveErr.size || formDirty()) {
      toast(S.saveErr.size ? $T("Un salvataggio non è riuscito: ricaricando la modifica andrebbe persa. Premi di nuovo per ricaricare comunque.") : $T("C'è una scheda con modifiche non salvate. Premi di nuovo per ricaricare comunque."), null, 8000);
      lbl.textContent = $T("Aggiorna comunque"); forceUntil = Date.now() + 8000; clearTimeout(forceTimer); forceTimer = setTimeout(reset, 8000);
      return;
    }
    doReload();
  });
}

(async () => {
  try {
    toast($T("Connessione…"));
    accessToken = await getToken();
    await resolveRole();
    toast($T("Login effettuato, caricamento dati…"));

    // Carica dati
    const leggi = () => Promise.all([
      loadJson("lavori.json"),
      loadJson("risorse.json"),
      loadJson("impianti.json"),
      loadJson("storico.json").catch(() => [])
    ]);
    let dati;
    for (let n = 1; !dati; n++) {
      try { dati = await leggi(); }
      catch (e) { if (n >= 3) throw e; await new Promise(r => setTimeout(r, 2000 * n)); }
    }
    const [lavori, risorse, impianti, storico] = dati;

    S.cards = lavori;
    S.res = risorse;
    sortRes();
    S.gotRes = true;
    roleFromRisorse(); showReadOnly();
    S.imp = new Map(impianti.map(i => [i.id || i.nome, i]));
    buildImpRe();
    // storico: un documento per settimana ({id, lunedi, items}); lo appiattisco come faceva subHist, una volta sola
    S.histLocal = true;
    S.hist = [];
    storico.forEach(d => {
      if (!d || !Array.isArray(d.items)) return;
      d.items.forEach((it, i) => {
        if (!it || !isDate(it.s) || !isDate(it.e)) return;
        S.hist.push({ id: "h:" + d.id + ":" + i, hist: true, kind: it.k === "a" ? "assenza" : "lavoro", risorsa: it.r || "h:" + slug(it.n || "storico"),
          hname: String(it.n || $T("Storico")), harea: String(it.a || ""), testo: String(it.t || ""), inizio: it.s, fine: it.e, stato: "Completato",
          tipo: it.tipo || "", prio: it.prio || "", tk: it.tk || "", assenza: it.ass || "", ore: it.ore ?? null, note: it.note || "" });
      });
    });
    S.gotCards = true;

    // Mock del db per risorse e impianti
    S.db = {
      collection: (name) => ({
        doc: (id) => ({
          id: id || (name === "lavori" ? newLavId() : undefined),
          set: async (body) => {
            if (name === "risorse") {
              const idx = S.res.findIndex(r => r.id === id);
              if (idx >= 0) S.res[idx] = { id, ...body };
              else S.res.push({ id, ...body });
              await saveJson("risorse.json", S.res);
            }
            if (name === "impianti") {
              const arr = Array.from(S.imp.values());
              const idx = arr.findIndex(i => (i.id || i.nome) === id);
              if (idx >= 0) arr[idx] = { id, ...body };
              else arr.push({ id, ...body });
              S.imp = new Map(arr.map(i => [i.id || i.nome, i])); buildImpRe();
              await saveJson("impianti.json", arr);
            }
          },
          update: async (patch) => {
            if (name === "risorse") {
              const r = S.res.find(x => x.id === id);
              if (r) Object.assign(r, patch);
              await saveJson("risorse.json", S.res);
            }
            if (name === "impianti") {
              const arr = Array.from(S.imp.values());
              const i = arr.find(x => (x.id || x.nome) === id);
              if (i) Object.assign(i, patch);
              S.imp = new Map(arr.map(x => [x.id || x.nome, x])); buildImpRe();
              await saveJson("impianti.json", arr);
            }
          },
          delete: async () => {
            if (name === "risorse") {
              S.res = S.res.filter(r => r.id !== id);
              await saveJson("risorse.json", S.res);
            }
            if (name === "impianti") {
              S.imp.delete(id); buildImpRe();
              await saveJson("impianti.json", Array.from(S.imp.values()));
            }
          }
        })
      })
    };

    S.assets = ASSETS;
    schedule();
    toast($T("Dati caricati"));
    gate.ready();
    window.addEventListener("message", ev => {
      const m = ev.data; if (ev.source !== parent || !m || m.app !== "nuovo") return;
      if (formDirty()) { toast($T("Salva o chiudi prima la scheda aperta, poi ripeti da iMAPS.")); return; }
      const g = toIso(addWork(TODAY, 1)); S.week = mondayOf(toN(g)); render();
      openCard(null, { risorsa: "", inizio: g, fine: g, testo: String(m.testo).slice(0, 200), note: String(m.note).slice(0, 2000), tipo: m.tipo === "Manutenzione" ? m.tipo : "Manutenzione straordinaria", impianti: S.imp.has(m.id) ? [m.id] : [] });
      S.formDirty = true;
    });
    parent.postMessage({ app: "pronto" }, "*");
  } catch (e) {
    console.error(e);
    S.noDb = true;
    toast($T("Errore di accesso: ") + e.message);
    window.addEventListener("online", () => location.reload(), { once: true });
    gate.fail();
    render();
  }
})();
})();

