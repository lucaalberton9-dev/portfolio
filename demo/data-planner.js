/* DEMO data: invented people, plants and jobs */
(function(){
 var t=new Date();t.setHours(12,0,0,0);var mon=new Date(t);mon.setDate(t.getDate()-((t.getDay()+6)%7));
 var D=function(n){var d=new Date(mon);d.setDate(mon.getDate()+n);return d.toISOString().slice(0,10)};
 var res=[['r1','Marco Rossi','Nord','Interno'],['r2','Sara Testa','Nord','Interno'],['r3','Davide Pini','Nord','Interno'],['r4','GreenCut Srl','Nord','Subappalto'],
  ['r5','Elena Conti','Centro','Interno'],['r6','Paolo Neri','Centro','Interno'],['r7','Wash&Co','Centro','Subappalto'],
  ['r8','Luca Greco','Puglia','Interno'],['r9','Anna Lupo','Puglia','Interno'],['r10','Gianni Russo','Calabria','Interno']]
  .map(function(r,i){return {id:r[0],nome:r[1],area:r[2],tipo:r[3],ordine:i+1,ore:8}});
 var imp=['Solar Farm Alpha','Campo Beta','Agri-PV Gamma','Tracker Delta','Tetto Nord','Tetto Sud','Parco Epsilon','Serra Zeta','Campo Eta','Parco Theta']
  .map(function(n,i){return {id:'p'+i,nome:n+' ',localita:'Località demo',kw:[998,1450,2600,4200,350,420,980,760,1990,3100][i],fonte:'demo'}});
 var L=[],n=0;
 function job(r,a,b,testo,tipo,stato,prio,impi){L.push({id:'l'+(++n),kind:'lavoro',risorsa:r,inizio:D(a),fine:D(b),testo:testo,tipo:tipo,stato:stato,prio:prio||'Media',tk:'TK-DEMO-'+(100+n),impianti:impi||[],note:'Dati di esempio',ore:8})}
 function abs(r,a,b,t){L.push({id:'a'+(++n),kind:'assenza',risorsa:r,inizio:D(a),fine:D(b),assenza:t,testo:t})}
 job('r1',0,1,'Manutenzione ordinaria','Manutenzione','Completato','Media',['p0']);
 job('r1',2,2,'Inverter in allarme','Manutenzione straordinaria','In corso','Alta',['p3']);
 job('r1',3,4,'Collaudo nuova sezione','Collaudo','Pianificato','Media',['p6']);
 job('r2',0,0,'Sopralluogo copertura','Sopralluogo','Completato','Bassa',['p4']);
 job('r2',1,3,'Manutenzione ordinaria semestrale','Manutenzione','In corso','Media',['p1']);
 abs('r2',4,4,'Formazione');
 job('r3',0,2,'Sostituzione moduli guasti','Manutenzione straordinaria','In corso','Alta',['p2']);
 job('r3',3,3,'Verifica stringhe','MIS','Da confermare','Media',['p2']);
 job('r4',0,4,'Sfalcio area impianto','Sfalcio','Pianificato','Media',['p0','p8']);
 job('r5',0,1,'Commissioning cabina','Commissioning','Completato','Alta',['p7']);
 job('r5',2,4,'Manutenzione ordinaria','Manutenzione','Pianificato','Media',['p9']);
 abs('r6',0,1,'Ferie');
 job('r6',2,3,'Allaccio nuovo impianto','Allaccio','Da confermare','Alta',['p5']);
 job('r7',1,3,'Lavaggio moduli','Lavaggio','Pianificato','Media',['p6','p1']);
 job('r8',0,2,'Manutenzione tracker','Manutenzione','In corso','Media',['p3']);
 job('r8',3,4,'Termografia','MIS','Da pianificare','Bassa',['p8']);
 job('r9',1,1,'Guasto quadro di campo','Manutenzione straordinaria','Completato','Alta',['p9']);
 job('r9',2,4,'Manutenzione ordinaria','Manutenzione','Pianificato','Media',['p9']);
 job('r10',0,1,'Sopralluogo preliminare','Sopralluogo','Completato','Media',['p7']);
 job('r10',3,4,'Verifica protezioni','Collaudo','Sospeso','Media',['p5']);
 job('r1',7,8,'Manutenzione ordinaria','Manutenzione','Da pianificare','Media',['p8']);
 job('r5',7,9,'Lavaggio','Lavaggio','Da pianificare','Bassa',['p2']);
 window.DEMO_FILES={'lavori.json':L,'risorse.json':res,'impianti.json':imp,'storico.json':[],'ruoli.json':{amministratori:['demo@example.com']}};
})();
