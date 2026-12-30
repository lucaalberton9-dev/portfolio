
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NS='http://www.w3.org/2000/svg';
const STATI={'':$T('Nessun intervento'),da_sostituire:$T('Da sostituire'),sostituito:$T('Sostituito'),ok:$T('Verificato, non da sostituire')};
let mw=6.2, mh=12.2, passoX=6.5;const PAD=40, LETTERE='ABCDEF';
// file di moduli del tavolo: posizioni A, B... dall'alto in basso
const posDi=v=>v.tr?['A']:[...LETTERE.slice(0,v.nr)];
// ---------- stato globale ----------
let CAT=[], CUR=null, CURID=null, CAMP=0, V={}, REG={}, BASE={}, SRC={}, FIELD={}, unsub=null, unsubR=null;
let CAMPS=[], RIL={}, RILC=[], FONTI={}, HID=[], unsubF=null, delAsk=null, editRil=null, pendingRil=null, multi=false, areaMode=false, SELM=new Set(), lasso=null, applyConfirm=false;
const camp=()=>CAMPS[CAMP];
const fid=k=>`${camp().id}__${k}`; // override di una rilevazione da file: impianti/<id>/fonti/<attivita>__<fonte>
const RCOL=['#0b7285','#d6336c','#66a80f','#495057','#a61e4d','#3bc9db','#9c36b5','#e67700'];
const PAL=['#e5383b','#f48c06','#f2c100','#8b5cf6','#2f7df6','#14b8a6',...RCOL];
function cpick(id,cur){cur=hexOf(cur||RCOL[0]).toLowerCase();return $T.t`<div class="cpick" role="group" aria-label="Colore">${PAL.map(c=>$T.t`<button type="button" class="cs" style="background:${c}" data-cs="${c}" data-for="${id}" aria-label="Colore ${c}" aria-pressed="${c===cur}"></button>`).join('')}<input type="color" id="${id}" value="${cur}" title="Altro colore" aria-label="Altro colore"></div>`;}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cs]');if(!b)return;const inp=$(b.dataset.for);if(!inp)return;inp.value=b.dataset.cs;b.parentNode.querySelectorAll('[data-cs]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
document.addEventListener('input',e=>{if(e.target.type!=='color')return;e.target.parentNode.querySelectorAll('[data-cs]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.cs===e.target.value.toLowerCase())));});
const dIt=d=>d?String(d).split('-').reverse().join('/'):'';
function stopSubs(){if(unsub){unsub();unsub=null;}if(unsubR){unsubR();unsubR=null;}if(unsubF){unsubF();unsubF=null;}}
let W=0,H=0,minX=0,minY=0, vb={x:0,y:0,w:1,h:1}, sel=null, dirty=false;
let db=null,user=null,canWrite=null,dbState='loading',assets=null,RICH={},rqAsk=false;
const names={};
const svg=$('map'), vp=$('vp');
// ---------- capacità ----------
const ready=(async()=>{
  const timer=setTimeout(()=>{if(dbState==='loading'){dbState='off';refresh();}},10000);
  try{
    if(!window.IMCL){dbState='off';return;}
    user=await IMCL.use('user'); if(user){try{canWrite=await user.can('data.write');}catch(e){}}
    db=await IMCL.use('db'); dbState=db?'ready':'off';
    try{assets=await IMCL.use('assets');}catch(e){assets=null;}
  }catch(e){dbState='off';}
  finally{clearTimeout(timer);}
})();
function refresh(){if(CURID)render();else drawHome();}
// ---------- routing ----------
async function route(){if(typeof flushAuto==="function")flushAuto();
  const id=decodeURIComponent(location.hash.slice(1));
  if(!CAT.length){try{CAT=JSON.parse(document.getElementById('catalogo').textContent);}catch(e){CAT=[];}}
  if(id&&CAT.find(c=>c.id===id))openMap(id); else showHome();
}
function showSplash(){
  stopSubs(); setMulti(false); fgClose(); CURID=null; CUR=null;
  $('splash').hidden=false; $('home').hidden=true; $('mapview').hidden=true; document.querySelector('header').hidden=true;
  document.title='iMAPS';
  const n=CAT.length, nc=new Set(CAT.map(c=>c.cliente)).size;
  $('sp-count').textContent=n?`${n} ${n===1?$T('impianto'):$T('impianti')} di ${nc} ${nc===1?$T('cliente'):$T('clienti')}`:'';
  if(!$('sp-art').dataset.done&&CAT[0]){$('sp-art').dataset.done=1;splashArt(CAT[0].id);}
}
function datiOf(id){try{return JSON.parse(document.querySelector(`script[data-dati="${id}"]`).textContent);}catch(e){return null;}}
function splashArt(id){
  const d=datiOf(id); if(!d)return;
  const n=typeof d.nord_gradi==='number'?d.nord_gradi:null;
  const art=$('sp-art'); art.className='sp-rose'; art.innerHTML=roseSvg(); art.style.setProperty('--n',(n||0)+'deg');
}
function roseSvg(){
  const C=200,P=(r,a)=>[C+r*Math.sin(a*Math.PI/180),C-r*Math.cos(a*Math.PI/180)];
  let t='';for(let a=0;a<360;a+=5){const L=a%90===0?16:a%30===0?11:a%15===0?7:4;const[x1,y1]=P(186,a),[x2,y2]=P(186-L,a);t+=`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;}
  const lab=[['N',0],['E',90],['S',180],['O',270]].map(([l,a])=>{const[x,y]=P(160,a);return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" transform="rotate(${a} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${l==='N'?'#17b3e8':'rgba(217,211,243,.55)'}" font-size="${l==='N'?13:10}" font-family="Syncopate,Inter,sans-serif" letter-spacing="1">${l}</text>`;}).join('');
  const kite=(a,col,op)=>{const[tx,ty]=P(140,a),[lx,ly]=P(7,a-90),[rx,ry]=P(7,a+90);return `<path d="M${tx.toFixed(1)} ${ty.toFixed(1)}L${lx.toFixed(1)} ${ly.toFixed(1)}L${C} ${C}L${rx.toFixed(1)} ${ry.toFixed(1)}Z" fill="${col}" opacity="${op}"/>`;};
  return `<svg viewBox="0 0 400 400" aria-hidden="true"><g class="rot" fill="none" stroke="rgba(206,198,245,.28)" stroke-width=".7">
    <circle cx="${C}" cy="${C}" r="190"/><circle cx="${C}" cy="${C}" r="186" stroke-opacity=".5"/><circle class="dots" cx="${C}" cy="${C}" r="118" stroke-dasharray="1 5"/>
    <g class="ticks" stroke-width=".8">${t}</g>
    <line x1="${C}" y1="20" x2="${C}" y2="380" stroke-opacity=".5"/><line x1="20" y1="${C}" x2="380" y2="${C}" stroke-opacity=".5"/>
    <g class="needle" stroke="none">${kite(0,'#17b3e8',.6)}${kite(180,'#cec6f5',.22)}</g><g stroke="none">${kite(90,'#cec6f5',.12)}${kite(270,'#cec6f5',.12)}</g>
    <circle cx="${C}" cy="${C}" r="3.5" fill="#100428" stroke="#17b3e8" stroke-width="1"/>
    <g stroke="none">${lab}</g></g></svg>`;
}
$('b-enter').onclick=()=>{if(!IMAPS.account)IMAPS.login();else location.hash='impianti';};
$('b-reload').onclick=()=>IMAPSREFRESH.run();
$('b-start').onclick=()=>{location.hash='impianti';};
window.addEventListener('hashchange',route);
$('b-home').onclick=()=>{location.hash='impianti';};
// ---------- home ----------
let homeStats={};
function showHome(){
  stopSubs(); setMulti(false); fgClose(); CURID=null; CUR=null;
  $('splash').hidden=true; document.querySelector('header').hidden=false;
  $('mapview').hidden=true; $('home').hidden=false; $('b-home').hidden=true; $('kpis').hidden=true; $('camp').hidden=true; $('htitle').hidden=true; document.querySelector('.hsep').hidden=true; document.body.classList.add('is-home');
  $('hkick').textContent='iMAPS'; $('hname').textContent=$T('Planimetrie degli impianti'); $('hsub').textContent='';
  document.title='iMAPS';
  drawHome(); loadHomeStats();
}
const thumbs={};
function miniMap(id){
  if(thumbs[id])return thumbs[id];
  let d;try{d=JSON.parse(document.querySelector(`script[data-dati="${id}"]`).textContent);}catch(e){return '';}
  if(!d.vele&&d.stringhe)d.vele=d.stringhe.map(([t,inv,cb,s,ox,oy,dx,dy])=>[t,1,1,2,ox,ox,oy,oy+26*dy]);
  if(!d.vele)return '';
  const vv=d.vele;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;vv.forEach(v=>{x0=Math.min(x0,v[4]);x1=Math.max(x1,v[5]);y0=Math.min(y0,v[6]);y1=Math.max(y1,v[7]);});
  const p=40,W2=x1-x0+2*p,H2=y1-y0+2*p,X=x=>(x-x0+p).toFixed(1),Y=y=>(y-y0+p).toFixed(1);
  const vt={};vv.forEach(v=>vt[v[0]]=v);
  let s=`<svg viewBox="0 0 ${W2.toFixed(0)} ${H2.toFixed(0)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`;
  s+=vv.map(v=>`<rect x="${X(v[4]-4)}" y="${Y(v[6]-7)}" width="${(v[5]-v[4]+8).toFixed(1)}" height="${(v[7]-v[6]+14).toFixed(1)}" fill="#eceaf4" stroke="#c9c5da" stroke-width="1"/>`).join('');
  const a=d.attivita[0],F=a.fonti;
  s+=a.mods.map(m=>{const v=vt[m.tav];if(!v)return '';const nd=v[8]?v[3]:Math.round((v[5]-v[4])/6.5)+1,st=nd>1?(v[5]-v[4])/(nd-1):6.5,nr=v[8]||2;const c=(F[m.src]||{}).c||'#17b3e8';
    return `<circle cx="${X(v[4]+(m.col-1)*st)}" cy="${Y(nr>1?v[6]+LETTERE.indexOf(m.pos)*(v[7]-v[6])/(nr-1):v[6])}" r="14" fill="${c}" stroke="#fff" stroke-width="3"/>`;}).join('');
  return thumbs[id]=s+'</svg>';
}
function drawHome(){
  const q=$('hq').value.trim().toLowerCase();
  const list=CAT.filter(c=>!q||(c.cliente+' '+c.impianto+' '+(c.localita||'')).toLowerCase().includes(q));
  const by={}; list.forEach(c=>(by[c.cliente]=by[c.cliente]||[]).push(c));
  const rq=Object.entries(RICH).filter(([,r])=>r.stato!=='pubblicato'&&(!q||(r.cliente+' '+r.impianto+' '+(r.localita||'')).toLowerCase().includes(q)));
  rq.forEach(([id,r])=>{(by[r.cliente]=by[r.cliente]||[]).push({rq:id,...r});});
  $('b-addimp').hidden=!['amministratore','pianificatore'].includes(parent.OV.stato.io.ruolo);
  $('dl-clienti').innerHTML=[...new Set([...CAT.map(c=>c.cliente),...Object.values(RICH).map(r=>r.cliente)])].sort().map(c=>`<option value="${esc(c)}">`).join('');
  const el=$('clienti');
  if(!CAT.length&&!rq.length){el.innerHTML=$T('<p class="empty">Nessuna mappa.</p>');if(['amministratore','pianificatore'].includes(parent.OV.stato.io.ruolo)){{const b=document.createElement('button');b.className='btn primary';b.type='button';b.textContent=$T('Crea la prima mappa');b.onclick=()=>apriEditor();el.firstChild.append(document.createElement('br'),b);}{const b=document.createElement('button');b.className='btn';b.type='button';b.textContent=$T('Carica le due mappe di esempio');
    b.onclick=async()=>{b.disabled=true;try{await parent.OV.mappeEsempio();location.reload();}catch(e){b.disabled=false;alertBox(parent.OV.testo(e));}};el.firstChild.append(' ',b);}}return;}
  if(!list.length&&!rq.length){el.innerHTML=$T('<p class="empty">Nessun cliente o impianto corrisponde alla ricerca.</p>');return;}
  el.innerHTML=Object.keys(by).sort((a,b)=>a.localeCompare(b,'it')).map(cl=>{
    const imps=by[cl].sort((a,b)=>(!!a.rq-!!b.rq)||a.impianto.localeCompare(b.impianto,'it'));
    const np=imps.filter(x=>!x.rq).length, nq=imps.length-np;
    return `<section class="cliente"><div class="cliente-h"><h3>${esc(cl)}</h3><span>${np} ${np===1?$T('impianto'):$T('impianti')}${nq?$T.t` · ${nq} in preparazione`:''}</span></div>
      <div class="cards">${imps.map(c=>{if(c.rq)return $T.t`<button class="card prep" data-rq="${esc(c.rq)}"><span class="thumb"><span class="badge-prep">In preparazione</span></span><span class="card-b">
          <span class="nm">${esc(c.impianto)}</span><span class="loc">${esc(c.localita||'')}${c.potenza_kwp?', '+esc(c.potenza_kwp)+' kWp':''}</span>
          <span class="cp">${(c.files||[]).length} documenti caricati${c.codice?' · '+esc(c.codice):''}</span>
          <span class="stat"><span>Da elaborare</span><span>caricato il ${esc(new Date(c.at).toLocaleDateString($T.loc))}</span></span></span></button>`;
        const st=homeStats[c.id];const tot=(c.moduli_in_lista||0)+(st?st.altri:0);const done=st?st.done:null;
        const pct=tot&&done!==null?Math.round(done/tot*100):0;
        return $T.t`<button class="card" data-id="${esc(c.id)}"><span class="thumb">${miniMap(c.id)}</span><span class="card-b">
          <span class="nm">${esc(c.impianto)}</span>
          <span class="loc">${esc(c.localita||'')}${c.potenza?', '+esc($T.v(c.potenza)):''}</span>
          <span class="cp">${esc($T.v(c.attivita)||'')}</span>
          <span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
          <span class="stat"><span>${tot?$T.t`<b>${done===null?'–':done}</b> sostituiti su ${tot}`:$T('Nessun modulo segnalato')}</span><span>dati al ${esc(c.data_dati||'')}</span></span></span></button>`;}).join('')}</div></section>`;}).join('');
  el.querySelectorAll('.card').forEach(b=>b.onclick=()=>{if(b.dataset.rq)openRq(b.dataset.rq);else location.hash=b.dataset.id;});
}
$('hq').addEventListener('input',drawHome);
async function loadHomeStats(){
  await ready; if(!db)return;
  db.collection('richieste').onSnapshot(snap=>{RICH={};snap.docs.forEach(x=>{if(x.exists)RICH[x.id]=x.data();});if(!CURID)drawHome();},()=>{});
  for(const c of CAT){try{const s=await db.collection(`impianti/${c.id}/moduli`).get();
    const da=datiOf(c.id),base=new Set(((da&&da.attivita)||[]).flatMap(a=>a.mods.map(m=>keyOf(m.tav,m.col,m.pos)))),dd=s.docs.filter(d=>d.exists);
    homeStats[c.id]={done:dd.filter(d=>d.data().stato==='sostituito').length,altri:dd.filter(d=>d.data().stato&&!base.has(d.id)).length};}catch(e){}}
  if(!CURID)drawHome();
}
// ---------- aggiunta impianto da app ----------
function openModal(id){$(id).hidden=false;const f=$(id).querySelector('input,button.x');if(f)f.focus();}
function closeModal(id){$(id).hidden=true;}
document.addEventListener('click',e=>{const b=e.target.closest('[data-closemodal]');if(b)closeModal(b.dataset.closemodal);const m=e.target.classList&&e.target.classList.contains('modal')?e.target:null;if(m)closeModal(m.id);});
document.addEventListener('keydown',e=>{if(e.key==='Escape')['rqpop'].forEach(id=>{if(!$(id).hidden)closeModal(id);});});
$('b-addimp').onclick=()=>apriEditor();
const TIPI={layout:$T('Layout as built'),suf:$T('SUF'),registro:$T('Registro seriali'),altro:$T('Altro documento')};
function openRq(id){
  const r=RICH[id]; if(!r)return; rqAsk=false; drawRq(id); openModal('rqpop');
}
function drawRq(id){
  const r=RICH[id], ro=!(db&&canWrite!==false), m=r.modulo||{};
  $('rqbody').innerHTML=$T.t`<h2 id="rq-h">${esc(r.impianto)}</h2><span class="badge-prep">In preparazione</span>
    <dl><dt>Cliente</dt><dd>${esc(r.cliente)}</dd>${r.codice?$T.t`<dt>Codice</dt><dd>${esc(r.codice)}</dd>`:''}${r.localita?$T.t`<dt>Località</dt><dd>${esc(r.localita)}</dd>`:''}
    ${r.potenza_kwp?$T.t`<dt>Potenza</dt><dd>${esc(r.potenza_kwp)} kWp</dd>`:''}<dt>Modulo</dt><dd>${m.marca||m.modello?esc([m.marca,m.modello,m.potenza_w?m.potenza_w+' W':''].filter(Boolean).join(' ')):$T('da ricavare')}</dd>
    ${r.note?$T.t`<dt>Note</dt><dd>${esc(r.note)}</dd>`:''}<dt>Caricato il</dt><dd>${esc(new Date(r.at).toLocaleString($T.loc))}</dd></dl>
    <h3>Documenti</h3><ul class="flist">${(r.files||[]).map(f=>`<li><b>${esc(TIPI[f.tipo]||f.tipo)}</b><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nome)}</a></li>`).join('')}</ul>
    <p class="hint" style="margin-top:14px">La mappa non è ancora stata creata.</p>
    ${ro?'':`<div class="acts">${rqAsk?$T.t`<span>Eliminare la richiesta e i ${(r.files||[]).length} documenti caricati? Non si può annullare.</span><button class="btn danger" type="button" id="rq-delok">Elimina</button><button class="btn" type="button" id="rq-delno">Annulla</button>`:$T.t`<button class="btn" type="button" id="rq-del">Elimina richiesta</button>`}<span class="hint" id="rq-msg" role="status"></span></div>`}`;
  const d=$('rq-del');if(d)d.onclick=()=>{rqAsk=true;drawRq(id);};
  const n=$('rq-delno');if(n)n.onclick=()=>{rqAsk=false;drawRq(id);};
  const ok=$('rq-delok');if(ok)ok.onclick=async()=>{
    $('rq-msg').textContent=$T('Elimino…');
    try{for(const f of (r.files||[])){try{if(assets)await assets.delete(f.id);}catch(_){}} try{if(assets&&assets.removeFolder)await assets.removeFolder(id);}catch(_){} await db.doc(`richieste/${id}`).delete(); delete RICH[id]; closeModal('rqpop'); drawHome(); alertBox($T('Richiesta eliminata.'));}
    catch(e){$('rq-msg').textContent=$T('Eliminazione non riuscita, riprova.');}
  };
}
// ---------- apertura mappa ----------
async function openMap(id){
  stopSubs(); setMulti(false); fgClose();
  const meta=CAT.find(c=>c.id===id);
  $('splash').hidden=true; document.querySelector('header').hidden=false;
  $('home').hidden=true; $('mapview').hidden=false; $('b-home').hidden=false; $('kpis').hidden=false; $('htitle').hidden=false; document.querySelector('.hsep').hidden=false; document.body.classList.remove('is-home');
  $('hkick').textContent=meta.cliente; $('hname').textContent=meta.impianto; $('hsub').textContent=$T('Caricamento…');
  document.title=meta.impianto+' – iMAPS';
  try{
    const sd=document.querySelector(`script[data-dati="${id}"]`), sr=document.querySelector(`script[data-seriali="${id}"]`);
    CUR=JSON.parse(sd.textContent); REG=sr?JSON.parse(sr.textContent):{}; CURID=id;
  }catch(e){$('hsub').textContent=$T('Impossibile caricare i dati di questa mappa.');return;}
  $('hsub').textContent=$T.v(CUR.sottotitolo); setGeo(); $('b-mod').hidden=!(CUR.progetto&&['amministratore','pianificatore'].includes(parent.OV.stato.io.ruolo));
  RIL={}; FONTI={}; SRC={}; CAMP=0; buildCamps(); fillCamp();
  sel=null; dirty=false; FIELD={}; $('q').value=''; $('stato').value='';
  ['schedapop','listpop','legend','rilpop'].forEach(p=>closePop(p,true));
  buildGeometry(); setCampaign(0); fit();
  await ready;
  if(db&&CURID===id){
    subMods();
    unsubR=db.collection(`impianti/${id}/rilevazioni`).onSnapshot(snap=>{
      RIL={}; snap.docs.forEach(x=>{if(x.exists)RIL[x.id]=x.data();});
      buildSrc();
      if(pendingRil&&RIL[pendingRil]){const rid=pendingRil;pendingRil=null;setMulti(true);$('b-ril').value=rid;bulkInfo();alertBox($T('Rilevazione creata e aggiunta alla legenda. Ora tocca sulla mappa i moduli da segnalare.'));}
    },()=>{});
    unsubF=db.collection(`impianti/${id}/fonti`).onSnapshot(snap=>{FONTI={};snap.docs.forEach(x=>{if(x.exists)FONTI[x.id]=x.data();});buildSrc();},()=>{});
  }else render();
}
// bussola (nord_gradi: rotazione del nord rispetto all'alto della mappa, in senso orario) e vista satellitare.
// Satellite su Bing Maps: per l'impianto pilota le immagini di Google Earth/Maps sono precedenti alla costruzione (verificato 13/11/2026).
function setGeo(){
  const n=CUR.nord_gradi, c=CUR.coordinate;
  $('compass').hidden=typeof n!=='number';
  if(typeof n==='number'){$('compass-r').setAttribute('transform',`rotate(${n} 22 22)`);$('compass').setAttribute('aria-label',n?$T.t`Nord ruotato di ${n}° rispetto all'alto della mappa`:$T('Nord in alto'));}
  $('b-sat').hidden=!(c&&typeof c.lat==='number'&&typeof c.lon==='number');
}
$('b-sat').onclick=()=>{const c=CUR&&CUR.coordinate;if(!c)return;
  window.open(`https://www.bing.com/maps?cp=${c.lat}~${c.lon}&lvl=${c.zoom||17}&style=a`,'_blank','noopener');};
function buildCamps(){CAMPS=CUR.attivita.map((a,i)=>({...a,titolo:$T.v(a.titolo),id:a.id||('a'+i),path:`impianti/${CURID}/moduli`}));}
function fillCamp(){
  const c=$('camp'); c.innerHTML=CAMPS.map((a,i)=>`<option value="${i}">${esc(a.titolo)}</option>`).join('');
  c.value=String(CAMP); c.hidden=CAMPS.length<2;
}
// fonti dell'attività = rilevazioni da file + rilevazioni create in app (si sommano sulla stessa mappa)
function buildSrc(){
  const a=camp(), prev=new Set(Object.keys(SRC));
  RILC=Object.entries(RIL).filter(([,r])=>(r.attivita||CAMPS[0].id)===a.id)
    .sort((x,y)=>String(x[1].at||'').localeCompare(String(y[1].at||'')));
  SRC={}; HID=[];
  Object.entries(a.fonti).forEach(([k,f])=>{const ov=FONTI[fid(k)];
    if(ov&&ov.eliminata){HID.push([k,ov.titolo||f.lab]);return;}
    const c=(ov&&ov.colore)||f.c;
    // la data scritta nel nome della fonte (es. "Rilevazione 14/05/2026") diventa il campo data
    const m=/(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(f.lab||'');
    const dTit=m?f.lab.replace(m[0],'').replace(/\s*[–-]\s*/,' ').replace(/\s+/g,' ').trim():f.lab;
    const dData=m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:'';
    const tit=(ov&&ov.titolo)||dTit, data=ov&&('data' in ov)?ov.data:dData;
    SRC[k]={...f,c,tit,data,lab:`${tit}${data?' · '+dIt(data):''}`,breve:`${tit}${data?' '+dIt(data).slice(0,5):''}`,note:(ov&&ov.note)||'',file:true,orig:f.lab};});
  const usati=new Set(RILC.map(([,r])=>r.colore).filter(Boolean));let li=0;
  RILC.forEach(([rid,r])=>{let c=r.colore;if(!c){while(li<RCOL.length&&usati.has(RCOL[li]))li++;c=RCOL[li%RCOL.length];usati.add(c);li++;}
    SRC[rid]={tit:r.titolo||$T('Rilevazione'),data:r.data||'',lab:`${r.titolo||$T('Rilevazione')}${r.data?' · '+dIt(r.data):''}`,breve:r.titolo||$T('Rilevazione'),c,app:true,note:r.note||''};});
  SRC.X={lab:$T('Aggiunto in campo (scheda singola)'),breve:$T('Aggiunti in campo'),c:'var(--c-X)'};
  Object.keys(SRC).forEach(k=>{if(!prev.has(k))on.add(k);});
  [...on].forEach(k=>{if(!SRC[k])on.delete(k);});
  const br=$('b-ril'), cur=br.value;
  br.innerHTML=$T('<option value="">Nessuna: aggiorno solo lo stato</option>')+RILC.map(([rid,r])=>`<option value="${rid}">${esc(r.titolo||$T('Rilevazione'))}${r.data?' · '+esc(dIt(r.data)):''}</option>`).join('');
  br.value=SRC[cur]?cur:'';
  $('chips').innerHTML=Object.entries(SRC).map(([k,s])=>`<button class="chip" aria-pressed="${on.has(k)}" data-k="${k}"><span class="sw" style="background:${s.c}"></span>${esc(s.breve||s.lab)}</button>`).join('');
  if(CURID)render();
}
function drawLegend(list){
  const a=camp(), cnt={}; list.forEach(e=>{cnt[e.src]=(cnt[e.src]||0)+1;});
  const ro=dbState!=='ready'||canWrite===false;
  const pen='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.8 2.6l2.6 2.6-7.9 7.9-3.2.6.6-3.2z"/></svg>';
  const trash='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.2h11M6.3 4.2V2.6h3.4v1.6M4 4.2l.7 9.2h6.6l.7-9.2"/></svg>';
  const rows=Object.entries(SRC).filter(([k])=>k!=='X'||cnt.X).map(([k,s])=>{
    const row=`<div class="lr"><span class="sw" style="background:${s.c}"></span><span class="lt">${esc(s.lab)}: ${cnt[k]||0}</span>${(s.app||s.file)&&!ro?$T.t`<button class="del edt" data-edit="${k}" title="Modifica titolo, data e colore" aria-label="Modifica rilevazione ${esc(s.breve)}">${pen}</button><button class="del" data-del="${k}" title="Elimina rilevazione" aria-label="Elimina rilevazione ${esc(s.breve)}">${trash}</button>`:''}</div>`;
    if(editRil===k){const r=s.app?(RIL[k]||{}):{titolo:s.tit,data:s.data,note:s.note};return row+$T.t`<form class="ledit" data-editform="${k}"><label for="e-tit">Titolo</label><input id="e-tit" required value="${esc(r.titolo)}"><label for="e-data">Data</label><input id="e-data" type="date" value="${esc(r.data)}"><label>Colore</label>${cpick('e-col',s.c)}<label for="e-note">Note</label><textarea id="e-note" rows="2">${esc(r.note)}</textarea><div><button class="btn primary" type="submit">Salva</button><button class="btn" type="button" data-editno="1">Annulla</button><span class="hint" id="e-msg" role="status"></span></div></form>`;}
    if(delAsk!==k)return row;
    const n=cnt[k]||0, dn=list.filter(e=>e.src===k&&stateOf(e)==='sostituito').length;
    if(s.file)return row+$T.t`<div class="lconf" role="alertdialog"><span>Eliminare la rilevazione <b>${esc(s.breve||s.lab)}</b>? I suoi ${n} moduli spariscono da mappa, contatori, elenco ed estrazioni. Le schede già compilate restano salvate e tornano visibili se la ripristini dal fondo della legenda.</span><div><button class="btn danger" data-delok="${k}">Elimina</button><button class="btn" data-delno="1">Annulla</button></div></div>`;
    return row+$T.t`<div class="lconf" role="alertdialog"><span>Eliminare la rilevazione <b>${esc(s.breve)}</b>${n?$T.t` e le schede dei suoi ${n} moduli`:''}?${dn?$T.t` ${dn} ${dn===1?$T('risulta già sostituito'):$T('risultano già sostituiti')}: anche quei dati verranno cancellati.`:''} L'operazione non si può annullare.</span><div><button class="btn danger" data-delok="${k}">Elimina</button><button class="btn" data-delno="1">Annulla</button></div></div>`;
  }).join('');
  $('legend').innerHTML=$T.t`<div class="lsec" style="margin:0;padding:0;border:0">Rilevazioni di ${esc(a.titolo)}</div>`+rows+
   (db&&!ro?$T('<button class="btn lnew" id="b-newril" type="button">+ Nuova rilevazione</button>'):'')+
   (HID.length?$T.t`<div class="lsec">Rilevazioni eliminate</div>`+HID.map(([k,t])=>`<div class="lr"><span class="lt" style="color:var(--muted)">${esc(t)}</span>${!ro?$T.t`<button class="btn" type="button" data-restore="${k}">Ripristina</button>`:''}</div>`).join(''):'')+
   $T.t`<div class="lsec">Simboli</div>
    <div class="lr"><span class="sw" style="background:transparent;border:2px solid var(--done)"></span>Sostituito</div>
    <div class="lr"><span class="sw" style="background:transparent;border:1.5px dashed var(--c-MP)"></span>Posizione corretta in campo, diversa dal registro seriali</div>
    <div class="note">Clic su qualunque modulo per aprirne la scheda. ${esc($T.v(CUR.nota_orientamento)||'')}</div>`;
}
$('legend').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='b-newril'){openRil();return;}
  if(b.dataset.edit){editRil=editRil===b.dataset.edit?null:b.dataset.edit;delAsk=null;render();const t=$('e-tit');if(t)t.focus();return;}
  if(b.dataset.editno){editRil=null;render();return;}
  if(b.dataset.del){delAsk=b.dataset.del;editRil=null;render();return;}
  if(b.dataset.delno){delAsk=null;render();return;}
  if(b.dataset.delok){const rid=b.dataset.delok;delAsk=null;if(SRC[rid]&&SRC[rid].file)await setFonte(rid,{eliminata:true},$T('Rilevazione eliminata. Puoi ripristinarla dal fondo della legenda.'));else await deleteRil(rid);return;}
  if(b.dataset.restore){await setFonte(b.dataset.restore,{eliminata:false},$T('Rilevazione ripristinata.'));}
});
$('legend').addEventListener('submit',async e=>{
  const f=e.target.closest('[data-editform]');if(!f)return;e.preventDefault();
  const rid=f.dataset.editform, titolo=$('e-tit').value.trim(); if(!titolo){$('e-msg').textContent=$T('Il titolo è obbligatorio.');return;}
  if(SRC[rid]&&SRC[rid].file){editRil=null;await setFonte(rid,{titolo,data:$('e-data').value,note:$('e-note').value.trim(),colore:$('e-col').value},$T('Rilevazione aggiornata.'));return;}
  const r=RIL[rid]||{}, uid=user?await user.id():null;
  const body={...r,titolo,data:$('e-data').value,note:$('e-note').value.trim(),colore:$('e-col').value,mod_by:uid,mod_at:new Date().toISOString()};
  if(!body.attivita)body.attivita=camp().id; if(!body.colore&&SRC[rid])body.colore=SRC[rid].c;
  $('e-msg').textContent=$T('Salvataggio…');
  try{await dset(`impianti/${CURID}/rilevazioni/${rid}`,body);RIL[rid]=body;editRil=null;buildSrc();alertBox($T('Rilevazione aggiornata.'));}
  catch(err){$('e-msg').textContent=err&&err.code==='invalid_argument'?$T('Non hai il permesso di modificare.'):$T('Salvataggio non riuscito, riprova.');}
});
// rilevazioni da file: modifiche ed eliminazione salvate come override, i dati di partenza non si toccano
async function setFonte(k,campi,ok){
  const id=fid(k), ov=FONTI[id]||{}, uid=user?await user.id():null, at=new Date().toISOString();
  const body={...ov,...campi,attivita:camp().id,fonte:k,mod_by:uid,mod_at:at};
  try{await dset(`impianti/${CURID}/fonti/${id}`,body);FONTI[id]=body;SELM.clear();buildSrc();alertBox(ok);}
  catch(e){alertBox(e&&e.code==='invalid_argument'?$T('Non hai il permesso di modificare.'):$T('Operazione non riuscita, riprova.'));render();}
}
async function deleteRil(rid){
  const path=camp().path, keys=Object.keys(FIELD).filter(k=>FIELD[k]&&FIELD[k].ril===rid&&!BASE[k]);
  let ko=0;
  (await Promise.allSettled(keys.map(k=>ddel(`${path}/${k}`)))).forEach((x,i)=>{if(x.status==='fulfilled')delete FIELD[keys[i]];else ko++;});
  if(ko){alertBox($T.t`${ko} schede non eliminate: riprova.`);render();return;}
  try{await ddel(`impianti/${CURID}/rilevazioni/${rid}`);delete RIL[rid];SELM.clear();buildSrc();alertBox($T('Rilevazione eliminata.'));}
  catch(e){alertBox(e&&e.code==='invalid_argument'?$T('Non hai il permesso di eliminare.'):$T('Eliminazione non riuscita, riprova.'));}
}
function subMods(){
  if(unsub){unsub();unsub=null;} if(!db||!CURID)return;
  const path=camp().path; FIELD={}; render();
  unsub=db.collection(path).onSnapshot(async snap=>{
    if(!camp()||camp().path!==path)return;
    const next={};snap.docs.forEach(x=>{if(x.exists)next[x.id]=x.data();});FIELD=next;dbState='ready';await resolveNames();render();
  },()=>{dbState='off';render();});
}
$('camp').onchange=e=>{setCampaign(+e.target.value);subMods();};
function setCampaign(i){
  flushAuto(); CAMP=i; const a=camp(); SELM.clear(); sel=null; closePop('schedapop',true);
  BASE={}; a.mods.forEach(m=>{m.key=keyOf(m.tav,m.col,m.pos);BASE[m.key]=m;});
  SRC={}; on=new Set(); delAsk=null; buildSrc();
}
// ---------- geometria ----------
const step=v=>v.nd>1?(v.x1-v.x0)/(v.nd-1):passoX;
// impianti a tracker (CUR.geometria==='tracker'): ogni "vela" e' una stringa; colonna = numero del modulo (1-27), posizione sempre A
const isTr=()=>!!(CUR&&CUR.geometria==='tracker');
const trXY=(v,m)=>{if(v.pts){const q=v.pts[m-1]||[0,0];return [v.ox+q[0],v.oy+q[1]];}const c=(CUR.schemi[v.sch]||[])[m-1]||[0,0];return [v.ox+c[0]*v.dx,v.oy+c[1]*v.dy];};
const cellX=(v,col,pos)=>(v.tr?trXY(v,col)[0]:v.x0+(col-1)*step(v))-minX+PAD;
const cellY=(v,col,pos)=>(v.tr?trXY(v,col)[1]:rigaY(v,pos))-minY+PAD;
function rigaY(v,pos){return v.nr>1?v.y0+LETTERE.indexOf(pos)*(v.y1-v.y0)/(v.nr-1):v.y0;}
// etichette: posizione elettrica (tracker) o fila/tavolo/colonna
const labT=t=>{const v=V[t];return v&&v.tr?`${v.inv}·CB${v.cb}·S${v.s}`:'T'+t;};
const labPos=(t,col,pos)=>{const v=V[t];return v&&v.tr?'M'+col:`C${col} ${pos}`;};
const labFull=(t,col,pos)=>{const v=V[t];if(!v)return `T${t} · C${col} ${pos}`;return v.tr?`${v.inv} · CB${v.cb} · S${v.s} · M${col}`:`F${v.fila} · T${t} · C${col} ${pos}`;};
const keyOf=(t,col,pos)=>`T${t}-C${col}-${pos}`;
function parseKey(k){const m=/^T(\d+)-C(\d+)-([A-F])$/.exec(k);return [+m[1],+m[2],m[3]];}
const regSer=(t,col,pos)=>(REG[t]&&REG[t][LETTERE.indexOf(pos)]||[])[col-1]||'';
function modOf(t,col,pos){const i=(CUR.moduli_eccezioni||{})[keyOf(t,col,pos)];return (CUR.moduli_tipo||[])[i||0]||null;}
const modTxt=m=>m&&(m.modello||m.marca)?`${m.marca||''} ${m.modello||''}${m.potenza_w?' · '+m.potenza_w+' W':''}`.trim():'';
function modNuovo(e){const f=e.f||{};if(!(f.modello_nuovo||f.marca_nuova||f.potenza_nuova))return null;return {marca:f.marca_nuova||'',modello:f.modello_nuovo||'',potenza_w:f.potenza_nuova||''};}
const stessoMod=(a,b)=>!!a&&!!b&&String(a.modello).replace(/\s/g,'').toUpperCase()===String(b.modello).replace(/\s/g,'').toUpperCase()&&String(a.potenza_w)===String(b.potenza_w);
function el(n,a,p){const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);(p||vp).appendChild(e);return e;}
let gM,gT,hov,selR,ghost,mvDrag=null,moveTap=false,mvPending=null;
function buildGeometry(){
  [mw,mh,passoX]=CUR.orizzontale?[12.2,6.2,12.5]:[6.2,12.2,6.5];
  vp.innerHTML=''; V={};
  if(isTr()){
    (CUR.stringhe||[]).forEach(([t,inv,cb,s,ox,oy,dx,dy,sch,io,pts])=>{const v={t,tr:true,inv,cb,s,ox,oy,dx,dy,sch,pts:pts||null,fila:io,vela:cb,ncol:27};
      let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let m=1;m<=27;m++){const [x,y]=trXY(v,m);a=Math.min(a,x);c=Math.max(c,x);b=Math.min(b,y);d=Math.max(d,y);}
      v.x0=a;v.x1=c;v.y0=b;v.y1=d;V[t]=v;});
  }else CUR.vele.forEach(([t,fila,vela,ncol,x0,x1,y0,y1,nr])=>V[t]={t,fila,vela,ncol,x0,x1,y0,y1,nr:nr||2,nd:nr?ncol:Math.round((x1-x0)/6.5)+1});
  minX=1e9;minY=1e9;let maxX=-1e9,maxY=-1e9;
  Object.values(V).forEach(v=>{minX=Math.min(minX,v.x0);maxX=Math.max(maxX,v.x1);minY=Math.min(minY,v.y0);maxY=Math.max(maxY,v.y1);});
  W=maxX-minX+2*PAD; H=maxY-minY+2*PAD;
  const gV=el('g',{}); const filaFirst={}; let gridD='';
  Object.values(V).forEach(v=>{
    const x=v.x0-minX+PAD-mw/2-1, y=v.y0-minY+PAD-mh/2-1, w=v.x1-v.x0+mw+2, h=v.y1-v.y0+mh+2;
    el('rect',{x,y,width:w,height:h,class:'vela'},gV);
    if(v.tr){const xm=(v.x0+v.x1)/2-minX+PAD;gridD+=`M${xm} ${y}V${y+h}`;
      const ry=Math.abs(v.dy);if(ry>1&&!v.pts)for(let yy=v.y0+ry/2;yy<v.y1;yy+=ry){const q=yy-minY+PAD;gridD+=`M${x} ${q}H${x+w}`;}return;}
    for(let r=1;r<v.nr;r++){const ym=v.y0+(r-.5)*(v.y1-v.y0)/(v.nr-1)-minY+PAD; gridD+=`M${x} ${ym}H${x+w}`;}
    for(let c=1;c<v.ncol;c++){const xx=cellX(v,c,'A')+step(v)/2;gridD+=`M${xx} ${y}V${y+h}`;}
    if(!filaFirst[v.fila]||v.x0<filaFirst[v.fila].x0)filaFirst[v.fila]=v;
  });
  el('path',{d:gridD,class:'grid'},gV);
  if(isTr()){const g={};Object.values(V).forEach(v=>{const k=v.inv+'·CB'+v.cb;(g[k]=g[k]||{n:0,x:0,y:0});g[k].n++;g[k].x+=(v.x0+v.x1)/2;g[k].y+=(v.y0+v.y1)/2;});
    Object.entries(g).forEach(([k,o])=>{const t=el('text',{x:o.x/o.n-minX+PAD,y:o.y/o.n-minY+PAD,'text-anchor':'middle',class:'cblab'},gV);t.textContent=k;});}
  Object.values(filaFirst).forEach(v=>{const t=el('text',{x:v.x0-minX+PAD-mw/2-6,y:(v.y0+v.y1)/2-minY+PAD+3,'text-anchor':'end',class:'flab'});t.textContent='F'+v.fila;});
  gT=el('g',{}); gM=el('g',{});
  hov=el('rect',{width:mw+1,height:mh+1,rx:1,class:'hov',visibility:'hidden'});
  ghost=el('rect',{width:mw,height:mh,rx:.8,class:'ghost',visibility:'hidden'});
  selR=el('rect',{width:mw+3,height:mh+3,rx:1.5,class:'selbox',visibility:'hidden'});
}
// ---------- dati unificati ----------
let POS={};
// posizione mostrata di una scheda: le schede da file possono essere state spostate (campo spostato_a)
function posOf(k){const f=FIELD[k];if(BASE[k]&&f&&f.spostato_a&&/^T\d+-C\d+-[A-F]$/.test(f.spostato_a))return parseKey(f.spostato_a);return parseKey(k);}
function entries(){
  const out=[]; const a=camp();
  a.mods.forEach(m=>{if(!SRC[m.src])return;const f=FIELD[m.key]||null;
    if(f&&f.spostato_a&&f.spostato_a!==m.key){const [t,col,pos]=parseKey(f.spostato_a);const v=V[t];
      if(v){out.push({...m,fila:v.fila,tav:t,vela:v.vela,col,pos,ser:regSer(t,col,pos),mv:m.key,f});return;}}
    out.push({...m,f});});
  Object.entries(FIELD).forEach(([k,f])=>{if(BASE[k]||!f.stato)return;if(!/^T\d+-C\d+-[A-F]$/.test(k))return;
    const [t,col,pos]=parseKey(k);const v=V[t];if(!v)return;
    out.push({key:k,n:f.n??null,fila:v.fila,tav:t,vela:v.vela,col,pos,ser:regSer(t,col,pos),src:(f.ril&&SRC[f.ril])?f.ril:'X',causa:f.causa||'',note:'',dub:false,mv:f.spostato_da||null,f});});
  POS={};out.forEach(e=>{POS[keyOf(e.tav,e.col,e.pos)]=e.key;});
  out.sort((x,y)=>(x.n??1e9)-(y.n??1e9));
  return out;
}
function stateOf(e){const f=e.f;if(f&&f.stato)return f.stato;if(f&&f.nuovo)return 'sostituito';return e.src==='X'?'':'da_sostituire';}
let on=new Set();
function match(e){
  if(!on.has(e.src))return false;
  const st=$('stato').value, s=stateOf(e);
  if(st==='dub'&&!e.dub)return false; if(st==='todo'&&s!=='da_sostituire')return false; if(st==='done'&&s!=='sostituito')return false;
  const q=$('q').value.trim().toLowerCase(); if(!q)return true;
  const tq=q.replace(/^t(av(olo)?)?\s*/,''), fq=q.replace(/^f(ila)?\s*/,'');
  if(/^t/.test(q)&&/^\d+$/.test(tq))return String(e.tav)===tq;
  if(/^f/.test(q)&&/^\d+$/.test(fq))return String(e.fila)===fq;
  const f=e.f||{};
  if(isTr()){const nq=q.replace(/[\s·.\-_]/g,'');const v=V[e.tav];const lab=(v.inv+'cb'+v.cb+'s'+v.s+'m'+e.col).toLowerCase();
    if(nq&&(lab.startsWith(nq)||lab.includes(nq.replace(/^is/,''))))return true;}
  return e.ser.includes(q)||(f.nuovo||'').includes(q)||(f.letto||'').includes(q)||String(e.tav)===q||String(e.n)===q;
}
function drawMods(list){
  gM.innerHTML='';gT.innerHTML='';const ts=new Set();
  list.forEach(e=>{const v=V[e.tav];if(!v)return;ts.add(e.tav);const st=stateOf(e);
    el('rect',{x:cellX(v,e.col,e.pos)-mw/2,y:cellY(v,e.col,e.pos)-mh/2,width:mw,height:mh,rx:.8,fill:(SRC[e.src]||SRC.X).c,style:'color:'+(SRC[e.src]||SRC.X).c,
      class:'mod'+(st==='sostituito'?' done':'')+(st==='ok'?' okk':'')+(e.dub?' dub':'')+(match(e)?'':' dim')},gM);});
  ts.forEach(t=>{const v=V[t];const tx=el('text',{x:(v.x0+v.x1)/2-minX+PAD,y:v.y0-minY+PAD-mh/2-3,'text-anchor':'middle',class:'tlab'},gT);tx.textContent=labT(t);});
}
function render(){
  if(!CURID)return;
  const list=entries(); drawMods(list); {const ae=document.activeElement;if(!(editRil&&ae&&ae.closest&&ae.closest('[data-editform]')))drawLegend(list);}
  {const hh=isTr()?['Inv.','CB','Str.','Mod.']:[$T('Fila'),$T('Tav.'),'Col.','Pos.'];hh.forEach((t,i)=>{const th=$('th'+(i+1));if(th)th.textContent=t;});}
  const tb=$('tb');tb.innerHTML='';
  list.forEach(e=>{if(!match(e))return;const f=e.f||{};const st=stateOf(e);
    const tr=document.createElement('tr');if(sel===e.key)tr.className='sel';
    tr.innerHTML=`<td><span class="sw" style="background:${SRC[e.src].c}"></span>${e.n??'+'}</td>${isTr()?`<td>${esc(V[e.tav].inv)}</td><td>${V[e.tav].cb}</td><td>${V[e.tav].s}</td><td>${e.col}`:`<td>${e.fila}</td><td>${e.tav}</td><td>${e.col}</td><td>${e.pos}`}${e.dub?' ⚠':''}${e.mv?$T(' <span title="Posizione corretta in app">↔</span>'):''}</td><td class="mono">${esc(f.letto||e.ser)}</td><td class="mono">${esc(f.nuovo)||'—'}</td><td>${st==='sostituito'?$T('<span class="pill done">Fatto</span>'):st==='ok'?'<span class="pill okp">OK</span>':''}</td>`;
    tr.onclick=()=>select(e.key,true);tb.appendChild(tr);});
  const tot=list.filter(e=>{const s=stateOf(e);return s==='da_sostituire'||s==='sostituito';});
  const done=tot.filter(e=>stateOf(e)==='sostituito').length;
  $('k-tot').textContent=tot.length;$('k-done').textContent=done;$('k-todo').textContent=tot.length-done;$('k-dub').textContent=camp().mods.filter(m=>m.dub&&SRC[m.src]).length;
  document.querySelectorAll('.kpi').forEach(k=>k.setAttribute('aria-pressed',String(k.dataset.f===$('stato').value)));
  $('b-reset').disabled=!filtriAttivi();
  if(sel){const [t,col,pos]=posOf(sel);const v=V[t];selR.setAttribute('x',cellX(v,col,pos)-mw/2-1.5);selR.setAttribute('y',cellY(v,col,pos)-mh/2-1.5);selR.setAttribute('visibility','visible');vp.appendChild(selR);}
  else selR.setAttribute('visibility','hidden');
  drawMulti();
  vp.appendChild(hov);
  lod();
  detail();
}
// ---------- interazione mappa ----------
function hit(p){if(isTr()){for(const v of Object.values(V)){const x0=v.x0-minX+PAD-mw/2-1,x1=v.x1-minX+PAD+mw/2+1,y0=v.y0-minY+PAD-mh/2-1,y1=v.y1-minY+PAD+mh/2+1;
    if(p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1){let best=null,bd=1e9;for(let m=1;m<=27;m++){const d=Math.hypot(cellX(v,m,'A')-p.x,cellY(v,m,'A')-p.y);if(d<bd){bd=d;best=m;}}
      if(bd<=Math.hypot(mw,mh)/2+1)return {t:v.t,col:best,pos:'A'};}}return null;}
  for(const v of Object.values(V)){const x0=v.x0-minX+PAD-mw/2-1,x1=v.x1-minX+PAD+mw/2+1,y0=v.y0-minY+PAD-mh/2-1,y1=v.y1-minY+PAD+mh/2+1;
  if(p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1){let col=Math.round((p.x-(v.x0-minX+PAD))/step(v))+1;col=Math.max(1,Math.min(v.ncol,col));
    const pos=posDi(v).reduce((a,b)=>Math.abs(p.y-cellY(v,col,b))<Math.abs(p.y-cellY(v,col,a))?b:a);return {t:v.t,col,pos};}}return null;}
function tip(e,t){const b=$('mapwrap').getBoundingClientRect();const tp=$('tip');tp.textContent=t;tp.style.display='block';tp.style.left=(e.clientX-b.left+12)+'px';tp.style.top=(e.clientY-b.top+12)+'px';}
function apply(){svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);lod();}
// Impianti grandi (oltre 1000 vele o stringhe): le etichette sono ciò che rallenta lo spostamento della mappa.
// Si mostrano solo quelle leggibili (almeno 6 px) e dentro la parte visibile.
let lodT=false;
function lod(){
  if(lodT||Object.keys(V).length<=1000)return; lodT=true;
  requestAnimationFrame(()=>{lodT=false;
    const s=Math.min((svg.clientWidth||1)/vb.w,(svg.clientHeight||1)/vb.h), mx=(svg.clientWidth/s-vb.w)/2+vb.w*.25, my=(svg.clientHeight/s-vb.h)/2+vb.h*.25;
    const min={tlab:6/7.5,flab:6/9,cblab:6/22};
    vp.querySelectorAll('.tlab,.flab,.cblab').forEach(t=>{const x=+t.getAttribute('x'),y=+t.getAttribute('y');
      const d=s>=min[t.getAttribute('class')]&&x>=vb.x-mx&&x<=vb.x+vb.w+mx&&y>=vb.y-my&&y<=vb.y+vb.h+my?'':'none';
      if(t.style.display!==d)t.style.display=d;});
  });
}
function fit(){vb={x:0,y:0,w:W,h:H};apply();}
function zoom(f,cx,cy){if(cx===undefined){cx=vb.x+vb.w/2;cy=vb.y+vb.h/2;}const nw=Math.min(W*1.5,Math.max(60,vb.w*f));const k=nw/vb.w;vb={x:cx-(cx-vb.x)*k,y:cy-(cy-vb.y)*k,w:nw,h:vb.h*k};apply();}
function toSvg(e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(svg.getScreenCTM().inverse());}
svg.addEventListener('wheel',e=>{e.preventDefault();const p=toSvg(e);zoom(e.deltaY>0?1.2:1/1.2,p.x,p.y);},{passive:false});
// zoom a due dita (pollice e indice) sul telefono: il punto tra le dita resta fermo, le dita spostano anche la vista
const PTR=new Map(); let pinch=null;
function twoFingers(){const [a,b]=[...PTR.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1};}
svg.addEventListener('pointerdown',e=>{
  PTR.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(PTR.size===2){const m=twoFingers();pinch={d0:m.d,vb0:{...vb},p0:toSvg({clientX:m.x,clientY:m.y})};
    drag=null;lasso=null;mvDrag=null;if(ghost)ghost.setAttribute('visibility','hidden');svg.classList.remove('drag');$('tip').style.display='none';
    try{svg.setPointerCapture(e.pointerId);}catch(_){}e.stopImmediatePropagation();}
  else if(PTR.size>2||pinch)e.stopImmediatePropagation();},true);
svg.addEventListener('pointermove',e=>{
  if(!PTR.has(e.pointerId))return;PTR.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(!pinch)return;e.stopImmediatePropagation();if(PTR.size<2)return;
  const m=twoFingers();const nw=Math.min(W*1.5,Math.max(60,pinch.vb0.w*pinch.d0/m.d));const k=nw/pinch.vb0.w;
  vb={x:pinch.vb0.x,y:pinch.vb0.y,w:nw,h:pinch.vb0.h*k};apply();
  const pm=toSvg({clientX:m.x,clientY:m.y});vb.x+=pinch.p0.x-pm.x;vb.y+=pinch.p0.y-pm.y;apply();},true);
function pointerEnd(e){PTR.delete(e.pointerId);if(pinch){e.stopImmediatePropagation();if(!PTR.size)pinch=null;}}
svg.addEventListener('pointerup',pointerEnd,true);svg.addEventListener('pointercancel',pointerEnd,true);
let drag=null;
svg.addEventListener('pointerdown',e=>{
  if(!multi&&sel&&canMove(sel)){const h=hit(toSvg(e));if(h&&POS[keyOf(h.t,h.col,h.pos)]===sel){mvDrag={key:sel,to:null,moved:false};svg.setPointerCapture(e.pointerId);return;}}
  if(multi&&(areaMode||e.shiftKey)){const p=toSvg(e);lasso={x0:p.x,y0:p.y,x1:p.x,y1:p.y,add:true};svg.setPointerCapture(e.pointerId);return;}
  drag={x:e.clientX,y:e.clientY,vb:{...vb},moved:false};svg.setPointerCapture(e.pointerId);});
svg.addEventListener('pointermove',e=>{
  if(!CURID)return;
  if(lasso){const p=toSvg(e);lasso.x1=p.x;lasso.y1=p.y;drawLasso();return;}
  if(mvDrag){const h=hit(toSvg(e));const [t0,c0,p0]=posOf(mvDrag.key);
    if(h&&!(h.t===t0&&h.col===c0&&h.pos===p0)){mvDrag.moved=true;mvDrag.to=keyOf(h.t,h.col,h.pos);const v=V[h.t];
      ghost.setAttribute('x',cellX(v,h.col,h.pos)-mw/2);ghost.setAttribute('y',cellY(v,h.col,h.pos)-mh/2);ghost.setAttribute('visibility','visible');vp.appendChild(ghost);
      tip(e,$T.t`Sposta su ${labFull(h.t,h.col,h.pos)}`);}
    else{mvDrag.to=null;ghost.setAttribute('visibility','hidden');}
    svg.style.cursor='grabbing';return;}
  if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4){drag.moved=true;svg.classList.add('drag');}
    if(drag.moved){const s=vb.w/svg.clientWidth;vb.x=drag.vb.x-dx*s;vb.y=drag.vb.y-dy*s;apply();return;}}
  const h=hit(toSvg(e));
  if(h){const v=V[h.t];hov.setAttribute('x',cellX(v,h.col,h.pos)-mw/2-.5);hov.setAttribute('y',cellY(v,h.col,h.pos)-mh/2-.5);hov.setAttribute('visibility','visible');svg.style.cursor='pointer';
    tip(e,labFull(h.t,h.col,h.pos));}
  else{hov.setAttribute('visibility','hidden');$('tip').style.display='none';svg.style.cursor='';}
});
svg.addEventListener('pointerup',e=>{
  if(lasso){endLasso();return;}
  if(mvDrag){const m=mvDrag;mvDrag=null;svg.style.cursor='';if(m.to)askMove(m.key,m.to);else ghost.setAttribute('visibility','hidden');return;}
  const wasDrag=drag&&drag.moved;drag=null;svg.classList.remove('drag');
  if(wasDrag||!CURID)return;const h=hit(toSvg(e));if(!h)return;const k=keyOf(h.t,h.col,h.pos);
  if(fgOn&&FGF.size){fgToggle(k);return;}
  if(multi){if(SELM.has(k))SELM.delete(k);else SELM.add(k);applyConfirm=false;drawMulti();bulkInfo();return;}
  if(moveTap&&sel){moveTap=false;const v=V[h.t];ghost.setAttribute('x',cellX(v,h.col,h.pos)-mw/2);ghost.setAttribute('y',cellY(v,h.col,h.pos)-mh/2);ghost.setAttribute('visibility','visible');vp.appendChild(ghost);askMove(sel,k);return;}
  select(POS[k]||k,false);});
svg.addEventListener('pointerleave',()=>{if(hov)hov.setAttribute('visibility','hidden');$('tip').style.display='none';});
$('zin').onclick=()=>zoom(1/1.5);$('zout').onclick=()=>zoom(1.5);$('zfit').onclick=fit;
function focusOn(t,col,pos){const v=V[t];const cx=cellX(v,col,pos),cy=cellY(v,col,pos);const w=Math.min(W,520),h=w*(svg.clientHeight/svg.clientWidth||.6);vb={x:cx-w/2,y:cy-h/2,w,h};apply();}
function fitTo(list){if(!list.length){fit();return;}let a=1e9,c=1e9,b2=-1e9,d=-1e9;list.forEach(e=>{const v=V[e.tav];const x=cellX(v,e.col,e.pos),y=cellY(v,e.col,e.pos);a=Math.min(a,x);b2=Math.max(b2,x);c=Math.min(c,y);d=Math.max(d,y);});
  const ar=(svg.clientHeight/svg.clientWidth)||.6;let w=Math.max(b2-a+120,300),h=Math.max(d-c+120,w*ar);w=Math.max(w,h/ar);vb={x:(a+b2)/2-w/2,y:(c+d)/2-h/2,w,h:w*ar};apply();}
// ---------- pannelli ----------
function openPop(id){$(id).hidden=false;const b=document.querySelector(`[aria-controls="${id}"]`);if(b)b.setAttribute('aria-expanded','true');}
function closePop(id,silent){if(id==='schedapop')flushAuto();$(id).hidden=true;const b=document.querySelector(`[aria-controls="${id}"]`);if(b)b.setAttribute('aria-expanded','false');if(id==='schedapop'&&!silent){sel=null;dirty=false;render();}}
function togglePop(id){$(id).hidden?openPop(id):closePop(id);}
$('b-leg').onclick=()=>{if(!$('listpop').hidden)closePop('listpop');togglePop('legend');};
$('b-list').onclick=()=>{if(!$('legend').hidden)closePop('legend');togglePop('listpop');};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closePop(b.dataset.close));
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!CURID)return;if(!$('movebar').hidden||moveTap){moveTap=false;closeMove();return;}if(!$('rilpop').hidden){closePop('rilpop');return;}if(fgOn){fgClose();return;}if(multi){setMulti(false);return;}for(const id of ['schedapop','listpop','legend'])if(!$(id).hidden){closePop(id);break;}});
$('chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;const k=b.dataset.k;if(on.has(k))on.delete(k);else on.add(k);b.setAttribute('aria-pressed',on.has(k));render();});
$('q').addEventListener('input',render);$('stato').addEventListener('change',render);
document.querySelectorAll('.kpi').forEach(k=>k.onclick=()=>{const f=k.dataset.f;$('stato').value=($('stato').value===f)?'':f;render();if($('stato').value)fitTo(entries().filter(match));else fit();});
function filtriAttivi(){return !!($('q').value.trim()||$('stato').value||Object.keys(SRC).some(k=>!on.has(k)));}
$('b-reset').onclick=()=>{$('q').value='';$('stato').value='';on=new Set(Object.keys(SRC));
  $('chips').querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed','true'));render();fit();};
function select(k,zoomTo){if(k!==sel)flushAuto();sel=k;moveTap=false;openPop('schedapop');const [t,col,pos]=posOf(k);if(zoomTo)focusOn(t,col,pos);dirty=false;render();}
// ---------- scheda ----------
function fmtTime(iso){try{return new Date(iso).toLocaleString($T.loc,{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}catch(e){return iso;}}
function detail(){
  const d=$('detail');
  if(!sel){d.innerHTML='';return;}
  if(dirty){syncScheda();return;}
  const [t,col,pos]=posOf(sel);const v=V[t];const b=BASE[sel]&&SRC[BASE[sel].src]?BASE[sel]:null;const f=FIELD[sel]||{};
  const [ot,oc,op]=parseKey(sel), mvFrom=b&&f.spostato_a&&f.spostato_a!==sel?keyOf(ot,oc,op):(!b&&f.spostato_da?f.spostato_da:null);
  const rs=regSer(t,col,pos);
  const e=b?{...b,f:FIELD[sel]||null}:{src:'X',f:FIELD[sel]||null};
  const st=stateOf(e);
  const pill=st==='sostituito'?$T('<span class="pill done">Sostituito</span>'):st==='da_sostituire'?$T('<span class="pill todo">Da sostituire</span>'):st==='ok'?$T('<span class="pill okp">Verificato OK</span>'):'';
  const mvNote=mvFrom?(()=>{const [a1,a2,a3]=parseKey(mvFrom);const va=V[a1];return $T.t`<div class="note-box">Posizione corretta in app: sulla carta il modulo era su ${labFull(a1,a2,a3)}${b?$T(' (seriale trascritto ')+esc(b.ser)+')':''}. Seriale e modulo mostrati sono quelli del registro in questa posizione.</div>`;})():'';
  const regNote=mvFrom?mvNote:b&&rs&&rs!==b.ser?$T.t`<div class="note-box">Il registro seriali in questa posizione riporta ${esc(rs)}. ${esc(b.note)}</div>`:(b&&b.note?`<div class="note-box">${esc(b.note)}</div>`:'');
  const who=f.by?$T.t`<p class="hint">Ultima modifica: ${esc(names[f.by]||'utente')} · ${esc(fmtTime(f.at))}</p>`:'';
  const mo=modOf(t,col,pos);
  const ro=dbState!=='ready'||canWrite===false;
  const why=dbState==='loading'?$T('Collegamento all\'archivio condiviso in corso…'):dbState==='off'?$T('In questa vista non è possibile salvare: ricarica la pagina.'):canWrite===false?$T('Hai accesso in sola lettura: per compilare serve il permesso di modifica.'):'';
  d.innerHTML=$T.t`<h2>${b?$T('Modulo N° ')+b.n:f.n?$T('Modulo N° ')+f.n:$T('Modulo')} ${pill} ${b&&b.dub?$T('<span class="pill dub">Registro da correggere</span>'):''}</h2>
  <dl>${v.tr?$T.t`<dt>Inverter · CB · stringa</dt><dd>${esc(v.inv)} · CB${v.cb} · stringa ${v.s}</dd><dt>Modulo nella stringa</dt><dd>${col}</dd>`:$T.t`<dt>Fila / tavolo</dt><dd>${v.fila} / ${t} (${v.vela}° della fila)</dd><dt>Colonna / posizione</dt><dd>${col} / ${pos}</dd>`}
  ${b?$T.t`<dt>Seriale vecchio</dt><dd class="mono">${esc(mvFrom?rs:b.ser)||(isTr()&&!Object.keys(REG).length?$T('registro seriali non disponibile'):$T('non presente nel registro'))}</dd><dt>Rilevazione</dt><dd><span class="sw" style="background:${SRC[b.src].c}"></span>${esc(SRC[b.src].tit||SRC[b.src].lab)}</dd>${SRC[b.src].data?$T.t`<dt>Data rilevazione</dt><dd>${esc(dIt(SRC[b.src].data))}</dd>`:''}${b.causa?$T.t`<dt>Danno</dt><dd>${esc(b.causa)}</dd>`:''}`
     :$T.t`<dt>Seriale da registro</dt><dd class="mono">${esc(rs)||(isTr()&&!Object.keys(REG).length?$T('registro seriali non disponibile'):$T('non presente nel registro'))}</dd>${f.ril&&SRC[f.ril]?$T.t`<dt>Rilevazione</dt><dd><span class="sw" style="background:${SRC[f.ril].c}"></span>${esc(SRC[f.ril].tit)}</dd>${SRC[f.ril].data?$T.t`<dt>Data rilevazione</dt><dd>${esc(dIt(SRC[f.ril].data))}</dd>`:''}`:''}`}
  <dt>Modulo installato</dt><dd>${esc(modTxt(mo))||$T('non indicato')}</dd></dl>
  ${regNote}
  <form id="frm" class="frm">
    <label for="f-stato">Stato</label>
    <select id="f-stato">${Object.entries(STATI).map(([k,l])=>`<option value="${k}" ${k===(f.stato??(b?'da_sostituire':''))?'selected':''}>${l}</option>`).join('')}</select>
    ${b?'':$T.t`<label for="f-causa">Danno</label><input id="f-causa" autocomplete="off" value="${esc(f.causa)}">`}
    <label for="f-letto">Seriale letto sul modulo</label>
    <input id="f-letto" class="mono" inputmode="numeric" autocomplete="off" placeholder="${esc(b&&!mvFrom?b.ser:rs)}" value="${esc(f.letto)}">
    <label for="f-nuovo">Seriale nuovo installato</label>
    <input id="f-nuovo" class="mono" inputmode="numeric" autocomplete="off" value="${esc(f.nuovo)}">
    <label for="f-marca">Marca modulo nuovo</label>
    <input id="f-marca" autocomplete="off" value="${esc(f.marca_nuova??(mo?mo.marca:''))}">
    <label for="f-mod">Modello modulo nuovo</label>
    <input id="f-mod" autocomplete="off" value="${esc(f.modello_nuovo??(mo?mo.modello:''))}">
    <label for="f-pot">Potenza nuova (W)</label>
    <input id="f-pot" inputmode="numeric" autocomplete="off" value="${esc(f.potenza_nuova??(mo?mo.potenza_w:''))}">
    <p class="hint">Marca, modello e potenza sono già compilati con quelli del modulo originale: cambiali solo se il modulo montato è diverso.</p>
    <label for="f-data">Data sostituzione</label>
    <input id="f-data" type="date" value="${esc(f.data)}">
    <label for="f-note">Note</label>
    <textarea id="f-note" rows="2">${esc(f.note)}</textarea>
    <div class="frm-actions">${f.at&&!ro?$T('<button class="btn" type="button" id="f-del">Svuota scheda</button>'):''}<span id="f-msg" role="status" class="hint">${why||(f.at?$T('Salvataggio automatico attivo.'):$T('Le modifiche si salvano da sole.'))}</span></div>
    ${canMove(sel)&&!ro?$T.t`<div class="frm-actions"><button class="btn" type="button" id="f-move">Sposta in un'altra posizione</button>${mvFrom?$T('<button class="btn" type="button" id="f-back">Riporta dove era sulla carta</button>'):''}</div><p class="hint">Per correggere un errore di trascrizione puoi anche trascinare il modulo selezionato sulla mappa.</p>`:''}
    ${who}
  </form>`;
  const frm=$('frm');
  const k0=sel;
  const collect=()=>({stato:$('f-stato').value,letto:$('f-letto').value.trim(),nuovo:$('f-nuovo').value.trim(),marca_nuova:$('f-marca').value.trim(),modello_nuovo:$('f-mod').value.trim(),potenza_nuova:$('f-pot').value.trim(),data:$('f-data').value,note:$('f-note').value.trim(),...($('f-causa')?{causa:$('f-causa').value.trim()}:{})});
  // salvataggio automatico: parte da solo poco dopo l'ultima modifica, e comunque quando si cambia modulo o si chiude la scheda
  if(!ro){
    AUTO={k:k0,collect,t:null,frm,init:collect()};
    const kick=ms=>{dirty=true;clearTimeout(AUTO.t);$('f-msg').textContent=$T('Modifiche in corso…');AUTO.t=setTimeout(()=>flushAuto(),ms);};
    frm.addEventListener('input',e=>kick(e.target.tagName==='SELECT'||e.target.type==='date'?200:1200));
    frm.addEventListener('change',e=>{if(e.target.tagName==='SELECT'||e.target.type==='date')kick(200);});
  }else AUTO=null;
  $('f-nuovo').addEventListener('input',ev=>{if(ev.target.value.trim()&&$('f-stato').value!=='sostituito')$('f-stato').value='sostituito';});
  frm.addEventListener('submit',ev=>{ev.preventDefault();flushAuto();});
  const del=$('f-del');if(del)del.onclick=async()=>{AUTO=null;await removeDoc(sel);};
  const mvb=$('f-move');if(mvb)mvb.onclick=()=>{moveTap=true;alertBox($T('Tocca sulla mappa la posizione corretta del modulo.'));};
  const bk=$('f-back');if(bk)bk.onclick=()=>askMove(sel,mvFrom);
}
const validSer=s=>!s||/^[A-Za-z0-9][A-Za-z0-9 ._\/-]{4,39}$/.test(s);
const CAMPI={stato:'f-stato',letto:'f-letto',nuovo:'f-nuovo',marca_nuova:'f-marca',modello_nuovo:'f-mod',potenza_nuova:'f-pot',data:'f-data',note:'f-note',causa:'f-causa'};
// scheda aperta con modifiche proprie: i campi non toccati seguono quello che hanno scritto i colleghi
function syncScheda(){
  const a=AUTO; if(!a||a.k!==sel||!a.frm.isConnected)return;
  const f=FIELD[sel]||{}, [t,col,pos]=posOf(sel), mo=modOf(t,col,pos), b=BASE[sel]&&SRC[BASE[sel].src];
  const ora={stato:f.stato??(b?'da_sostituire':''),letto:f.letto,nuovo:f.nuovo,marca_nuova:f.marca_nuova??(mo?mo.marca:''),modello_nuovo:f.modello_nuovo??(mo?mo.modello:''),potenza_nuova:f.potenza_nuova??(mo?mo.potenza_w:''),data:f.data,note:f.note,causa:f.causa};
  for(const [k,id] of Object.entries(CAMPI)){const i=$(id), v=String(ora[k]??'');
    if(i&&i!==document.activeElement&&i.value.trim()===String(a.init[k]??'')&&v!==i.value){i.value=v;a.init[k]=v.trim();}}
}
// salvataggio automatico della scheda aperta
let AUTO=null;
function flushAuto(){
  const a=AUTO; if(!a)return Promise.resolve();
  clearTimeout(a.t); a.t=null;
  if(!a.frm||!a.frm.isConnected)return Promise.resolve();
  return save(a,a.collect(),true);
}
window.addEventListener('pagehide',()=>{flushAuto();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushAuto();});
const SAVEKEYS=['stato','letto','nuovo','marca_nuova','modello_nuovo','potenza_nuova','data','note','causa'];
async function save(a,form,auto){
  const k=a.k;
  const where=()=>{const [t,c,p]=posOf(k);return V[t]?labFull(t,c,p):k;};
  const say=t=>{const m=$('f-msg');if(m&&sel===k)m.textContent=t;else if(auto&&t)alertBox($T.t`Scheda ${where()}: ${t}`);};
  // si scrivono solo i campi cambiati in questa scheda: aprirla non salva nulla e non copre il lavoro dei colleghi
  const init=a.init, cambiati=SAVEKEYS.filter(x=>x in form&&form[x]!==(init[x]??''));
  if(!cambiati.length){if(sel===k&&$('f-msg')&&$('f-msg').textContent==='Modifiche in corso…')say($T('Nessuna modifica.'));return true;}
  if((cambiati.includes('letto')&&!validSer(form.letto))||(cambiati.includes('nuovo')&&!validSer(form.nuovo))){say($T('non salvata, un seriale ha da 5 a 40 caratteri, solo lettere, cifre, spazi e . _ / -'));return false;}
  if(cambiati.includes('potenza_nuova')&&form.potenza_nuova&&!/^\d{2,4}(\.\d+)?$/.test(form.potenza_nuova)){say($T('non salvata, la potenza va indicata in W, solo numero (es. 625).'));return false;}
  if(!db){say($T('Salvataggio non disponibile in questa vista.'));return false;}
  const path=`${camp().path}/${k}`, FLD=FIELD, prev=FIELD[k]||{};
  const patch={}; cambiati.forEach(x=>patch[x]=form[x]);
  if(!prev.stato)patch.stato=form.stato;
  const dopo={...prev,...patch}, MOD=['marca_nuova','modello_nuovo','potenza_nuova'];
  if(dopo.stato!=='sostituito'&&!dopo.nuovo)MOD.forEach(x=>{if(prev[x]||patch[x]){patch[x]='';dopo[x]='';}});
  else MOD.forEach(x=>{if(prev[x]===undefined)patch[x]=form[x];});
  a.init={...init,...form};
  const uid=user?await user.id():null;
  patch.by=uid; patch.at=new Date().toISOString();
  if(!BASE[k]&&dopo.ril&&dopo.stato&&dopo.n==null)patch.n=nextN();
  if(sel===k&&$('f-msg'))$('f-msg').textContent=$T('Salvataggio…');
  try{const w=dmerge(path,patch); FLD[k]={...prev,...patch};
    const r=await w; if(r&&r.doc)FLD[k]=r.doc;
    const ora=new Date().toLocaleTimeString($T.loc,{hour:'2-digit',minute:'2-digit'});
    if(r&&r.queued)say($T('senza rete: salvata su questo dispositivo, si invia da sola quando torna il segnale.'));
    else if(sel===k&&$('f-msg')&&!(AUTO&&AUTO.t))$('f-msg').textContent=$T('Salvato alle ')+ora+'.';
    if(!auto)dirty=false;   // salvataggio automatico: la scheda resta aperta così com'è, si aggiornano mappa e contatori
    if(sel===k){const h=document.querySelector('#schedapop h2'),v=h&&h.querySelector('.pill:not(.dub)'),t={sostituito:['done',$T('Sostituito')],da_sostituire:['todo',$T('Da sostituire')],ok:['okp',$T('Verificato OK')]}[dopo.stato];if(v)v.remove();if(h&&t){const p=document.createElement('span');p.className='pill '+t[0];p.textContent=t[1];h.insertBefore(p,h.querySelector('.pill.dub'));}}
    render();return true;}
  catch(e){a.init=init; if(prev.at||Object.keys(prev).length)FLD[k]=prev; else delete FLD[k];
    if(e&&e.code==='invalid_argument'){canWrite=false;say($T('Non hai il permesso di salvare.'));}
    else say($T('salvataggio non riuscito (')+(e&&e.code||'errore')+$T('), riprova.'));
    return false;}
}
async function removeDoc(k){try{const f=FIELD[k];
  if(BASE[k]&&f&&f.spostato_a){const body={spostato_a:f.spostato_a,by:f.by,at:new Date().toISOString()};await dset(`${camp().path}/${k}`,body);FIELD[k]=body;dirty=false;render();return;}
  await ddel(`${camp().path}/${k}`);delete FIELD[k];dirty=false;render();}catch(e){$('f-msg').textContent=$T('Operazione non riuscita.');}}
// ---------- registro delle modifiche e "Ripristina modifiche" (ultimo minuto) ----------
// Ogni scrittura passa da dset/ddel, che annotano com'era il documento prima. Vale per questo dispositivo.
let JOURNAL=[], undoing=false;
function cached(path){
  const pre=`impianti/${CURID}/`; if(!path.startsWith(pre))return null;
  const seg=path.slice(pre.length).split('/');
  if(seg[0]==='rilevazioni'&&seg.length===2)return RIL[seg[1]]||null;
  if(seg[0]==='fonti'&&seg.length===2)return FONTI[seg[1]]||null;
  if(camp()&&path.startsWith(camp().path+'/'))return FIELD[path.slice(camp().path.length+1)]||null;
  return null;
}
function journal(path){if(undoing)return;const prev=cached(path);JOURNAL.push({path,prev:prev?JSON.parse(JSON.stringify(prev)):null,t:Date.now(),imp:CURID});undoInfo();}
async function dset(path,body){journal(path);return db.doc(path).set(body);}
async function dmerge(path,patch){journal(path);return db.doc(path).merge(patch);}
async function ddel(path){journal(path);return db.doc(path).delete();}
function recent(){const lim=Date.now()-60000;return JOURNAL.filter(j=>j.t>=lim&&j.imp===CURID);}
function undoInfo(){const b=$('b-undo');if(!b)return;const n=recent().length;b.disabled=!n||undoing;b.title=n?$T.t`Annulla le ${n} modifiche salvate nell'ultimo minuto da questo dispositivo`:$T('Nessuna modifica nell\'ultimo minuto da annullare');}
setInterval(undoInfo,3000);
$('b-undo').onclick=async()=>{
  const list=recent(); if(!list.length||!db)return;
  undoing=true; undoInfo(); let ok=0, ko=0;
  (await Promise.allSettled(list.slice().reverse().map(j=>j.prev?db.doc(j.path).set(j.prev):db.doc(j.path).delete())))
    .forEach(x=>{if(x.status==='fulfilled')ok++;else ko++;});
  const tolti=new Set(list); JOURNAL=JOURNAL.filter(j=>!tolti.has(j)); undoing=false;
  SELM.clear(); sel=null; dirty=false; closePop('schedapop',true); editRil=null; delAsk=null;
  // le copie locali si riallineano con gli aggiornamenti dell'archivio; intanto le correggo subito
  list.slice().reverse().forEach(j=>{const pre=`impianti/${CURID}/`;const seg=j.path.slice(pre.length).split('/');
    const tgt=seg[0]==='rilevazioni'&&seg.length===2?[RIL,seg[1]]:seg[0]==='fonti'&&seg.length===2?[FONTI,seg[1]]:[FIELD,j.path.slice(camp().path.length+1)];
    if(j.prev)tgt[0][tgt[1]]=j.prev;else delete tgt[0][tgt[1]];});
  buildSrc(); undoInfo();
  alertBox(ko?$T.t`Annullate ${ok} modifiche, ${ko} non riuscite: riprova.`:$T.t`Annullate le modifiche dell'ultimo minuto (${ok}).`);
};
// ---------- spostamento modulo (errori di trascrizione) ----------
function canMove(k){if(!k||dbState!=='ready'||canWrite===false)return false;if(BASE[k])return true;const f=FIELD[k];return !!(f&&f.stato);}
function askMove(k,to){
  const [t0,c0,p0]=posOf(k), [t,c,p]=parseKey(to);
  if(t===t0&&c===c0&&p===p0){ghost.setAttribute('visibility','hidden');return;}
  const occ=POS[to]; if(occ&&occ!==k){ghost.setAttribute('visibility','hidden');alertBox($T('In quella posizione c\'è già un modulo segnalato in questa attività: scegli un\'altra posizione.'));return;}
  const v=V[t], v0=V[t0], rs=regSer(t,c,p), b=BASE[k], f=FIELD[k]||{};
  const nome=b?$T('il modulo N° ')+b.n:f.n?$T('il modulo N° ')+f.n:$T('il modulo');
  mvPending={k,to};
  $('mv-txt').innerHTML=$T.t`Spostare ${nome} da <b>${labFull(t0,c0,p0)}</b> a <b>${labFull(t,c,p)}</b>?${rs?$T(' Seriale in registro: <span class="mono">')+esc(rs)+'</span>':$T(' Posizione senza seriale nel registro.')}`;
  $('movebar').hidden=false;$('mv-ok').focus();
}
function closeMove(){mvPending=null;$('movebar').hidden=true;if(ghost)ghost.setAttribute('visibility','hidden');}
$('mv-no').onclick=closeMove;
$('mv-ok').onclick=async()=>{
  if(!mvPending)return; const {k,to}=mvPending; closeMove();
  const uid=user?await user.id():null, at=new Date().toISOString(), path=camp().path, f=FIELD[k]||{};
  try{
    if(BASE[k]){
      const body={...f,by:uid,at}; if(to===k)delete body.spostato_a; else body.spostato_a=to;
      delete body.letto;
      const resto=Object.keys(body).filter(x=>!['by','at'].includes(x));
      if(!resto.length)await ddel(`${path}/${k}`); else await dset(`${path}/${k}`,body);
      if(resto.length)FIELD[k]=body; else delete FIELD[k];
      sel=k;
    }else{
      const orig=f.spostato_da||k, body={...f,by:uid,at}; delete body.letto;
      if(orig===to)delete body.spostato_da; else body.spostato_da=orig;
      await Promise.all([dset(`${path}/${to}`,body), ddel(`${path}/${k}`)]);
      delete FIELD[k]; FIELD[to]=body; sel=to;
    }
    dirty=false; render(); alertBox($T('Modulo spostato. Seriale e modello ora sono quelli del registro nella nuova posizione.'));
  }catch(e){alertBox(e&&e.code==='invalid_argument'?$T('Non hai il permesso di modificare.'):$T('Spostamento non riuscito, riprova.'));}
};
// ---------- selezione multipla ----------
function nextN(){let m=0;camp().mods.forEach(x=>{if(x.n>m)m=x.n;});Object.values(FIELD).forEach(f=>{if(f&&f.n>m)m=f.n;});return m+1;}
function setMulti(onoff){
  if(onoff&&fgOn)fgClose();
  multi=onoff; areaMode=false; lasso=null; applyConfirm=false; if(!onoff)SELM.clear();
  $('b-multi').setAttribute('aria-pressed',String(onoff)); $('bulkpop').hidden=!onoff; $('b-area').setAttribute('aria-pressed','false');
  if(onoff){closePop('schedapop',true);sel=null;['b-causa','b-data','b-note'].forEach(i=>$(i).value='');$('b-stato').value='da_sostituire';$('b-msg').textContent='';}
  if(CURID){render();bulkInfo();}
}
function drawMulti(){
  if(!gS){gS=el('g',{});} gS.innerHTML=''; vp.appendChild(gS);
  SELM.forEach(k=>{const [t,col,pos]=parseKey(k);const v=V[t];if(!v)return;el('rect',{x:cellX(v,col,pos)-mw/2-1,y:cellY(v,col,pos)-mh/2-1,width:mw+2,height:mh+2,rx:1.2,class:'msel'},gS);});
  if(fgOn&&FGF.size)FGF.forEach((o,k)=>{const sel=FGSEL.has(k);if(!sel&&!o.gia)return;const [t,col,pos]=parseKey(k);const v=V[t];if(!v)return;el('rect',{x:cellX(v,col,pos)-mw/2-1,y:cellY(v,col,pos)-mh/2-1,width:mw+2,height:mh+2,rx:1.2,class:sel?'isel':'igia'},gS);});
  FGSEL.forEach(k=>{if(FGF.has(k))return;const [t,col,pos]=parseKey(k);const v=V[t];if(!v||!fgOn)return;el('rect',{x:cellX(v,col,pos)-mw/2-1,y:cellY(v,col,pos)-mh/2-1,width:mw+2,height:mh+2,rx:1.2,class:'isel'},gS);});
  if(lasso){const x=Math.min(lasso.x0,lasso.x1),y=Math.min(lasso.y0,lasso.y1);el('rect',{x,y,width:Math.abs(lasso.x1-lasso.x0),height:Math.abs(lasso.y1-lasso.y0),class:'lasso'},gS);}
}
let gS=null;
function drawLasso(){drawMulti();}
function endLasso(){
  const x0=Math.min(lasso.x0,lasso.x1),x1=Math.max(lasso.x0,lasso.x1),y0=Math.min(lasso.y0,lasso.y1),y1=Math.max(lasso.y0,lasso.y1);lasso=null;
  if(x1-x0>2||y1-y0>2){Object.values(V).forEach(v=>{for(let c=1;c<=v.ncol;c++)for(const p of posDi(v)){const x=cellX(v,c,p),y=cellY(v,c,p);if(x>=x0&&x<=x1&&y>=y0&&y<=y1)SELM.add(keyOf(v.t,c,p));}});}
  applyConfirm=false;drawMulti();bulkInfo();
}
function bulkInfo(){
  if(!multi)return; const n=SELM.size, a=camp();
  $('bn').textContent=n;
  const rid=$('b-ril').value, r=rid&&SRC[rid];
  $('bwhere').innerHTML=r?$T.t`I moduli non ancora segnalati entrano nella rilevazione <span class="sw" style="background:${r.c}"></span><b>${esc(r.breve)}</b>. Quelli già segnalati restano nella loro rilevazione e ne aggiorni solo i campi.`
    :$T.t`Aggiorni solo lo stato dei moduli selezionati. Per segnalare moduli di un nuovo sopralluogo scegli una rilevazione o creane una nuova dalla legenda.`;
  const ro=dbState!=='ready'||canWrite===false, togli=$('b-stato').value==='';
  const ap=$('b-apply'); ap.disabled=!n||ro;
  ap.textContent=applyConfirm?$T.t`Conferma: togli ${n} ${n===1?$T('modulo'):$T('moduli')}`:togli?$T.t`Togli ${n} ${n===1?$T('modulo'):$T('moduli')}`:$T.t`Applica a ${n} ${n===1?$T('modulo'):$T('moduli')}`;
  if(ro)$('b-msg').textContent=dbState==='loading'?$T('Collegamento all\'archivio condiviso in corso…'):canWrite===false?$T('Hai accesso in sola lettura.'):$T('In questa vista non è possibile salvare.');
}
$('b-multi').onclick=()=>setMulti(!multi);
$('bulk-x').onclick=()=>setMulti(false);
$('b-area').onclick=()=>{areaMode=!areaMode;$('b-area').setAttribute('aria-pressed',String(areaMode));};
$('b-clear').onclick=()=>{SELM.clear();applyConfirm=false;drawMulti();bulkInfo();};
$('b-stato').onchange=()=>{applyConfirm=false;bulkInfo();};
$('b-ril').onchange=()=>{applyConfirm=false;bulkInfo();};
$('bfrm').addEventListener('submit',async ev=>{
  ev.preventDefault(); if(!SELM.size||!db)return;
  const stato=$('b-stato').value, causa=$('b-causa').value.trim(), data=$('b-data').value, note=$('b-note').value.trim(), msg=$('b-msg');
  if(stato===''&&!applyConfirm){applyConfirm=true;bulkInfo();msg.textContent=$T('Le schede dei moduli selezionati verranno svuotate e quelli segnalati in app spariranno dalla mappa.');return;}
  applyConfirm=false;
  const keys=[...SELM], uid=user?await user.id():null, at=new Date().toISOString(), path=camp().path, rid=$('b-ril').value;
  let nn=nextN(), ok=0, ko=0, coda=0; $('b-apply').disabled=true; msg.textContent=$T('Salvataggio…');
  // tutte le modifiche partono insieme: un solo salvataggio del file, qualunque sia il numero di moduli
  const esiti=await Promise.allSettled(keys.map(pk=>{
    const k=POS[pk]||pk, ex=FIELD[k];
    if(stato===''){if(!ex)return Promise.resolve();const w=ddel(`${path}/${k}`);delete FIELD[k];return w.catch(e=>{FIELD[k]=ex;throw e;});}
    const nuovo=!BASE[k]&&!(ex&&ex.stato);
    const patch={stato,by:uid,at};
    if(causa)patch.causa=causa; if(data)patch.data=data; if(note)patch.note=note;
    if(nuovo&&rid){patch.ril=rid;if(!ex||ex.n==null)patch.n=nn++;}
    const w=dmerge(`${path}/${k}`,patch); FIELD[k]={...(ex||{}),...patch};
    return w.catch(e=>{if(ex)FIELD[k]=ex;else delete FIELD[k];throw e;});
  }));
  esiti.forEach(x=>{if(x.status==='fulfilled'){ok++;if(x.value&&x.value.queued)coda++;}else{ko++;if(x.reason&&x.reason.code==='invalid_argument')canWrite=false;}});
  SELM.clear(); render(); bulkInfo();
  msg.textContent=ko?$T.t`Aggiornati ${ok} moduli, ${ko} non salvati: riprova.`:$T.t`Aggiornati ${ok} ${ok===1?$T('modulo'):$T('moduli')}.${coda?$T(' Senza rete: restano sul dispositivo e si inviano da soli.'):''}`;
});
// ---------- nuova rilevazione ----------
function openRil(){
  if(!db){alertBox($T('Per creare una rilevazione ricarica la pagina.'));return;}
  {const usati=new Set(Object.values(SRC).map(x=>hexOf(x.c).toLowerCase()));$('r-cwrap').innerHTML=cpick('r-col',RCOL.find(c=>!usati.has(c))||RCOL[0]);}
  $('r-tit').value='';$('r-note').value='';$('r-data').value=new Date().toISOString().slice(0,10);$('r-msg').textContent='';
  openPop('rilpop');$('r-tit').focus();
}
$('rfrm').addEventListener('submit',async ev=>{
  ev.preventDefault(); const titolo=$('r-tit').value.trim(); if(!titolo)return;
  const rid='r'+Date.now().toString(36), uid=user?await user.id():null;
  $('r-msg').textContent=$T('Creo la rilevazione…');
  const colore=$('r-col')?$('r-col').value:RCOL[0];
  try{pendingRil=rid;await dset(`impianti/${CURID}/rilevazioni/${rid}`,{titolo,data:$('r-data').value,note:$('r-note').value.trim(),attivita:camp().id,colore,by:uid,at:new Date().toISOString()});closePop('rilpop');closePop('legend');}
  catch(e){pendingRil=null;$('r-msg').textContent=e&&e.code==='invalid_argument'?$T('Non hai il permesso di creare rilevazioni.'):$T('Creazione non riuscita, riprova.');}
});
async function resolveNames(){if(!user)return;const ids=[...new Set(Object.values(FIELD).map(f=>f.by).filter(Boolean))];if(!ids.length)return;
  const ps=await user.profiles(ids);ids.forEach(id=>names[id]=ps[id].name||$T('Utente'));}
// ---------- Estrai layout (PDF per il campo) ----------
const LIBS=['../lib/jspdf.js','../lib/jspdf-autotable.js'];
function loadScript(u){return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>ko(new Error('script '+u));document.head.appendChild(s);});}
async function libs(){if(window.jspdf&&window.jspdf.jsPDF&&window.jspdf.jsPDF.API.autoTable)return;for(const u of LIBS){if(!(u.includes('autotable')?(window.jspdf&&window.jspdf.jsPDF.API.autoTable):window.jspdf))await loadScript(u);}}
function hexOf(c){if(/^#/.test(c))return c;const m=/var\((--[^)]+)\)/.exec(c);return m?getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim()||'#888888':'#888888';}
function rgb(h){h=hexOf(h).replace('#','');return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
const posHead=()=>isTr()?['Inverter','CB',$T('Stringa'),$T('Modulo')]:[$T('Fila'),$T('Tavolo'),'Col.','Pos.'];
const posCols=e=>{const v=V[e.tav];return v&&v.tr?[v.inv,v.cb,v.s,e.col]:[e.fila,e.tav,e.col,e.pos];};
function filtroDescr(){const p=[];const st=$('stato').value;if(st)p.push({todo:$T('da sostituire'),done:'sostituiti',dub:$T('registro da correggere')}[st]);
  const off=Object.keys(SRC).filter(k=>!on.has(k));if(off.length)p.push($T('escluse: ')+off.map(k=>SRC[k].breve||SRC[k].lab).join(', '));
  const q=$('q').value.trim();if(q)p.push($T('ricerca "')+q+'"');return p.length?p.join(' · '):$T('tutti i moduli in lista');}
async function estraiLayout(){
  const btn=$('b-pdf'), old=btn.innerHTML; btn.disabled=true; btn.textContent=$T('Preparo il PDF…');
  try{
    await libs();
    const list=entries().filter(e=>stateOf(e)&&match(e)).sort((a,b)=>a.fila-b.fila||a.tav-b.tav||a.col-b.col||a.pos.localeCompare(b.pos));
    if(!list.length){alertBox($T('Nessun modulo da esportare con i filtri attuali.'));return;}
    const {jsPDF}=window.jspdf; const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
    const PW=297, PH=210, M=10, oggi=new Date().toLocaleDateString($T.loc);
    const att=camp(); const logoW=document.querySelector('img.brand').src, logoC=document.getElementById('logo-c').src;
    const navy=[24,6,60], cyan=[23,179,232], ink=[36,31,58], muted=[109,106,130];
    function testata(titolo){
      doc.setFillColor(...navy);doc.rect(0,0,PW,17,'F');doc.setFillColor(...cyan);doc.rect(0,17,PW,0.8,'F');
      try{doc.addImage(logoW,'PNG',M,4.2,43,8.4);}catch(e){}
      doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(12.5);doc.text(titolo,62,8);
      doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(200,200,220);
      doc.text($T.t`${CUR.cliente} · ${att.titolo} · estratto il ${oggi} · ${list.length} moduli · filtro: ${filtroDescr()}`,62,13.2,{maxWidth:PW-62-M});
    }
    // geometria: coordinate del layout (stesso sistema della mappa)
    const vs=Object.values(V);
    const bboxAll={x0:Math.min(...vs.map(v=>v.x0))-4,x1:Math.max(...vs.map(v=>v.x1))+4,y0:Math.min(...vs.map(v=>v.y0))-8,y1:Math.max(...vs.map(v=>v.y1))+8};
    const pts=list.map(e=>{const v=V[e.tav];if(v.tr){const [x,y]=trXY(v,e.col);return {e,x,y};}const st=step(v);return {e,x:v.x0+(e.col-1)*st,y:rigaY(v,e.pos)};});
    function disegna(bb,area,dettaglio,zone){
      const s=Math.min(area.w/(bb.x1-bb.x0),area.h/(bb.y1-bb.y0));
      const ox=area.x+(area.w-(bb.x1-bb.x0)*s)/2, oy=area.y+(area.h-(bb.y1-bb.y0)*s)/2;
      const X=x=>ox+(x-bb.x0)*s, Y=y=>oy+(y-bb.y0)*s;
      const mw2=mw*s, mh2=mh*s;
      doc.saveGraphicsState(); doc.rect(area.x,area.y,area.w,area.h,null); doc.clip(); doc.discardPath();
      doc.setLineWidth(0.12);
      const vis=vs.filter(v=>!(v.x1<bb.x0-10||v.x0>bb.x1+10||v.y1<bb.y0-15||v.y0>bb.y1+15));
      vis.forEach(v=>{doc.setDrawColor(170,165,195);doc.setFillColor(236,234,244);
        doc.rect(X(v.x0)-mw2/2,Y(v.y0)-mh2/2,(v.x1-v.x0)*s+mw2,(v.y1-v.y0)*s+mh2,'FD');
        if(dettaglio&&v.tr){doc.setDrawColor(205,200,222);doc.setLineWidth(0.05);const xm=X((v.x0+v.x1)/2);doc.line(xm,Y(v.y0)-mh2/2,xm,Y(v.y1)+mh2/2);doc.setLineWidth(0.12);}
        else if(dettaglio){doc.setDrawColor(205,200,222);doc.setLineWidth(0.05);const st=step(v);
          for(let c=1;c<v.ncol;c++){const xx=X(v.x0+(c-0.5)*st);doc.line(xx,Y(v.y0)-mh2/2,xx,Y(v.y1)+mh2/2);}
          for(let r=1;r<v.nr;r++){const yy=Y(v.y0+(r-.5)*(v.y1-v.y0)/(v.nr-1));doc.line(X(v.x0)-mw2/2,yy,X(v.x1)+mw2/2,yy);}doc.setLineWidth(0.12);}
      });
      // etichetta di fila accanto alla prima vela visibile di ogni fila
      const first={};vis.forEach(v=>{if(!first[v.fila]||v.x0<first[v.fila].x0)first[v.fila]=v;});
      doc.setFont('helvetica','bold');doc.setFontSize(dettaglio?7:4.6);doc.setTextColor(...muted);
      if(!isTr())Object.values(first).forEach(v=>{const y=(v.y0+v.y1)/2;doc.text('F'+v.fila,Math.max(X(v.x0)-mw2/2-0.8,area.x+5),Y(y)+1,{align:'right'});});
      // etichette dei tavoli coinvolti
      const ts=[...new Set(list.map(e=>e.tav))];doc.setFont('helvetica','normal');doc.setFontSize(dettaglio?6.5:4);
      ts.forEach(t=>{const v=V[t];doc.text(labT(t),X((v.x0+v.x1)/2),Y(v.y0)-mh2/2-0.7,{align:'center'});});
      // moduli, con numeri sfalsati quando sono vicini
      const liv={};const grp={};pts.forEach(p=>{const k=p.e.tav+p.e.pos;(grp[k]=grp[k]||[]).push(p);});
      Object.values(grp).forEach(g=>{g.sort((a,b)=>a.e.col-b.e.col);let l=0;g.forEach((p,i)=>{l=(i>0&&p.e.col-g[i-1].e.col<=2)?1-l:0;liv[p.e.key||p.e.n]=l;});});
      pts.forEach(p=>{const c=rgb(SRC[p.e.src].c);const x=X(p.x),y=Y(p.y);
        const w=Math.max(mw2,dettaglio?1.6:1.3),h=Math.max(mh2,dettaglio?3:2.4);
        doc.setFillColor(...c);doc.setDrawColor(20,20,20);doc.setLineWidth(0.15);doc.rect(x-w/2,y-h/2,w,h,'FD');
        if(dettaglio){const l=liv[p.e.key||p.e.n]||0;doc.setFont('helvetica','bold');doc.setFontSize(6.5);doc.setTextColor(...ink);
          const up=p.e.pos==='A'||p.e.pos!==LETTERE[(V[p.e.tav].nr||1)-1];doc.text(String(p.e.n??'+'),x,up?y-h/2-0.8-l*2.6:y+h/2+2.4+l*2.6,{align:'center'});}
      });
      if(zone){doc.setLineWidth(0.4);doc.setDrawColor(...cyan);doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(...cyan);
        zone.forEach((z,i)=>{doc.rect(X(z.x0),Y(z.y0),(z.x1-z.x0)*s,(z.y1-z.y0)*s,'S');doc.text($T('Zona ')+(i+1),X(z.x0)+1,Y(z.y0)+3.2);});}
      doc.restoreGraphicsState();
    }
    function legenda(y){
      let x=M;doc.setFontSize(7.5);doc.setFont('helvetica','normal');
      const used=[...new Set(list.map(e=>e.src))];
      used.forEach(k=>{const c=rgb(SRC[k].c);doc.setFillColor(...c);doc.setDrawColor(20,20,20);doc.rect(x,y-2.6,3,3,'FD');doc.setTextColor(...ink);
        const t=`${SRC[k].lab} (${list.filter(e=>e.src===k).length})`;doc.text(t,x+4.2,y);x+=doc.getTextWidth(t)+10;});
      doc.setTextColor(...muted);doc.setFontSize(7);const m0=(CUR.moduli_tipo||[])[0];doc.text(`${m0?$T('Modulo installato: ')+modTxt(m0)+(Object.keys(CUR.moduli_eccezioni||{}).length?$T(' (alcune posizioni diverse)'):'')+'. ':''}${isTr()?$T('Posizione = inverter · CB · stringa · modulo, come nelle tavole di distribuzione stringhe.'):$T('Tavolo = numero progressivo (T). Posizione = fila di moduli nel tavolo: A la prima dall\'alto, poi B e così via.')} ${CUR.nota_orientamento||''}`,M,y+5,{maxWidth:PW-2*M});
    }
    // zone di dettaglio a scala fissa (modulo largo circa 2,5 mm): copre tutti i moduli esportati
    const AREA={x:M,y:22,w:PW-2*M,h:PH-22-24}, SD=0.40, ZW=AREA.w/SD, ZH=AREA.h/SD;
    const resto=pts.slice().sort((a,b)=>a.y-b.y||a.x-b.x), zone=[];
    while(resto.length){const p0=resto[0];let z={x0:p0.x-ZW*0.15,y0:p0.y-ZH*0.12};z.x1=z.x0+ZW;z.y1=z.y0+ZH;
      const dentro=resto.filter(p=>p.x>=z.x0+8&&p.x<=z.x1-8&&p.y>=z.y0+20&&p.y<=z.y1-20);
      const cx=(Math.min(...dentro.map(p=>p.x))+Math.max(...dentro.map(p=>p.x)))/2, cy=(Math.min(...dentro.map(p=>p.y))+Math.max(...dentro.map(p=>p.y)))/2;
      z={x0:cx-ZW/2,x1:cx+ZW/2,y0:cy-ZH/2,y1:cy+ZH/2};
      const presi=resto.filter(p=>p.x>=z.x0+8&&p.x<=z.x1-8&&p.y>=z.y0+20&&p.y<=z.y1-20);
      (presi.length?presi:[p0]).forEach(p=>resto.splice(resto.indexOf(p),1)); zone.push(z);}
    // pagina 1: impianto intero, con le zone
    testata($T.t`Layout impianto · ${CUR.impianto}`);
    disegna(bboxAll,AREA,false,zone);
    legenda(PH-15);
    zone.forEach((z,i)=>{doc.addPage();testata($T.t`Zona ${i+1} di ${zone.length} · ${CUR.impianto}`);disegna(z,AREA,true,null);legenda(PH-15);});
    // tabella da compilare
    doc.addPage();testata($T.t`Scheda di campo · ${CUR.impianto}`);
    const body=list.map(e=>{const f=e.f||{};const mn=modNuovo(e);return [e.n??'+',...posCols(e),(SRC[e.src].breve||SRC[e.src].lab),f.letto||e.ser,f.nuovo||'',mn&&!stessoMod(mn,modOf(e.tav,e.col,e.pos))?modTxt(mn):'','',''];});
    doc.autoTable({startY:22,margin:{left:M,right:M,top:22,bottom:14},
      head:[['N°',...posHead(),$T('Rilevazione'),$T('Seriale vecchio'),$T('Seriale nuovo (a penna)'),$T('Modello / W nuovo (se diverso)'),$T('Data'),$T('Note / firma')]],
      body,theme:'grid',
      styles:{font:'helvetica',fontSize:8.5,cellPadding:{top:2.6,bottom:2.6,left:1.6,right:1.6},lineColor:[200,196,220],lineWidth:0.15,textColor:ink,valign:'middle',minCellHeight:9},
      headStyles:{fillColor:navy,textColor:255,fontStyle:'bold',fontSize:7.5,minCellHeight:7},
      columnStyles:{0:{cellWidth:10,halign:'center'},1:{cellWidth:11,halign:'center'},2:{cellWidth:14,halign:'center'},3:{cellWidth:11,halign:'center'},4:{cellWidth:10,halign:'center'},
        5:{cellWidth:29},6:{cellWidth:38,font:'courier'},7:{cellWidth:52},8:{cellWidth:42},9:{cellWidth:18},10:{cellWidth:'auto'}},
      didParseCell:d=>{if(d.section==='body'&&d.column.index===0){const e=list[d.row.index];d.cell.styles.fillColor=rgb(SRC[e.src].c).map(v=>Math.round(v+(255-v)*0.7));}},
      didDrawPage:()=>{testata($T.t`Scheda di campo · ${CUR.impianto}`);}
    });
    const n=doc.getNumberOfPages();
    for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(...muted);
      doc.text(`iMAPS · ${CUR.cliente} · ${CUR.impianto} · ${att.titolo}`,M,PH-5);doc.text($T.t`Pagina ${i} di ${n}`,PW-M,PH-5,{align:'right'});
      try{if(i===1)doc.addImage(logoC,'PNG',PW-M-30,PH-23,30,6);}catch(e){}}
    const nome=`${CUR.impianto.replace(/[·\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim()} - Layout ${oggi.replace(/\//g,'-')}.pdf`;
    const dl=window.IMCL?await IMCL.use('downloads'):null;
    if(dl){try{await dl.save({filename:nome,data:doc.output('blob')});}catch(e){if(e&&e.code!=='declined')alertBox($T('Download non riuscito (')+(e.code||'errore')+').');}}
    else doc.save(nome);
  }catch(err){alertBox($T('Non sono riuscito a creare il PDF: ')+(err&&err.message||err));}
  finally{btn.disabled=false;btn.innerHTML=old;}
}
function alertBox(t){const m=$('mapview').hidden?$('toast'):$('msgmap');m.textContent=t;m.hidden=false;clearTimeout(alertBox.t);alertBox.t=setTimeout(()=>m.hidden=true,6000);}
$('b-pdf').onclick=estraiLayout;
$('b-mod').onclick=()=>apriEditor(CURID);
$('b-job').hidden=!['amministratore','pianificatore'].includes(parent.OV.stato.io.ruolo);
$('b-job').onclick=()=>{const l=entries().filter(e=>stateOf(e)==='da_sostituire'&&(SELM.size?SELM.has(e.key):match(e)));
  if(!l.length){alertBox(SELM.size?$T('Nella selezione non ci sono moduli da sostituire.'):$T('Nessun modulo da sostituire con i filtri attuali.'));return;}
  parent.postMessage({app:'lavoro',id:CURID,impianto:CUR.impianto,moduli:l.map(e=>labFull(e.tav,e.col,e.pos))},'*');};
// ---------- Estrazione seriali (PDF per i PM / Ufficio Pratiche) ----------
async function estraiSeriali(){
  const btn=$('b-ser'), old=btn.innerHTML; btn.disabled=true; btn.textContent=$T('Preparo il PDF…');
  try{
    await libs();
    const list=entries().filter(e=>stateOf(e)&&match(e)).sort((a,b)=>a.fila-b.fila||a.tav-b.tav||a.col-b.col||a.pos.localeCompare(b.pos));
    if(!list.length){$('msg').textContent=$T('Nessun modulo da esportare con i filtri attuali.');return;}
    const {jsPDF}=window.jspdf; const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
    const PW=297, PH=210, M=10, oggi=new Date().toLocaleDateString($T.loc), att=camp();
    const navy=[24,6,60], cyan=[23,179,232], ink=[36,31,58], muted=[109,106,130];
    const logoW=document.querySelector('img.brand').src;
    const sost=list.filter(e=>stateOf(e)==='sostituito'), senza=sost.filter(e=>!(e.f&&e.f.nuovo));
    const dataIt=d=>d?d.split('-').reverse().join('/'):'';
    function testata(){
      doc.setFillColor(...navy);doc.rect(0,0,PW,17,'F');doc.setFillColor(...cyan);doc.rect(0,17,PW,0.8,'F');
      try{doc.addImage(logoW,'PNG',M,4.2,43,8.4);}catch(e){}
      doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(12.5);doc.text($T.t`Estrazione seriali · ${CUR.impianto}`,62,8);
      doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(200,200,220);
      doc.text($T.t`${CUR.cliente} · ${att.titolo} · estratto il ${oggi} · filtro: ${filtroDescr()}`,62,13.2,{maxWidth:PW-62-M});
    }
    testata();
    // riepilogo
    doc.setTextColor(...ink);doc.setFont('helvetica','bold');doc.setFontSize(10);
    doc.text($T.t`Moduli nell'estrazione: ${list.length}   ·   sostituiti: ${sost.length}   ·   da sostituire: ${list.length-sost.length}`,M,25);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(...muted);
    const potO=sost.reduce((s,e)=>s+(+((modOf(e.tav,e.col,e.pos)||{}).potenza_w)||0),0);
    const potN=sost.reduce((s,e)=>{const mn=modNuovo(e)||modOf(e.tav,e.col,e.pos)||{};return s+(+mn.potenza_w||0);},0);
    const diversi=sost.filter(e=>{const mn=modNuovo(e);return mn&&!stessoMod(mn,modOf(e.tav,e.col,e.pos));});
    doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(...ink);
    if(sost.length)doc.text($T.t`Potenza moduli sostituiti: rimossa ${(potO/1000).toLocaleString($T.loc,{maximumFractionDigits:3})} kWp · installata ${(potN/1000).toLocaleString($T.loc,{maximumFractionDigits:3})} kWp · differenza ${((potN-potO)/1000).toLocaleString($T.loc,{maximumFractionDigits:3,signDisplay:'always'})} kWp · moduli di modello o potenza diversi: ${diversi.length}`,M,30);
    doc.setFontSize(8);doc.setTextColor(...muted);
    doc.text(senza.length?$T.t`Attenzione: ${senza.length===1?$T('1 modulo segnato'):senza.length+$T(' moduli segnati')} come sostituit${senza.length===1?'o':'i'} senza seriale nuovo (evidenziat${senza.length===1?'o':'i'} in tabella).`:$T.t`Sottotitolo impianto: ${$T.v(CUR.sottotitolo)}`,M,sost.length?35:30,{maxWidth:PW-2*M});
    const body=list.map(e=>{const f=e.f||{};const st=stateOf(e);const letto=f.letto&&f.letto!==e.ser;const mo=modOf(e.tav,e.col,e.pos),mn=modNuovo(e);
      return [e.n??'+',...posCols(e),letto?$T.t`${f.letto}\n(tabella: ${e.ser})`:e.ser,modTxt(mo),f.nuovo||'',st==='sostituito'?modTxt(mn||mo):'',dataIt(f.data),STATI[st]||'',[e.mv?$T('Posizione corretta in app (sulla carta ')+(()=>{const [a,b2,c]=parseKey(e.mv);return labFull(a,b2,c);})()+')':'',f.note||''].filter(Boolean).join(' · ')];});
    doc.autoTable({startY:sost.length?39:34,margin:{left:M,right:M,top:22,bottom:14},
      head:[['N°',...posHead(),$T('Seriale vecchio'),$T('Modulo vecchio'),$T('Seriale nuovo'),$T('Modulo nuovo'),$T('Data sostit.'),$T('Stato'),$T('Note')]],
      body,theme:'grid',
      styles:{font:'helvetica',fontSize:8.2,cellPadding:1.8,lineColor:[200,196,220],lineWidth:0.15,textColor:ink,valign:'middle'},
      headStyles:{fillColor:navy,textColor:255,fontStyle:'bold',fontSize:7.5},
      columnStyles:{0:{cellWidth:10,halign:'center'},1:{cellWidth:10,halign:'center'},2:{cellWidth:13,halign:'center'},3:{cellWidth:10,halign:'center'},4:{cellWidth:10,halign:'center'},
        5:{cellWidth:36,font:'courier'},6:{cellWidth:38,fontSize:7.2},7:{cellWidth:36,font:'courier',fontStyle:'bold'},8:{cellWidth:38,fontSize:7.2},9:{cellWidth:18},10:{cellWidth:22},11:{cellWidth:'auto'}},
      didParseCell:d=>{if(d.section!=='body')return;const e=list[d.row.index];
        if(d.column.index===0)d.cell.styles.fillColor=rgb(SRC[e.src].c).map(v=>Math.round(v+(255-v)*0.7));
        if(d.column.index===7&&stateOf(e)==='sostituito'&&!(e.f&&e.f.nuovo))d.cell.styles.fillColor=[255,246,229];
        if(d.column.index===8&&stateOf(e)==='sostituito'){const mn=modNuovo(e);if(mn&&!stessoMod(mn,modOf(e.tav,e.col,e.pos))){d.cell.styles.fillColor=[255,246,229];d.cell.styles.fontStyle='bold';}}},
      didDrawPage:()=>testata()
    });
    const n=doc.getNumberOfPages();
    for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(...muted);
      doc.text(`iMAPS · ${CUR.cliente} · ${CUR.impianto} · ${att.titolo}`,M,PH-5);doc.text($T.t`Pagina ${i} di ${n}`,PW-M,PH-5,{align:'right'});}
    const nome=$T.t`${CUR.impianto.replace(/[·\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim()} - Seriali ${oggi.replace(/\//g,'-')}.pdf`;
    const dl=window.IMCL?await IMCL.use('downloads'):null;
    if(dl){try{await dl.save({filename:nome,data:doc.output('blob')});$('msg').textContent='';}catch(e){if(e&&e.code!=='declined')$('msg').textContent=$T('Download non riuscito (')+(e.code||'errore')+').';}}
    else doc.save(nome);
  }catch(err){$('msg').textContent=$T('Non sono riuscito a creare il PDF: ')+(err&&err.message||err);}
  finally{btn.disabled=false;btn.innerHTML=old;}
}
$('b-ser').onclick=estraiSeriali;


// ---------- Segna e scatta: un solo foglio A1 con mappa intera, moduli aperti, tabella dei seriali e note; poi lettura della foto o scansione ----------
// Il foglio è sempre uno. La scala si adatta all'impianto e si sceglie la disposizione che rende la mappa più grande.
// Intorno alla mappa: quattro quadrati agli angoli (quello in alto a sinistra ha il centro bianco: dà il verso), tacche
// lungo i bordi (per compensare la carta non piana) e una fila di quadretti con disposizione, scala e origine della mappa
// più un controllo legato all'impianto: dalla foto si ricostruisce la posizione di ogni modulo senza dati salvati altrove.
const FG={MS:12,TS:6,OFF:8192,CP:4.7,NB:62,RH:[7.6,6.6,5.8],TH:8,NOTE:52,MAXPX:4200};
// disposizioni possibili: [pagina larga, tabella sotto, spazio della tabella, colonne di tabella]
FG.L=[[1,0,240,1],[1,0,400,2],[1,0,606,3],[1,1,150,3],[1,1,200,3],[1,1,260,3],[1,1,320,3],[0,0,240,1],[0,1,180,2],[0,1,260,2],[0,1,340,2]].map(([largo,sotto,sp,col],id)=>{
  const PW=largo?841:594,PH=largo?594:841,x0=10,y0=40,w=PW-20,h=PH-y0-12;
  const fw=sotto?w:w-sp-6,fh=sotto?h-sp-6:h,A={x:x0+15,y:y0+23,w:fw-30,h:fh-38};
  const l=A.x-9,r=A.x+A.w+9,t=A.y-17,b=A.y+A.h+9,P=sotto?{x:x0,y:y0+h-sp,w,h:sp}:{x:x0+w-sp,y:y0,w:sp,h};
  const righe=FG.RH.map(rh=>Array.from({length:col},(_,c)=>Math.floor((P.h-FG.TH-(c===col-1?FG.NOTE+4:0))/rh)));
  const n=d=>Math.max(2,Math.round(d/110)-1),orl=[]; // tacche: lato (0 alto, 1 destra, 2 basso, 3 sinistra), frazione, x, y
  for(let i=1,k=n(r-l);i<=k;i++){const f=i/(k+1);orl.push([0,f,l+(r-l)*f,t],[2,f,l+(r-l)*f,b]);}
  for(let i=1,k=n(b-t);i<=k;i++){const f=i/(k+1);orl.push([1,f,r,t+(b-t)*f],[3,f,l,t+(b-t)*f]);}
  return {id,PW,PH,A,P,col,righe,CP:Math.min(FG.CP,(A.w-4)/FG.NB),posti:righe.map(r=>r.reduce((a,c)=>a+c,0)),MK:[[l,t],[r,t],[r,b],[l,b]],orl,l,r,t,b};});
const PDFJS='../lib/pdf.js', PDFJSW='../lib/pdf-worker.js';
let fgOn=false, FGF=new Map(), FGSEL=new Set(), FGRES=[], CELLS=null, CELLS_ID=null, fgBusy=false;
function allCells(){
  if(CELLS&&CELLS_ID===CURID)return CELLS;
  const out=[];
  Object.values(V).forEach(v=>{for(let c=1;c<=v.ncol;c++)for(const p of posDi(v))
    out.push({k:keyOf(v.t,c,p),x:cellX(v,c,p)+minX-PAD,y:cellY(v,c,p)+minY-PAD});});
  CELLS=out;CELLS_ID=CURID;return out;
}
const fgFull=(c,z)=>{const A=FG.L[z.id].A;return c.x-mw/2>=z.x0&&c.x+mw/2<=z.x0+A.w/z.S&&c.y-mh/2>=z.y0&&c.y+mh/2<=z.y0+A.h/z.S;};
const fgAperti=()=>entries().filter(e=>stateOf(e)==='da_sostituire'&&match(e)).sort((a,b)=>a.fila-b.fila||a.tav-b.tav||a.col-b.col||a.pos.localeCompare(b.pos));
// zona da stampare: sempre una, con la disposizione che dà la mappa più grande e posto per tutti i moduli aperti più righe vuote
function fgZona(tutto){
  const q=fgBB(tutto),cs=allCells().filter(c=>c.x>=q.x0&&c.x<=q.x1&&c.y>=q.y0&&c.y<=q.y1);if(!cs.length)return null;
  let a=1e9,b=-1e9,c=1e9,d=-1e9;cs.forEach(o=>{a=Math.min(a,o.x);b=Math.max(b,o.x);c=Math.min(c,o.y);d=Math.max(d,o.y);});
  a-=mw/2+(isTr()?2:20);b+=mw/2+2;c-=mh/2+5;d+=mh/2+2;
  const ks=new Set(cs.map(o=>o.k)),ap=fgAperti().filter(e=>ks.has(keyOf(e.tav,e.col,e.pos))),serve=ap.length?ap.length+12:24,mx=Math.max(...FG.L.map(l=>l.posti[2]));
  let best=null;FG.L.forEach(l=>{const S=Math.floor(Math.min(l.A.w/(b-a),l.A.h/(d-c),9/Math.min(mw,mh))*1000)/1000;
    // righe più basse solo se la mappa ci guadagna davvero
    FG.RH.forEach((rh,d)=>{if(l.posti[d]<Math.min(serve,mx))return;const voto=S*[1,0.94,0.88][d];if(!best||voto>best.voto)best={id:l.id,S,voto,d};});});
  const A=FG.L[best.id].A;best.x0=Math.round((a+b)/2-A.w/best.S/2);best.y0=Math.round((c+d)/2-A.h/best.S/2);best.ap=ap;best.n=cs.length;return best;
}
function djb(s){let h=5381;for(let i=0;i<s.length;i++)h=(Math.imul(h,33)^s.charCodeAt(i))>>>0;return h;}
const FGB=[4,15,15,12,14]; // disposizione, x, y, scala, controllo
const fgCk=a=>{const h=djb(`${CURID}:${a.join(':')}`);return (h^(h>>>14))&16383;};
function fgBits(z){
  const a=[z.id,z.x0+FG.OFF,z.y0+FG.OFF,Math.round(z.S*1000)],b=[1,0];[...a,fgCk(a)].forEach((v,j)=>{for(let i=FGB[j]-1;i>=0;i--)b.push((v>>i)&1);});return b;
}
function fgDecode(b){
  const a=[];let i=2;FGB.forEach(n=>{let v=0;for(let j=0;j<n;j++)v=v*2+b[i++];a.push(v);});
  if(fgCk(a.slice(0,4))!==a[4]||!a[3]||!FG.L[a[0]])return null;
  return {id:a[0],x0:a[1]-FG.OFF,y0:a[2]-FG.OFF,S:a[3]/1000};
}
const fgCellC=(l,i)=>[l.A.x+2+(i+0.36)*l.CP,l.A.y-5];
function fgBB(tutto){
  if(tutto)return {x0:-1e9,x1:1e9,y0:-1e9,y1:1e9};
  return {x0:vb.x+minX-PAD,x1:vb.x+vb.w+minX-PAD,y0:vb.y+minY-PAD,y1:vb.y+vb.h+minY-PAD};
}
function fgCounts(){$('fg-pdf-v').disabled=!fgZona(false);$('fg-pdf-t').disabled=!fgZona(true);}
async function estraiFoglio(tutto){
  const btn=tutto?$('fg-pdf-t'):$('fg-pdf-v'), old=btn.textContent, msg=$('fg-pdf-msg');
  const z=fgZona(tutto);
  if(!z){msg.textContent=$T('Nessun modulo nell\'area visibile.');return;}
  btn.disabled=true;btn.textContent=$T('Preparo il PDF…');
  try{
    await libs();
    const L=FG.L[z.id],{PW,PH,A,P}=L,S=z.S,{jsPDF}=window.jspdf,doc=new jsPDF({orientation:PW>PH?'landscape':'portrait',unit:'mm',format:'a1'});
    const oggi=new Date().toLocaleDateString($T.loc),att=camp(),cells=allCells(),vs=Object.values(V);
    const logoC=document.getElementById('logo-c').src,navy=[24,6,60],cyan=[23,179,232],ink=[36,31,58],muted=[109,106,130],orange=[255,160,90];
    const F=(st,pt,c)=>{doc.setFont('helvetica',st);doc.setFontSize(pt);doc.setTextColor(...c);};
    const chiaro=(c,k)=>c.map(v=>Math.round(v+(255-v)*k)),taglia=(t,w)=>{t=String(t??'');if(doc.getTextWidth(t)<=w)return t;while(t&&doc.getTextWidth(t+'…')>w)t=t.slice(0,-1);return t+'…';};
    // testata: impianto, campi da compilare, colori, istruzioni
    try{doc.addImage(logoC,'PNG',10,10,50,10);}catch(e){}
    const xc=PW-10-250;
    F('bold',24,ink);doc.text(taglia(CUR.impianto,xc-100),68,16.5);
    F('normal',11,muted);doc.text(taglia($T.t`${CUR.cliente} · ${att.titolo} · stampato il ${oggi} · ${z.ap.length} da sostituire · ${tutto?$T('impianto intero'):$T('area scelta')}`,xc-100),68,22.5);
    F('normal',12,ink);doc.setDrawColor(...ink);doc.setLineWidth(0.25);
    [[$T('Data'),0,56],[$T('Tecnici'),62,122],[$T('Firma'),190,60]].forEach(([t,x,w])=>{doc.text(t,xc+x,17);doc.line(xc+x+doc.getTextWidth(t)+2,18,xc+x+w,18);});
    {let x=10;const y=33,usate=[...new Set(entries().filter(e=>stateOf(e)==='da_sostituire').map(e=>e.src))];F('normal',10,ink);
      const voce=(c,t)=>{const w=doc.getTextWidth(t);if(x+w>PW-180)return;doc.setFillColor(...c);doc.setDrawColor(90,85,110);doc.rect(x,y-3.4,4,4,'FD');doc.text(t,x+5.5,y);x+=w+14;};
      usate.forEach(k=>voce(chiaro(rgb(SRC[k].c),0.35),SRC[k].breve||SRC[k].lab));voce([190,226,200],$T('Già sostituito'));
      F('normal',10,muted);doc.text($T('Nuovo modulo rotto: X o casella annerita, a penna scura.'),PW-10,28.5,{align:'right'});
      doc.text($T('Poi fotografa la mappa con i 4 quadrati neri agli angoli.'),PW-10,33,{align:'right'});}
    // riferimenti per la lettura della foto
    doc.setFillColor(0,0,0);L.MK.forEach(([x,y])=>doc.rect(x-FG.MS/2,y-FG.MS/2,FG.MS,FG.MS,'F'));
    L.orl.forEach(([,,x,y])=>doc.rect(x-FG.TS/2,y-FG.TS/2,FG.TS,FG.TS,'F'));
    const cs=L.CP*0.72;fgBits(z).forEach((bit,j)=>{if(bit){const [cx,cy]=fgCellC(L,j);doc.rect(cx-cs/2,cy-cs/2,cs,cs,'F');}});
    doc.setFillColor(255,255,255);{const [x,y]=L.MK[0],h=FG.MS*0.45;doc.rect(x-h/2,y-h/2,h,h,'F');}
    const lato=Math.min(mw,mh)*S,RH=FG.RH[z.d],righe=L.righe[z.d];
    // mappa: contorni chiari e interno bianco, così la penna risalta; colorati solo i moduli già segnalati
    const X=x=>A.x+(x-z.x0)*S,Y=y=>A.y+(y-z.y0)*S,w2=mw*S,h2=mh*S,MM=0.352778;
    doc.saveGraphicsState();doc.rect(A.x,A.y,A.w,A.h,null);doc.clip();doc.discardPath();
    const dentro=v=>X(v.x1)>A.x-w2&&X(v.x0)<A.x+A.w+w2&&Y(v.y1)>A.y-h2&&Y(v.y0)<A.y+A.h+h2,vis=vs.filter(dentro);
    // nome del tavolo grande e pallido dentro il tavolo: si trova da lontano e non disturba la lettura
    const pallido=[214,211,226];
    if(isTr()){const g={};vis.forEach(v=>{const k=v.inv+' CB'+v.cb;const o=g[k]=g[k]||{a:1e9,b:-1e9,c:1e9,d:-1e9};o.a=Math.min(o.a,v.x0);o.b=Math.max(o.b,v.x1);o.c=Math.min(o.c,v.y0);o.d=Math.max(o.d,v.y1);});
      Object.entries(g).forEach(([k,o])=>{F('bold',10,pallido);const pt=Math.max(6,Math.min(60,10*(o.b-o.a)*S*0.8/doc.getTextWidth(k)));doc.setFontSize(pt);doc.text(k,X((o.a+o.b)/2),Y((o.c+o.d)/2)+pt*MM*0.36,{align:'center'});});}
    else vis.forEach(v=>{const t='T'+v.t,W2=(v.x1-v.x0)*S+w2,H2=(v.y1-v.y0)*S+h2;F('bold',10,pallido);const lt=doc.getTextWidth(t)/10,dr=W2>=H2*0.8,lung=dr?W2:H2,alt=dr?H2:W2;
      const pt=Math.min(70,lung*0.8/lt,alt*0.8/(MM*0.72));if(pt<3)return;doc.setFontSize(pt);
      const cx=X((v.x0+v.x1)/2),cy=Y((v.y0+v.y1)/2),wt=lt*pt;if(dr)doc.text(t,cx-wt/2,cy+pt*MM*0.36);else doc.text(t,cx+pt*MM*0.36,cy+wt/2,{angle:90});});
    // moduli già segnalati
    const num=new Map();z.ap.forEach(e=>num.set(keyOf(e.tav,e.col,e.pos),e.n??'+'));
    const seg=new Map();entries().forEach(e=>{const s=stateOf(e);if(s)seg.set(keyOf(e.tav,e.col,e.pos),{e,s});});
    doc.setLineWidth(Math.min(0.2,w2*0.07));doc.setDrawColor(...(lato<1.6?[172,169,188]:[128,124,150]));
    const fuori=c=>X(c.x)<A.x-w2||X(c.x)>A.x+A.w+w2||Y(c.y)<A.y-h2||Y(c.y)>A.y+A.h+h2;
    cells.forEach(c=>{if(fuori(c)||seg.has(c.k))return;doc.rect(X(c.x)-w2/2,Y(c.y)-h2/2,w2,h2,'S');});
    const aperti=[];
    cells.forEach(c=>{const o=seg.get(c.k);if(!o||fuori(c))return;const da=o.s==='da_sostituire';doc.setFillColor(...(da?chiaro(rgb((SRC[o.e.src]||SRC.X).c),0.35):o.s==='sostituito'?[190,226,200]:[232,230,240]));
      doc.setLineWidth(da?Math.max(0.25,w2*0.06):0.12);doc.setDrawColor(...(da?[20,20,20]:[128,124,150]));doc.rect(X(c.x)-w2/2,Y(c.y)-h2/2,w2,h2,'FD');if(num.has(c.k))aperti.push([c,num.get(c.k)]);});
    const lungo=Math.max(w2,h2),dentroN=lato>=1.9;
    aperti.forEach(([c,n])=>{const t=String(n),x=X(c.x),y=Y(c.y);
      if(dentroN){F('bold',10,[0,0,0]);const lt=doc.getTextWidth(t)/10,p1=Math.min(20,w2*0.84/lt,h2*0.8/(MM*0.72)),p2=Math.min(20,h2*0.84/lt,w2*0.8/(MM*0.72)),rot=p2>p1*1.15,pt=rot?p2:p1;doc.setFontSize(pt);
        if(rot)doc.text(t,x+pt*MM*0.36,y+lt*pt/2,{angle:90});else doc.text(t,x-lt*pt/2,y+pt*MM*0.36);}
      else{F('bold',8,orange);doc.text(t,x+w2/2+0.4,y-h2/2-0.3);doc.setDrawColor(...orange);doc.setLineWidth(0.4);doc.circle(x,y,lungo*1.1,'S');}});
    if(!isTr()){const first={};vis.forEach(v=>{if(!first[v.fila]||v.x0<first[v.fila].x0)first[v.fila]=v;});F('bold',Math.max(5,Math.min(14,9*S/0.45)),muted);
      Object.values(first).forEach(v=>doc.text('F'+v.fila,Math.max(X(v.x0)-w2/2-1,A.x+6),Y((v.y0+v.y1)/2)+1,{align:'right'}));}
    doc.restoreGraphicsState();
    doc.setLineWidth(0.2);doc.setDrawColor(200,196,220);doc.rect(A.x,A.y,A.w,A.h,'S');
    if(typeof CUR.nord_gradi==='number'){const g=CUR.nord_gradi*Math.PI/180,cx=xc-12,cy=17,q=(r,a)=>[cx+r*Math.sin(g+a),cy-r*Math.cos(g+a)],a=q(5,0),b=q(3.5,2.6),c=q(3.5,-2.6);
      doc.setFillColor(...cyan);doc.triangle(a[0],a[1],b[0],b[1],c[0],c[1],'F');F('bold',11,ink);doc.text('N',cx-10,cy+1.8);}
    // tabella dei seriali: prima i moduli già segnalati con il loro seriale, poi righe vuote
    const cw=(P.w-(L.col-1)*6)/L.col,TT=['N°',$T('Posizione'),$T('SN vecchio'),$T('SN nuovo'),$T('Modello / W nuovo'),$T('Data'),$T('Note')],TW=[11,34,42,64,36,17,36].map(w=>w*cw/240);
    let i=0;for(let c=0;c<L.col;c++){const tx=P.x+c*(cw+6);let y=P.y;
      doc.setFillColor(...navy);doc.rect(tx,y,cw,FG.TH,'F');F('bold',9.5,[255,255,255]);{let x=tx;TT.forEach((t,j)=>{doc.setFontSize(9.5);doc.setFontSize(Math.min(9.5,9.5*(TW[j]-2.6)/doc.getTextWidth(t)));doc.text(t,x+1.6,y+5.4);x+=TW[j];});}
      y+=FG.TH;const y1=y+righe[c]*RH;doc.setDrawColor(170,165,190);doc.setLineWidth(0.2);
      for(let r=0;r<righe[c];r++,y+=RH,i++){const e=z.ap[i];if(!e){doc.rect(tx,y,cw,RH,'S');continue;}
        const f=e.f||{},mn=modNuovo(e),yb=y+RH/2+1.3;doc.setFillColor(...chiaro(rgb((SRC[e.src]||SRC.X).c),0.35));doc.rect(tx,y,TW[0],RH,'F');doc.rect(tx,y,cw,RH,'S');
        const riga=[e.n??'+',isTr()?labT(e.tav)+'·M'+e.col:labFull(e.tav,e.col,e.pos).replace(/ · /g,' '),f.letto||e.ser||'',f.nuovo||'',mn&&!stessoMod(mn,modOf(e.tav,e.col,e.pos))?modTxt(mn):'','',e.causa||f.causa||''];
        let x=tx;riga.forEach((t,j)=>{F(j<3?'bold':'normal',j===2||j===3?10:9.5,ink);if(j===2)doc.setFontSize(Math.min(10,10*(TW[2]-3)/Math.max(1,doc.getTextWidth(String(t)))));if(t!=='')doc.text(taglia(t,TW[j]-2.4),x+1.6,yb);x+=TW[j];});}
      let x=tx;TW.slice(0,-1).forEach(w=>{x+=w;doc.line(x,P.y+FG.TH,x,y1);});}
    {const tx=P.x+(L.col-1)*(cw+6),y=P.y+P.h-FG.NOTE;F('bold',12,ink);doc.setDrawColor(170,165,190);doc.rect(tx,y,cw,FG.NOTE,'S');doc.text($T('Note'),tx+3,y+6.5);doc.setLineWidth(0.12);for(let q=y+15;q<y+FG.NOTE-2;q+=8.6)doc.line(tx+3,q,tx+cw-3,q);}
    F('normal',8.5,muted);const m0=(CUR.moduli_tipo||[])[0];
    doc.text(taglia(`${m0?$T('Modulo installato: ')+modTxt(m0)+'. ':''}${isTr()?$T('Posizione = inverter · CB · stringa · modulo.'):$T('F = fila, T = tavolo, C = colonna, lettera = riga di moduli nel tavolo (A la prima dall\'alto).')} ${CUR.nota_orientamento||''}`,PW-70),10,PH-6);
    doc.text(`iMAPS · ${oggi}`,PW-10,PH-6,{align:'right'});
    const nome=$T.t`${CUR.impianto.replace(/[·\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim()} - Foglio A1 ${oggi.replace(/\//g,'-')}.pdf`;
    const dl=window.IMCL?await IMCL.use('downloads'):null;let ko=false;
    if(dl){try{await dl.save({filename:nome,data:doc.output('blob')});}catch(e){ko=true;if(e&&e.code!=='declined')msg.textContent=$T('Download non riuscito (')+(e.code||'errore')+').';}}
    else doc.save(nome);
    const resto=z.ap.length-L.posti[z.d];
    if(!ko)msg.textContent=$T('Scaricato: un solo foglio A1, da stampare in copisteria o su plotter.')+(lato>=4?' Si legge bene anche in A3.':'')+(lato<1.1?' A questa scala i moduli sono troppo piccoli per leggere i segni dalla foto: usa la tabella, oppure ingrandisci la mappa e stampa l\'area visibile.':'')+(resto>0?` In tabella non ci stanno ${resto} moduli, che restano colorati sulla mappa.`:'');
  }catch(err){msg.textContent=$T('Non sono riuscito a creare il PDF: ')+(err&&err.message||err);}
  finally{btn.disabled=false;btn.textContent=old;}
}
// ---------- lettura della foto o scansione ----------
function fgHomog(src,dst){ // trasformazione proiettiva da 4 punti (mm del foglio -> pixel dell'immagine)
  const M=[],r=[];
  for(let i=0;i<4;i++){const [x,y]=src[i],[u,v]=dst[i];M.push([x,y,1,0,0,0,-u*x,-u*y]);r.push(u);M.push([0,0,0,x,y,1,-v*x,-v*y]);r.push(v);}
  for(let c=0;c<8;c++){let p=c;for(let k=c+1;k<8;k++)if(Math.abs(M[k][c])>Math.abs(M[p][c]))p=k;
    if(Math.abs(M[p][c])<1e-12)return null;[M[c],M[p]]=[M[p],M[c]];[r[c],r[p]]=[r[p],r[c]];
    for(let k=0;k<8;k++){if(k===c)continue;const f=M[k][c]/M[c][c];if(!f)continue;for(let j=c;j<8;j++)M[k][j]-=f*M[c][j];r[k]-=f*r[c];}}
  const h=r.map((x,i)=>x/M[i][i]);
  return (x,y)=>{const w=h[6]*x+h[7]*y+1;return [(h[0]*x+h[1]*y+h[2])/w,(h[3]*x+h[4]*y+h[5])/w];};
}
// la carta non è mai piana: le tacche sui bordi correggono la posizione attesa, sfumando verso l'interno del foglio
function fgPiega(l,H,pm,scuro){
  const lati=[[],[],[],[]],r=FG.TS*pm/2,R=Math.max(3,8*pm),st=Math.max(1,pm*0.4);let viste=0;
  for(const [lato,f,x,y] of l.orl){const [u,v]=H(x,y);let b=null;
    for(let dy=-R;dy<=R;dy+=st)for(let dx=-R;dx<=R;dx+=st){const p=scuro(u+dx,v+dy,r*0.8),q=scuro(u+dx,v+dy,r*1.5),fu=(q*2.25-p*0.64)/1.61,s=fu-p-Math.hypot(dx,dy)/R*0.05;if(!b||s>b.s)b={s,dx,dy};}
    if(b.s<0.3)continue;viste++;lati[lato].push([f,b.dx,b.dy]);}
  if(viste<l.orl.length*0.5)return null;
  const val=(L,f)=>{let a=[0,0,0],b=[1,0,0];L.forEach(p=>{if(p[0]<=f&&p[0]>a[0])a=p;if(p[0]>=f&&p[0]<b[0])b=p;});const t=b[0]===a[0]?0:(f-a[0])/(b[0]-a[0]);return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];};
  return (x,y)=>{const [u,v]=H(x,y),a=Math.min(1,Math.max(0,(x-l.l)/(l.r-l.l))),b=Math.min(1,Math.max(0,(y-l.t)/(l.b-l.t))),T=val(lati[0],a),B=val(lati[2],a),D=val(lati[1],b),S=val(lati[3],b);
    return [u+(1-b)*T[0]+b*B[0]+(1-a)*S[0]+a*D[0],v+(1-b)*T[1]+b*B[1]+(1-a)*S[1]+a*D[1]];};
}
// ultimo ritocco a riquadri: si cerca lo spostamento che fa cadere i contorni attesi sopra quelli stampati
function fgAllinea(cs,H,hw,hh,nAt){
  const Q=Math.max(45,hw*10),box=new Map();cs.forEach(c=>{const k=Math.floor(c.px/Q)+','+Math.floor(c.py/Q);(box.get(k)||box.set(k,[]).get(k)).push(c);});
  const sp=new Map(),lim=Math.min(4,1.6*Math.min(hw,hh)),st=Math.min(0.35,hw*0.25);
  box.forEach((l,k)=>{const passo=Math.max(1,Math.floor(l.length/50)),m=l.filter((_,i)=>i%passo===0);let b=null;
    const pt=[];m.forEach(c=>{for(const f of [-0.6,-0.2,0.2,0.6])pt.push([c.px+f*hw,c.py-hh,1],[c.px+f*hw,c.py+hh,1],[c.px-hw,c.py+f*hh,1],[c.px+hw,c.py+f*hh,1]);for(const f of [-0.45,0,0.45])pt.push([c.px+f*hw,c.py,0],[c.px,c.py+f*hh,0]);});
    const im=pt.map(([x,y,t])=>[...H(x,y),t]),[u0,v0]=H(l[0].px,l[0].py),[ux,vx]=H(l[0].px+1,l[0].py),[uy,vy]=H(l[0].px,l[0].py+1);
    for(let y=-lim;y<=lim;y+=st)for(let x=-lim;x<=lim;x+=st){const du=x*(ux-u0)+y*(uy-u0),dv=x*(vx-v0)+y*(vy-v0);let s1=0,n1=0,s0=0,n0=0;for(const [u,v,t] of im){const q=nAt(u+du,v+dv);if(t){s1+=q;n1++;}else{s0+=q;n0++;}}
      const s=s0/n0-s1/n1-Math.hypot(x,y)/lim*0.03;if(!b||s>b.s)b={s,x,y};}
    sp.set(k,b.s>0.04?[b.x,b.y,l.length]:null);});
  // riquadri fuori dal coro (pochi moduli, segni fitti): vale la mediana dei vicini
  const med=a=>a.sort((p,q)=>p-q)[a.length>>1],fin=new Map();
  box.forEach((_,k)=>{const [i,j]=k.split(',').map(Number),v=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const o=sp.get((i+a)+','+(j+b));if(o)v.push(o);}
    const o=sp.get(k);if(!v.length)return fin.set(k,[0,0]);const m=[med(v.map(p=>p[0])),med(v.map(p=>p[1]))];fin.set(k,o&&Math.hypot(o[0]-m[0],o[1]-m[1])<Math.min(hw,hh)*0.7?o:m);});
  return (x,y)=>{const o=fin.get(Math.floor(x/Q)+','+Math.floor(y/Q))||[0,0];return H(x+o[0],y+o[1]);};
}
function fgLeggi(cv){
  const w=cv.width,h=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  const g=new Float32Array(w*h);for(let i=0,j=0;i<w*h;i++,j+=4)g[i]=0.299*d[j]+0.587*d[j+1]+0.114*d[j+2];
  // luminosità relativa alla carta intorno (corregge ombre e luce non uniforme)
  const W1=w+1,I=new Float64Array(W1*(h+1));
  for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=g[y*w+x];I[(y+1)*W1+x+1]=I[y*W1+x+1]+s;}}
  const R=Math.max(10,Math.round(Math.min(w,h)/16)),N=new Float32Array(w*h);
  for(let y=0;y<h;y++){const y0=Math.max(0,y-R),y1=Math.min(h,y+R+1);for(let x=0;x<w;x++){const x0=Math.max(0,x-R),x1=Math.min(w,x+R+1);
    const m=(I[y1*W1+x1]-I[y0*W1+x1]-I[y1*W1+x0]+I[y0*W1+x0])/((x1-x0)*(y1-y0));N[y*w+x]=g[y*w+x]/Math.max(m,8);}}
  const nAt=(x,y)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=w||y>=h)return 1;return N[y*w+x];};
  const nMean=(cx,cy,r)=>{let s=0,k=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){s+=nAt(cx+dx*r,cy+dy*r);k++;}return s/k;};
  const J=new Float64Array(W1*(h+1));for(let y=0;y<h;y++){let q=0;for(let x=0;x<w;x++){q+=N[y*w+x];J[(y+1)*W1+x+1]=J[y*W1+x+1]+q;}}
  const scuro=(x,y,r)=>{const x0=Math.round(x-r),x1=Math.round(x+r)+1,y0=Math.round(y-r),y1=Math.round(y+r)+1;if(x0<0||y0<0||x1>w||y1>h)return 1;return (J[y1*W1+x1]-J[y0*W1+x1]-J[y1*W1+x0]+J[y0*W1+x0])/((x1-x0)*(y1-y0));};
  // macchie scure (a metà risoluzione): candidati per i quadrati agli angoli
  const sc=2,bw=Math.floor(w/sc),bh=Math.floor(h/sc),L=new Int32Array(bw*bh),st=new Int32Array(bw*bh);
  const dark=(x,y)=>N[(y*sc)*w+x*sc]<0.5;const comps=[];let lab=0;
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const i0=y*bw+x;if(L[i0]||!dark(x,y))continue;lab++;let sp=0;st[sp++]=i0;L[i0]=lab;
    let n=0,ax=1e9,bx=-1,ay=1e9,by=-1;
    while(sp){const i=st[--sp],px=i%bw,py=(i-px)/bw;n++;if(px<ax)ax=px;if(px>bx)bx=px;if(py<ay)ay=py;if(py>by)by=py;
      if(px>0&&!L[i-1]&&dark(px-1,py)){L[i-1]=lab;st[sp++]=i-1;}if(px<bw-1&&!L[i+1]&&dark(px+1,py)){L[i+1]=lab;st[sp++]=i+1;}
      if(py>0&&!L[i-bw]&&dark(px,py-1)){L[i-bw]=lab;st[sp++]=i-bw;}if(py<bh-1&&!L[i+bw]&&dark(px,py+1)){L[i+bw]=lab;st[sp++]=i+bw;}}
    comps.push({n,ax,bx,ay,by});}
  const md=Math.max(w,h),rings=[],solids=[];
  comps.forEach(c=>{const cw=(c.bx-c.ax+1)*sc,ch=(c.by-c.ay+1)*sc,side=Math.sqrt(c.n)*sc;
    if(side<md*0.008||side>md*0.08)return;if(Math.max(cw,ch)/Math.min(cw,ch)>2.3)return;
    const fill=c.n*sc*sc/(cw*ch);if(fill<0.45)return;
    const cx=(c.ax+c.bx+1)*sc/2,cy=(c.ay+c.by+1)*sc/2,r=Math.max(cw,ch)*0.8;
    let bright=0;for(let a=0;a<16;a++){if(nAt(cx+r*Math.cos(a*Math.PI/8),cy+r*Math.sin(a*Math.PI/8))>0.6)bright++;}
    if(bright<10)return;
    const centro=nMean(cx,cy,Math.max(1,Math.min(cw,ch)*0.06));
    const k={x:cx,y:cy,n:c.n};
    if(centro>0.6&&fill<0.9)rings.push(k);else if(centro<0.5&&fill>0.7)solids.push(k);});
  rings.sort((a,b)=>b.n-a.n);solids.sort((a,b)=>b.n-a.n);
  const RG=rings.slice(0,4),SO=solids.slice(0,14);
  if(!RG.length||SO.length<3)return {ok:false,motivo:'quadrati'};
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  let best=null,trovati=false;
  for(const rg of RG)for(let a=0;a<SO.length;a++)for(let b=a+1;b<SO.length;b++)for(let c=b+1;c<SO.length;c++){
    const P=[rg,SO[a],SO[b],SO[c]];
    // dimensioni simili (stesso quadrato visto in prospettiva)
    const ns=P.map(p=>p.n),mx=Math.max(...ns),mn=Math.min(...ns);if(mx>mn*3)continue;
    const gx=P.reduce((s,p)=>s+p.x,0)/4,gy=P.reduce((s,p)=>s+p.y,0)/4;
    const ord=P.slice().sort((p,q)=>Math.atan2(p.y-gy,p.x-gx)-Math.atan2(q.y-gy,q.x-gx));
    while(ord[0]!==rg)ord.push(ord.shift());
    let conv=true;for(let i=0;i<4;i++){const p=ord[i],q=ord[(i+1)%4],r=ord[(i+2)%4];if((q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x)<=0){conv=false;break;}}
    if(!conv)continue;
    const top=dist(ord[0],ord[1]),rgt=dist(ord[1],ord[2]),bot=dist(ord[2],ord[3]),lft=dist(ord[3],ord[0]);
    const asp=(top+bot)/(lft+rgt);if(asp<0.25||asp>4||top/bot>2.5||bot/top>2.5||lft/rgt>2.5||rgt/lft>2.5)continue;
    const lato=Math.sqrt(mx)*sc;if(lato<Math.max(top,lft)*0.008||lato>Math.max(top,lft)*0.09)continue;
    trovati=true;const pm=ns.reduce((s,n)=>s+Math.sqrt(n)*sc,0)/4/FG.MS; // pixel per mm
    for(const l of FG.L){
      const att=(l.r-l.l)/(l.b-l.t);if(asp/att<0.6||asp/att>1.7)continue;
      const H0=fgHomog(l.MK,ord.map(p=>[p.x,p.y]));if(!H0)continue;
      const H=fgPiega(l,H0,pm,scuro);if(!H)continue;
      const val=[];for(let i=0;i<FG.NB;i++){const [mx2,my2]=fgCellC(l,i);let s=0,k=0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const [u,v]=H(mx2+dx*l.CP*0.16,my2+dy*l.CP*0.16);s+=nAt(u,v);k++;}val.push(s/k);}
      const con=val[1]-val[0];if(con<0.25)continue;
      const thr=(val[0]+val[1])/2,bits=val.map(x=>x<thr?1:0);
      const dec=fgDecode(bits);if(!dec||dec.id!==l.id)continue;
      const marg=Math.min(...val.map(x=>Math.abs(x-thr)));
      if(!best||marg>best.marg)best={H,dec,ord,marg,nero:val[0],bianco:val[1]};
    }
  }
  if(!best)return {ok:false,motivo:trovati?'codice':'quadrati'};
  // inchiostro dentro ogni modulo del foglio (bordo escluso); i moduli già segnalati sono stampati a colori e non si leggono
  const z=best.dec,thrI=best.nero+0.55*(best.bianco-best.nero),S=z.S,A=FG.L[z.id].A,hw=mw*S/2,hh=mh*S/2,lato=Math.min(mw,mh)*S;
  if(lato<1.1)return {ok:false,motivo:'piccolo'};
  const cs=allCells().filter(c=>fgFull(c,z)&&!POS[c.k]).map(c=>({k:c.k,x:c.x,y:c.y,px:A.x+(c.x-z.x0)*S,py:A.y+(c.y-z.y0)*S}));
  const H=fgAllinea(cs,best.H,hw,hh,nAt);
  const sc2=[],[ni,nj]=lato>4?[14,22]:[6,10];
  cs.forEach(c=>{let ink=0,tot=0;
    for(let j=0;j<=nj;j++)for(let i=0;i<=ni;i++){const [u,v]=H(c.px+(-0.62+1.24*i/ni)*hw,c.py+(-0.66+1.32*j/nj)*hh);if(nAt(u,v)<thrI)ink++;tot++;}
    c.s=ink/tot;sc2.push(c);});
  // segni che sconfinano nei moduli vicini: resta il modulo con più inchiostro
  const grid={},gk=(x,y)=>Math.floor(x/16)+','+Math.floor(y/16);sc2.forEach(c=>{(grid[gk(c.x,c.y)]=grid[gk(c.x,c.y)]||[]).push(c);});
  const vicini=c=>{const out=[],gx=Math.floor(c.x/16),gy=Math.floor(c.y/16);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)(grid[(gx+dx)+','+(gy+dy)]||[]).forEach(o=>{if(o!==c&&Math.abs(o.x-c.x)<mw*1.6&&Math.abs(o.y-c.y)<mh*1.3)out.push(o);});return out;};
  const SOGLIA=lato<1.6?0.25:lato>4?0.045:0.08;
  const trovatiM=sc2.filter(c=>c.s>=SOGLIA&&!(c.s<0.3&&vicini(c).some(o=>o.s>c.s*2.5)));
  return {ok:true,z,H,quad:best.ord,mods:trovatiM,w,h};
}
async function fgImmagini(file){
  const out=[];const lim=(W0,H0)=>{const f=Math.min(1,FG.MAXPX/Math.max(W0,H0));return [Math.round(W0*f),Math.round(H0*f)];};
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
    if(!window.pdfjsLib){await loadScript(PDFJS);window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJSW;}
    const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
    for(let p=1;p<=pdf.numPages;p++){const pg=await pdf.getPage(p),v0=pg.getViewport({scale:1}),f=FG.MAXPX/Math.max(v0.width,v0.height),vp1=pg.getViewport({scale:f});
      const cv=document.createElement('canvas');cv.width=Math.round(vp1.width);cv.height=Math.round(vp1.height);const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);
      await pg.render({canvasContext:cx,viewport:vp1}).promise;out.push({cv,nome:$T.t`${file.name} · pagina ${p}`});}
  }else{
    const bmp=await createImageBitmap(file);const [W0,H0]=lim(bmp.width,bmp.height);
    const cv=document.createElement('canvas');cv.width=W0;cv.height=H0;cv.getContext('2d').drawImage(bmp,0,0,W0,H0);out.push({cv,nome:file.name});
  }
  return out;
}
function fgThumb(cv,r){
  const t=document.createElement('canvas'),f=Math.min(1,680/cv.width);t.width=Math.round(cv.width*f);t.height=Math.round(cv.height*f);
  const c=t.getContext('2d');c.drawImage(cv,0,0,t.width,t.height);
  if(r&&r.ok){c.strokeStyle='#17b3e8';c.lineWidth=2;c.beginPath();r.quad.forEach((p,i)=>i?c.lineTo(p.x*f,p.y*f):c.moveTo(p.x*f,p.y*f));c.closePath();c.stroke();
    c.strokeStyle='#d6336c';c.lineWidth=2;const hw=mw*r.z.S/2,hh=mh*r.z.S/2;
    r.mods.forEach(m=>{c.beginPath();[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b],i)=>{const [u,v]=r.H(m.px+a*hw*1.6,m.py+b*hh*1.3);i?c.lineTo(u*f,v*f):c.moveTo(u*f,v*f);});c.closePath();c.stroke();});}
  return t;
}
async function fgCarica(files){
  if(!files.length||fgBusy)return;fgBusy=true;const res=$('fg-res'),um=$('fg-up-msg');$('fg-up').setAttribute('aria-disabled','true');
  try{
    for(const file of files){
      um.textContent=$T.t`Leggo ${file.name}…`;
      let imgs=[];try{imgs=await fgImmagini(file);}catch(e){FGRES.push({nome:file.name,err:$T('File non leggibile (usa una foto JPG/PNG o un PDF).')});continue;}
      for(const im of imgs){await new Promise(r=>setTimeout(r,20));
        let r;try{r=fgLeggi(im.cv);}catch(e){r={ok:false,motivo:'errore'};}
        if(!r.ok){FGRES.push({nome:im.nome,err:r.motivo==='piccolo'?$T('Su questo foglio i moduli sono troppo piccoli per leggere i segni: ingrandisci la mappa e stampa l\'area visibile.'):r.motivo==='codice'?$T('Quadrati trovati ma la fila di quadretti non si legge, o il foglio è di un altro impianto: rifai la foto più nitida.'):$T('Quadrati neri agli angoli non trovati: fotografa la mappa intera, dall\'alto, senza riflessi. Un foglio non stampato da qui viene saltato.'),thumb:fgThumb(im.cv,null)});continue;}
        let nuovi=0;r.mods.forEach(m=>{if(FGF.has(m.k))return;const gia=!!POS[m.k];FGF.set(m.k,{s:m.s,gia});if(!gia){FGSEL.add(m.k);nuovi++;}});
        FGRES.push({nome:im.nome,n:r.mods.length,nuovi,thumb:fgThumb(im.cv,r)});}
    }
  }finally{fgBusy=false;$('fg-up').removeAttribute('aria-disabled');um.textContent=$T('Puoi caricare altre foto: i moduli si sommano.');}
  fgDraw();
  const ks=[...FGSEL];if(ks.length){fitTo(ks.map(k=>{const [t,col,pos]=parseKey(k);return {tav:t,col,pos};}));}
}
function fgDraw(){
  const res=$('fg-res');res.innerHTML='';$('fg-letti').hidden=!FGRES.length;
  FGRES.forEach(r=>{const d=document.createElement('div');d.className='fg-item'+(r.err?' ko':'');
    d.textContent=r.err?`${r.nome}: ${r.err}`:`${r.nome}: ${r.n} ${r.n===1?$T('segno trovato'):$T('segni trovati')}${r.n!==r.nuovi?$T.t`, ${r.n-r.nuovi} già in mappa`:''}.`;
    if(r.thumb)d.appendChild(r.thumb);res.appendChild(d);});
  $('fg-rev').hidden=!FGF.size&&!FGSEL.size;fgInfo();drawMulti();
}
function fgInfo(){
  const n=FGSEL.size,gia=[...FGF.values()].filter(o=>o.gia).length,ro=dbState!=='ready'||canWrite===false;
  $('fg-n').textContent=n;
  $('fg-where').innerHTML=$T.t`In <span class="sw" style="background:#d6336c"></span> i moduli che entrano nella nuova rilevazione: tocca la mappa per toglierne o aggiungerne.${gia?$T.t` Tratteggiati: ${gia} ${gia===1?$T('segno su un modulo già segnalato, escluso'):$T('segni su moduli già segnalati, esclusi')}.`:''}`;
  $('fg-go').disabled=!n||ro;$('fg-go').textContent=$T.t`Crea rilevazione con ${n} ${n===1?$T('modulo'):$T('moduli')}`;
  if(ro)$('fg-msg').textContent=canWrite===false?$T('Hai accesso in sola lettura.'):$T('Archivio non collegato: non è possibile salvare.');
}
function fgToggle(k){const pk=POS[k];if(pk&&!FGSEL.has(k)){alertBox($T('Questo modulo è già segnalato in una rilevazione.'));return;}
  if(FGSEL.has(k))FGSEL.delete(k);else{FGSEL.add(k);if(!FGF.has(k))FGF.set(k,{s:0,gia:false,manuale:true});}drawMulti();fgInfo();}
function fgReset(){FGF=new Map();FGSEL=new Set();FGRES=[];$('fg-res').innerHTML='';$('fg-letti').hidden=true;$('fg-rev').hidden=true;$('fg-msg').textContent='';$('fg-file').value='';if(CURID)drawMulti();}
function fgOpen(){
  if(multi)setMulti(false);closePop('schedapop',true);sel=null;fgOn=true;$('fogliopop').hidden=false;$('b-fg').setAttribute('aria-expanded','true');
  const ro=dbState!=='ready'||canWrite===false;$('fg-up').setAttribute('aria-disabled',String(ro));$('fg-file').disabled=ro;
  $('fg-up-msg').textContent=ro?(canWrite===false?$T('Hai accesso in sola lettura: puoi stampare il foglio ma non importare i segni.'):$T('Archivio non collegato: l\'importazione non è disponibile.')):$T('Foto dall\'alto della mappa intera, con i quattro quadrati neri agli angoli ben visibili. Vale solo per i fogli stampati da qui.');
  $('fg-pdf-msg').textContent=$T('Sempre un solo foglio A1: mappa, moduli rotti con il loro SN, tabella per gli SN nuovi e note. "Area visibile" stampa solo la zona inquadrata, più in grande.');
  {const usati=new Set(Object.values(SRC).map(x=>hexOf(x.c).toLowerCase()));$('fg-cwrap').innerHTML=cpick('fg-col',RCOL.find(c=>!usati.has(c))||RCOL[0]);}
  $('fg-tit').value=$T.t`Rilevazione sul campo ${new Date().toLocaleDateString($T.loc)}`;$('fg-data').value=new Date().toISOString().slice(0,10);
  fgCounts();render();
}
function fgClose(){if(!fgOn)return;fgOn=false;fgReset();$('fogliopop').classList.remove('min');$('fg-min').textContent=$T('Riduci');$('fogliopop').hidden=true;$('b-fg').setAttribute('aria-expanded','false');if(CURID)render();}
$('b-fg').onclick=()=>fgOn?fgClose():fgOpen();
$('fg-x').onclick=fgClose;
$('fg-pdf-v').onclick=()=>estraiFoglio(false);$('fg-pdf-t').onclick=()=>estraiFoglio(true);
$('fg-file').onchange=e=>fgCarica([...e.target.files]).finally(()=>{e.target.value='';});
$('fg-clear').onclick=fgReset;
$('fg-min').onclick=()=>{const m=!$('fogliopop').classList.contains('min');$('fogliopop').classList.toggle('min',m);$('fg-min').textContent=m?$T('Espandi'):$T('Riduci');$('fg-min').setAttribute('aria-pressed',String(m));};
$('fgfrm').addEventListener('submit',async ev=>{
  ev.preventDefault();if(!db||!FGSEL.size)return;
  const titolo=$('fg-tit').value.trim(),msg=$('fg-msg');if(!titolo){msg.textContent=$T('Il titolo è obbligatorio.');return;}
  const keys=[...FGSEL].filter(k=>!POS[k]);if(!keys.length){msg.textContent=$T('Tutti i moduli scelti risultano già segnalati.');return;}
  const rid='r'+Date.now().toString(36),uid=user?await user.id():null,at=new Date().toISOString(),causa=$('fg-causa').value.trim(),path=camp().path;
  const ril={titolo,data:$('fg-data').value,note:$('fg-note').value.trim(),attivita:camp().id,colore:$('fg-col')?$('fg-col').value:RCOL[0],origine:'foglio',by:uid,at};
  $('fg-go').disabled=true;msg.textContent=$T('Salvataggio…');
  try{await dset(`impianti/${CURID}/rilevazioni/${rid}`,ril);RIL[rid]=ril;}
  catch(e){msg.textContent=e&&e.code==='invalid_argument'?$T('Non hai il permesso di creare rilevazioni.'):$T('Creazione non riuscita, riprova.');fgInfo();return;}
  let nn=nextN();
  const esiti=await Promise.allSettled(keys.map(k=>{const body={stato:'da_sostituire',ril:rid,n:nn++,by:uid,at};if(causa)body.causa=causa;const w=dset(`${path}/${k}`,body);FIELD[k]=body;return w;}));
  const ko=esiti.filter(x=>x.status==='rejected').length;
  keys.forEach((k,i)=>{if(esiti[i].status==='rejected')delete FIELD[k];});
  fgClose();buildSrc();
  alertBox(ko?$T.t`Rilevazione "${titolo}" creata: ${keys.length-ko} moduli salvati, ${ko} non salvati. Aggiungili dalla selezione multipla.`:$T.t`Rilevazione "${titolo}" creata con ${keys.length} ${keys.length===1?$T('modulo'):$T('moduli')}.`);
});

window.addEventListener('resize',()=>{if(CURID)apply();});
setInterval(()=>{const n=window.IMAPS&&IMAPS.pending?IMAPS.pending(3000):0, o=$('outbox');o.hidden=!n;
  if(n)o.textContent=$T.t`${n} ${n===1?$T('modifica'):$T('modifiche')} da inviare`;},1000);
if(window.IMAPS)IMAPS.onLost=n=>alertBox($T.t`${n} ${n===1?$T('modifica rimasta sul dispositivo è stata rifiutata'):$T('modifiche rimaste sul dispositivo sono state rifiutate')}: controlla le schede.`);
IMAPS.ready.then(ok=>{
  if(!ok){const b=$('b-enter');b.firstChild.textContent=$T('Accedi');b.setAttribute('aria-label',$T('Accedi'));location.hash='';}
  route();IMAPSREFRESH.ready();
}).catch(e=>{console.error(e);route();$('sp-count').textContent=$T('Errore: ')+(e&&e.message||e);IMAPSREFRESH.ready();});
