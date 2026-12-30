/* Persone, impianti e lavori inventati */
(function(){
 var t=new Date();t.setHours(12,0,0,0);var mon=new Date(t);mon.setDate(t.getDate()-((t.getDay()+6)%7));
 var D=function(n){var d=new Date(mon);d.setDate(mon.getDate()+n);return d.toISOString().slice(0,10)};
 var res=[['r1','Marta Ferri','Nord','Interno'],['r2','Davide Conti','Nord','Interno'],['r3','Ionut Pavel','Nord','Interno'],['r4','Squadra Verde (esempio)','Nord','Subappalto'],['r5','Sara Greco','Centro','Interno'],['r6','Paolo Neri','Centro','Interno'],['r7','Lavaggi Esempio','Centro','Subappalto'],['r8','Nico Serra','Puglia','Interno'],['r9','Elettrica Valli (esempio)','Puglia','Subappalto'],['r10','Gianni Russo','Calabria','Interno']]
  .map(function(r,i){return {id:r[0],nome:r[1],area:r[2],tipo:r[3],ordine:i+1,ore:8}});
 var imp=[['collina-solare','Collina Solare','Arezzo','Toscana',4200],['parco-tavoliere','Parco Tavoliere','Foggia','Puglia',1944],['capannone-lodi','Capannone Lodi 3','Lodi','Lombardia',998],['cantina-rovere','Cantina Rovere','Asti','Piemonte',350],['serre-aurora','Serre Aurora','Latina','Lazio',760],['tetto-quercia','Tetto Quercia','Padova','Veneto',420],['campo-ginestra','Campo Ginestra','Crotone','Calabria',3100]]
  .map(function(a){return {id:a[0],nome:a[1],localita:a[2],regione:a[3],kw:a[4],chiavi:[a[1]],fonte:'esempio'}});
 var L=[],n=0;
 function job(r,a,b,testo,tipo,stato,prio,i,note){L.push({id:'l'+(++n),kind:'lavoro',risorsa:r,inizio:D(a),fine:D(b),testo:testo,tipo:tipo,stato:stato,prio:prio||'Media',tk:'TK '+(100+n),cliente:i==='collina-solare'?'Cliente Esempio A':i==='parco-tavoliere'?'Cliente Esempio B':'',regione:'',impianti:[i],note:note||'',ore:null})}
 function abs(r,a,b,x){L.push({id:'a'+(++n),kind:'assenza',risorsa:r,inizio:D(a),fine:D(b),assenza:x,ore:null,note:''})}
 job('r1',0,1,'Manutenzione ordinaria','Manutenzione','Completato','Media','collina-solare');job('r1',2,2,'Inverter in allarme','Manutenzione straordinaria','In corso','Alta','capannone-lodi');
 job('r2',0,0,'Sopralluogo copertura','Sopralluogo','Completato','Bassa','tetto-quercia');job('r2',1,2,'Prova isolamento stringhe','MIS','In corso','Media','capannone-lodi');abs('r2',3,4,'Ferie');
 job('r3',0,2,'Sostituzione moduli danneggiati','Manutenzione straordinaria','In corso','Alta','collina-solare');job('r3',3,4,'Verifica dopo grandine','Sopralluogo','Da confermare','Media','cantina-rovere');
 job('r4',0,4,'Sfalcio area impianto','Sfalcio','Pianificato','Media','collina-solare');
 job('r5',0,1,'Collaudo cabina','Collaudo','Completato','Alta','serre-aurora');job('r5',2,3,'Manutenzione ordinaria','Manutenzione','Pianificato','Media','serre-aurora');
 abs('r6',0,1,'Formazione');job('r6',2,3,'Allaccio nuova sezione','Allaccio','Da confermare','Alta','serre-aurora');
 job('r7',1,3,'Lavaggio moduli','Lavaggio','Sospeso','Media','collina-solare','In attesa dell\'autobotte');
 job('r8',0,2,'Controllo inseguitori','Manutenzione','In corso','Media','parco-tavoliere');job('r8',3,4,'Termografia con drone','MIS','Da pianificare','Bassa','parco-tavoliere');
 job('r9',1,1,'Guasto quadro di campo','Manutenzione straordinaria','Completato','Alta','parco-tavoliere');
 job('r10',0,1,'Sopralluogo preliminare','Sopralluogo','Completato','Media','campo-ginestra');job('r10',3,4,'Verifica protezioni','Collaudo','Pianificato','Media','campo-ginestra');
 job('r1',7,8,'Manutenzione ordinaria','Manutenzione','Da pianificare','Media','cantina-rovere');job('r5',9,10,'Verifica inverter','Manutenzione','Pianificato','Media','serre-aurora');
 window.OV_ESEMPIO={lavori:L,risorse:res,impianti:imp};
})();
