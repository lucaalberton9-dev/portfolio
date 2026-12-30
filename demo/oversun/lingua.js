/* Lingua dell'app. I testi nel codice sono in italiano; in inglese li cambia $T con le coppie di testi-en.js (window.OV_EN).
   Il pacchetto (sorgenti/lingue.js) mette $T attorno ai testi che hanno una traduzione: i nomi scritti dai clienti non passano mai di qui, tranne $T.v per i valori fissi salvati in italiano. */
(function (R, F) { if (typeof module === 'object') module.exports = F; else R.$T = F(R.OV_EN || {}, R); })(this, function (D, W) {
  let en = false; if (W) { try { const s = (W.OV || W.parent.OV).lingua; en = s ? s === 'en' : !/^it\b/i.test(navigator.language || 'it'); } catch { } }
  const chiave = s => s.replace(/\s+/g, ' ').trim(), A = '\uE000', B = '\uE001', SEGNO = /\uE000(\d+)\uE001/g, manca = new Set();
  // un pezzo di testo visibile: i valori inseriti diventano {0}, {1}… nell'ordine in cui compaiono
  function pezzo(s) {
    const n = [], k = chiave(s.replace(SEGNO, (_, x) => '{' + (n.push(x) - 1) + '}')); if (!Object.prototype.hasOwnProperty.call(D, k) && !/[A-Za-zÀ-ú]{2}/.test(k.replace(/\{\d+\}|&[a-z#0-9]+;/gi, ''))) return s;
    if (!Object.prototype.hasOwnProperty.call(D, k)) { manca.add(k); return s; }
    return s.match(/^\s*/)[0] + D[k].replace(/\{(\d+)\}/g, (_, i) => A + n[i] + B) + (s.trim() ? s.match(/\s*$/)[0] : '');
  }
  function traduci(s) {
    if (!/[<>]|="/.test(s)) return pezzo(s);
    s = s.replace(/\b(title|placeholder|aria-label|alt)="([^"]*)"/g, (_, a, x) => a + '="' + pezzo(x).replace(/"/g, '&quot;') + '"');
    let o = '', i = 0; const primo = s.indexOf('>'), apre = s.indexOf('<'); if (primo >= 0 && (apre < 0 || primo < apre)) { o = s.slice(0, primo + 1); i = primo + 1; }
    while (i < s.length) { const a = s.indexOf('<', i); if (a < 0) { o += pezzo(s.slice(i)); break; } o += pezzo(s.slice(i, a)); const c = s.indexOf('>', a); if (c < 0) { o += s.slice(a); break; } o += s.slice(a, c + 1); i = c + 1; }
    return o;
  }
  const T = s => en ? traduci(s) : s, memo = new WeakMap();
  T.en = en; T.loc = en ? 'en-GB' : 'it-IT'; T.traduci = traduci; T.manca = manca;
  T.t = (q, ...v) => {
    if (!en) return String.raw({ raw: q }, ...v);
    let m = memo.get(q); if (!m) { m = traduci(q.map((x, i) => (i ? A + (i - 1) + B : '') + x).join('')).split(SEGNO); memo.set(q, m); }
    let o = ''; for (let i = 0; i < m.length; i++) o += i % 2 ? v[m[i]] : m[i]; return o;
  };
  // valori fissi salvati in italiano nell'archivio (stati, tipi, titoli creati dall'app): cambia solo ciò che si vede
  const VAL = [[/^([\d.,]+) moduli in ([\d.,]+) tavoli$/, (_, a, b) => gira(a) + ' modules in ' + gira(b) + ' tables'], [/^([\d.,]+) (kWp|MWp)$/, (_, a, u) => gira(a) + ' ' + u], [/^Dati al (.+)$/, 'Data as of $1']];
  const gira = x => x.replace(/[.,]/g, c => c === '.' ? ',' : '.');
  T.v = x => { if (!en || typeof x !== 'string' || !x) return x; return x.split(' · ').map(p => { const k = '=' + p; if (Object.prototype.hasOwnProperty.call(D, k)) return D[k]; if (Object.prototype.hasOwnProperty.call(D, p)) return D[p]; for (const [r, f] of VAL) if (r.test(p)) return p.replace(r, f); return p; }).join(' · '); };
  T.cambia = l => { try { localStorage.setItem('ov-lingua', l); } catch { } location.reload(); };
  // testi scritti nella pagina, prima che il codice aggiunga i dati
  T.pagina = () => { if (!en) return; const d = document; d.documentElement.lang = 'en'; const fa = r => { const w = d.createTreeWalker(r, 5), l = []; while (w.nextNode()) l.push(w.currentNode); for (const n of l) if (n.nodeType === 3) { if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) { const t = pezzo(n.data); if (t !== n.data) n.data = t; } } else for (const a of ['title', 'placeholder', 'aria-label', 'alt']) if (n.hasAttribute(a)) n.setAttribute(a, pezzo(n.getAttribute(a))); }; fa(d.body); d.title = pezzo(d.title); };
  return T;
});
